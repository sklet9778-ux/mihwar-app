export type ID = string;
export interface Base {
  id: ID; createdAt: number; updatedAt: number;
  deletedAt?: number | null; archivedAt?: number | null;
}
export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'doing' | 'done';

export interface Section extends Base { name: string; description?: string; parentId?: ID | null; order: number; hidden?: boolean; icon?: string }
export interface Tag extends Base { name: string }
export interface Task extends Base { title: string; description?: string; startDate?: string; dueDate?: string; priority: Priority; status: TaskStatus; parentTaskId?: ID | null; sectionId?: ID | null; tagIds: ID[]; rrule?: string; completedAt?: number | null; order: number; recurrenceOf?: ID | null }
export interface Goal extends Base { title: string; description?: string; period: 'year' | 'month' | 'week' | 'custom'; dueDate?: string; manualProgress?: number; sectionId?: ID | null; tagIds: ID[] }
export interface Milestone extends Base { goalId: ID; title: string; done: boolean; order: number }
export interface Achievement extends Base { goalId: ID; text: string; date: string }
export interface Habit extends Base { title: string; days: number[]; time?: string; durationMin?: number; sectionId?: ID | null; tagIds: ID[]; category?: 'habit' | 'worship'; group?: string; seedKey?: string; order?: number }
export interface HabitLog extends Base { habitId: ID; date: string }
export interface TimeSession extends Base { kind: 'focus' | 'custom'; startedAt: number; seconds: number; taskId?: ID | null; activity?: string }
export interface LearningPath extends Base { title: string; description?: string; sectionId?: ID | null }
export interface Course extends Base { pathId: ID; title: string; order: number }
export interface Lesson extends Base { courseId: ID; title: string; notes?: string; done: boolean; order: number; reviewAt?: string }
export interface Skill extends Base { title: string; level: number; targetLevel: number; trainingSeconds: number }
export interface Project extends Base { title: string; description?: string; status: 'active' | 'paused' | 'done'; startDate?: string; endDate?: string; sectionId?: ID | null }
export interface Note extends Base { kind: 'journal' | 'note' | 'idea' | 'writing' | 'list'; title: string; body: string; date?: string; tagIds: ID[]; sectionId?: ID | null }
export interface LibraryItem extends Base { kind: 'book' | 'pdf' | 'article' | 'link' | 'lecture' | 'course' | 'resource'; title: string; description?: string; url?: string; status: 'new' | 'inProgress' | 'done'; tagIds: ID[]; attachmentId?: ID | null }
export interface Reminder extends Base { entityType?: string; entityId?: ID; title: string; fireAt: number; repeat?: string; enabled: boolean; syncedToServer: boolean }
export interface Link extends Base { fromType: string; fromId: ID; toType: string; toId: ID }
export interface Tombstone { id: ID; table: string; deletedAt: number }
export interface Setting { key: string; value: unknown; updatedAt: number }
export interface DashboardWidget { id: ID; type: string; order: number; visible: boolean; options?: Record<string, unknown>; updatedAt?: number }
export interface Attachment { id: ID; name: string; mime: string; size: number; blob: Blob }

export const DB_NAME = 'mihwar';
export const DB_VERSION = 1;
export const STORES: Record<string, string> = {
  sections: 'id, parentId, order, updatedAt',
  tags: 'id, name, updatedAt',
  tasks: 'id, status, dueDate, parentTaskId, sectionId, *tagIds, updatedAt',
  goals: 'id, period, dueDate, sectionId, updatedAt',
  milestones: 'id, goalId, updatedAt',
  achievements: 'id, goalId, updatedAt',
  habits: 'id, sectionId, updatedAt',
  habitLogs: 'id, [habitId+date], habitId, date, updatedAt',
  timeSessions: 'id, startedAt, taskId, updatedAt',
  paths: 'id, sectionId, updatedAt',
  courses: 'id, pathId, updatedAt',
  lessons: 'id, courseId, updatedAt',
  skills: 'id, updatedAt',
  projects: 'id, status, sectionId, updatedAt',
  notes: 'id, kind, date, sectionId, *tagIds, updatedAt',
  library: 'id, kind, status, *tagIds, updatedAt',
  reminders: 'id, fireAt, enabled, syncedToServer, updatedAt',
  links: 'id, [fromType+fromId], [toType+toId], updatedAt',
  tombstones: 'id, table, deletedAt',
  settings: 'key',
  dashboard: 'id, order',
  attachments: 'id',
};
