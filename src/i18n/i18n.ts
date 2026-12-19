import { create } from 'zustand';

const ar = {
  appName: 'مِحْوَر', home: 'الرئيسية', planning: 'التخطيط', add: 'إضافة', library: 'مكتبتي', more: 'المزيد',
  hello: 'أهلاً بك', today: 'اليوم', all: 'الكل', done: 'المنجزة', overdue: 'متأخرة',
  tasksToday: 'مهام اليوم', tasksOverdue: 'مهام متأخرة', tasksDone: 'منجزة اليوم',
  newTask: 'مهمة جديدة', editTask: 'تعديل المهمة', title: 'العنوان', dueDate: 'تاريخ الاستحقاق', priority: 'الأولوية',
  low: 'منخفضة', medium: 'متوسطة', high: 'عالية', save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', undo: 'تراجع',
  taskDeleted: 'نُقلت المهمة إلى السلة', taskSaved: 'تم الحفظ', search: 'بحث في المهام',
  emptyTasks: 'لا توجد مهام هنا', emptyTasksHint: 'أضيفي أول مهمة لتبدأ التخطيط', addTask: 'إضافة مهمة',
  task: 'مهمة', soon: 'يُنفَّذ في المرحلة القادمة', settings: 'الإعدادات', language: 'اللغة',
  arabic: 'العربية', english: 'English', needTitle: 'اكتبي عنوان المهمة', storageError: 'تعذّر فتح التخزين على هذا الجهاز',
  moreHint: 'ستظهر هنا بقية الأقسام تباعاً مع تنفيذها.', libraryHint: 'المكتبة قيد البناء وستعمل في خطوة قادمة.',
};
const en: typeof ar = {
  appName: 'Mihwar', home: 'Home', planning: 'Planning', add: 'Add', library: 'Library', more: 'More',
  hello: 'Welcome', today: 'Today', all: 'All', done: 'Done', overdue: 'Overdue',
  tasksToday: 'Due today', tasksOverdue: 'Overdue', tasksDone: 'Done today',
  newTask: 'New task', editTask: 'Edit task', title: 'Title', dueDate: 'Due date', priority: 'Priority',
  low: 'Low', medium: 'Medium', high: 'High', save: 'Save', cancel: 'Cancel', delete: 'Delete', undo: 'Undo',
  taskDeleted: 'Task moved to trash', taskSaved: 'Saved', search: 'Search tasks',
  emptyTasks: 'No tasks here', emptyTasksHint: 'Add your first task to start planning', addTask: 'Add task',
  task: 'Task', soon: 'Coming in a later stage', settings: 'Settings', language: 'Language',
  arabic: 'العربية', english: 'English', needTitle: 'Enter a task title', storageError: 'Storage could not be opened on this device',
  moreHint: 'Other sections will appear here as they are built.', libraryHint: 'Library is under construction and arrives in a later step.',
};
const dict = { ar, en };
export type Lang = 'ar' | 'en';
export type Key = keyof typeof ar;

const saved = (() => { try { return localStorage.getItem('mihwar.lang') as Lang | null; } catch { return null; } })();
export const useLang = create<{ lang: Lang; set: (l: Lang) => void }>(set => ({
  lang: saved ?? 'ar',
  set: lang => { try { localStorage.setItem('mihwar.lang', lang); } catch { /* ignore */ } set({ lang }); },
}));
export function useT() { const lang = useLang(s => s.lang); return (k: Key) => dict[lang][k]; }
