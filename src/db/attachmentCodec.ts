/** Base64 codec for attachment blobs in backup JSON / sync snapshots. */
export interface AttachmentPayload { id: string; name: string; mime: string; size: number; data: string }

export const MAX_ATTACHMENT_BYTES = 25_000_000; // matches the library upload limit

export async function blobToB64(b: Blob): Promise<string> {
  const u = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function b64ToBlob(data: string, mime: string): Blob {
  const bin = atob(data);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: mime });
}

/** Validate an untrusted attachment payload; returns it clean or null. */
export function sanitizeAttachment(a: unknown): AttachmentPayload | null {
  if (!a || typeof a !== 'object') return null;
  const { id, name, mime, size, data } = a as Record<string, unknown>;
  if (typeof id !== 'string' || !id || id.length > 200) return null;
  if (typeof name !== 'string' || name.length > 500) return null;
  if (typeof mime !== 'string' || mime.length > 200) return null;
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0 || size > MAX_ATTACHMENT_BYTES) return null;
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]*$/.test(data)) return null;
  // Decoded length must match the declared size (catches truncated/planted payloads).
  const decoded = Math.floor(data.length * 3 / 4) - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
  if (data.length % 4 !== 0 || decoded !== size) return null;
  return { id, name, mime, size, data };
}
