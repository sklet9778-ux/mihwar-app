import { create } from 'zustand';
import type { Task } from '../db/schema';

interface UI {
  addOpen: boolean; taskEdit: Task | 'new' | null;
  toast: { msg: string; undo?: () => void; id: number } | null;
  setAdd: (v: boolean) => void; editTask: (t: Task | 'new' | null) => void;
  showToast: (msg: string, undo?: () => void) => void; hideToast: () => void;
}
let timer: ReturnType<typeof setTimeout>;
export const useUI = create<UI>(set => ({
  addOpen: false, taskEdit: null, toast: null,
  setAdd: addOpen => set({ addOpen }),
  editTask: taskEdit => set({ taskEdit, addOpen: false }),
  showToast: (msg, undo) => { clearTimeout(timer); set({ toast: { msg, undo, id: Date.now() } }); timer = setTimeout(() => set({ toast: null }), 5000); },
  hideToast: () => set({ toast: null }),
}));
