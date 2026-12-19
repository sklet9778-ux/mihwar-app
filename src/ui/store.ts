import { create } from 'zustand';
import type { Goal, Habit, Task } from '../db/schema';

interface UI {
  addOpen: boolean; taskEdit: Task | 'new' | null; goalEdit: Goal | 'new' | null; habitEdit: Habit | 'new' | null;
  generic: { kind: string; rec: any } | null;
  toast: { msg: string; undo?: () => void; id: number } | null;
  setAdd: (v: boolean) => void;
  editTask: (t: Task | 'new' | null) => void; editGoal: (g: Goal | 'new' | null) => void; editHabit: (h: Habit | 'new' | null) => void; editGeneric: (g: { kind: string; rec: any } | null) => void;
  showToast: (msg: string, undo?: () => void) => void; hideToast: () => void;
}
let timer: ReturnType<typeof setTimeout>;
export const useUI = create<UI>(set => ({
  addOpen: false, taskEdit: null, goalEdit: null, habitEdit: null, generic: null, toast: null,
  setAdd: addOpen => set({ addOpen }),
  editTask: taskEdit => set({ taskEdit, addOpen: false }),
  editGoal: goalEdit => set({ goalEdit, addOpen: false }),
  editHabit: habitEdit => set({ habitEdit, addOpen: false }),
  editGeneric: generic => set({ generic, addOpen: false }),
  showToast: (msg, undo) => { clearTimeout(timer); set({ toast: { msg, undo, id: Date.now() } }); timer = setTimeout(() => set({ toast: null }), 5000); },
  hideToast: () => set({ toast: null }),
}));
