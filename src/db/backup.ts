import { db, isQuotaError } from './db';
import { sanitizeRecord, isSyncableSetting, isFarFuture, ENTITY_TABLES } from './validate';
import { blobToB64, b64ToBlob, sanitizeAttachment, type AttachmentPayload } from './attachmentCodec';

export const BACKUP_FORMAT = 1;
export interface BackupFile { app: 'mihwar'; format: number; schemaVersion: number; exportedAt: number; data: Record<string, any[]>; attachments?: AttachmentPayload[] }
export interface ImportStats { added: number; updated: number; skipped: number; rejected: number; attachmentsAdded: number; attachmentsFailed: number }

const MAX_RECORDS = 200_000;
const MAX_ATTACHMENTS = 1000;

/**
 * Full backup. Attachment blobs (PDFs etc.) are included base64 by default —
 * a backup without them silently loses library files. Secret settings
 * (drive/push/conflicts, device ids) are never exported.
 */
export async function exportAll(includeFiles = true): Promise<BackupFile> {
  const data: Record<string, any[]> = {};
  for (const t of db.tables) {
    if (t.name === 'attachments') continue;
    const rows = await t.toArray();
    data[t.name] = t.name === 'settings' ? rows.filter((s: any) => isSyncableSetting(s.key)) : rows;
  }
  const file: BackupFile = { app: 'mihwar', format: BACKUP_FORMAT, schemaVersion: db.verno, exportedAt: Date.now(), data };
  if (includeFiles) file.attachments = await Promise.all((await db.table('attachments').toArray()).map(async a =>
    ({ id: a.id, name: a.name, mime: a.mime, size: a.size ?? a.blob.size, data: await blobToB64(a.blob) })));
  return file;
}

/** Human-readable validation errors (empty = valid). Deep per-record checks run in importMerge. */
export function validateDetailed(f: any): string[] {
  const errs: string[] = [];
  if (!f || typeof f !== 'object' || Array.isArray(f)) return ['not an object'];
  if (f.app !== 'mihwar') errs.push('app is not mihwar');
  if (!Number.isInteger(f.format) || f.format < 1 || f.format > BACKUP_FORMAT) errs.push('unsupported format');
  if (typeof f.schemaVersion !== 'number' || !Number.isFinite(f.schemaVersion) || f.schemaVersion > db.verno)
    errs.push('schemaVersion newer than this app');
  if (typeof f.exportedAt !== 'number' || !Number.isFinite(f.exportedAt) || f.exportedAt < 0 || isFarFuture(f.exportedAt))
    errs.push('exportedAt invalid or far in the future');
  if (!f.data || typeof f.data !== 'object' || Array.isArray(f.data)) errs.push('data missing');
  else {
    let total = 0;
    for (const [table, rows] of Object.entries(f.data)) {
      if (!Array.isArray(rows)) { errs.push(`data.${table} is not an array`); continue; }
      total += rows.length;
    }
    if (total > MAX_RECORDS) errs.push('too many records');
  }
  if (f.attachments !== undefined && (!Array.isArray(f.attachments) || f.attachments.length > MAX_ATTACHMENTS))
    errs.push('attachments invalid');
  return errs;
}
export function validate(f: any): f is BackupFile { return validateDetailed(f).length === 0; }

/**
 * Merge import of an UNTRUSTED file: never wipes existing data, and
 * - every record is deep-validated/sanitized per entity (unknown fields
 *   stripped, wrong types and far-future timestamps rejected);
 * - planted tombstones cannot delete existing local records (a tombstone is
 *   only recorded when its target is absent locally);
 * - secret settings / device ids are never imported;
 * - attachments are validated (declared size must match decoded bytes),
 *   never overwrite an existing blob, and quota failures are counted
 *   instead of aborting the whole import.
 */
export async function importMerge(f: unknown): Promise<ImportStats> {
  const errs = validateDetailed(f);
  if (errs.length) throw new Error('Invalid backup file: ' + errs.join('; '));
  const file = f as BackupFile;
  const now = Date.now();
  const stats: ImportStats = { added: 0, updated: 0, skipped: 0, rejected: 0, attachmentsAdded: 0, attachmentsFailed: 0 };

  await db.transaction('rw', db.tables, async () => {
    const localTombs = new Map<string, any>((await db.table('tombstones').toArray()).map((x: any) => [x.table + ':' + x.id, x]));

    // Tombstones first, but only as resurrection guards for absent records.
    for (const raw of file.data.tombstones ?? []) {
      const tb = sanitizeRecord('tombstones', raw, { strict: true, rejectFuture: true, now });
      if (!tb) { stats.rejected++; continue; }
      const key = tb.table + ':' + tb.id;
      if (localTombs.has(key)) { stats.skipped++; continue; }
      const existing = db.tables.some(t => t.name === tb.table) ? await db.table(tb.table).get(tb.id) : undefined;
      if (existing) { stats.rejected++; continue; } // planted tombstone must not delete local data
      await db.table('tombstones').put(tb);
      localTombs.set(key, tb);
    }

    for (const table of [...ENTITY_TABLES, 'dashboard', 'settings']) {
      const rows = file.data[table];
      if (!Array.isArray(rows)) continue;
      const t = db.table(table);
      const pk = table === 'settings' ? 'key' : 'id';
      // Dedupe within the file: newest copy of each id wins, order-independent.
      const byId = new Map<string, any>();
      for (const raw of rows) {
        const rec = sanitizeRecord(table, raw, { strict: true, rejectFuture: true, now });
        if (!rec) { stats.rejected++; continue; }
        const prev = byId.get(rec[pk]);
        if (!prev || (rec.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) byId.set(rec[pk], rec);
      }
      for (const rec of byId.values()) {
        if (localTombs.has(table + ':' + rec[pk])) { stats.skipped++; continue; }
        const cur = await t.get(rec[pk]);
        // Legacy dashboard rows have no updatedAt: fall back to the export time.
        const recTs = rec.updatedAt ?? (table === 'dashboard' ? file.exportedAt : 0);
        if (!cur) { await t.put(rec); stats.added++; }
        else if (recTs > (cur.updatedAt ?? 0)) { await t.put(rec); stats.updated++; }
        else stats.skipped++;
      }
    }
  });

  for (const raw of file.attachments ?? []) {
    const a = sanitizeAttachment(raw);
    if (!a) { stats.rejected++; continue; }
    try {
      if (await db.table('attachments').get(a.id)) { stats.skipped++; continue; }
      await db.table('attachments').add({ id: a.id, name: a.name, mime: a.mime, size: a.size, blob: b64ToBlob(a.data, a.mime) });
      stats.attachmentsAdded++;
    } catch (e) {
      stats.attachmentsFailed++;
      if (!isQuotaError(e)) { /* count and continue: one bad blob must not lose the rest */ }
    }
  }
  return stats;
}
