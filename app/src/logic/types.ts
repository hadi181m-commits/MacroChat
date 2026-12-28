export type MealId = 'breakfast' | 'lunch' | 'dinner' | 'snacks' | '';
export interface Macros { protein: number; carbs: number; fat: number }
export interface FoodItem extends Macros {
  id: string; name: string; grams: number; calories: number;
  date: string; timestamp: string; meal: MealId; src?: string;
}
/** A food someone could log: everything but the when. */
export type FoodDraft = Omit<FoodItem, 'id' | 'date' | 'timestamp'>;
export interface TargetEntry extends Macros { from: string }
export type Sex = 'male' | 'female' | '';
export interface Profile {
  sex: Sex; birthDate: string; heightCm: string | number;
  activity: string; goal: string; weekStart?: number;
}
export interface WeighIn { date: string; kg: number }
export type SiteId = 'neck' | 'shoulders' | 'chest' | 'waist' | 'hips' | 'arm' | 'forearm' | 'thigh' | 'calf';
export interface BodyEntry { date: string; m: Partial<Record<SiteId, number>> }

export interface RoutineExercise { id: string; name: string; sets: number; reps: string; group?: string }
export interface Routine { id: string; name: string; exercises: RoutineExercise[] }
export interface DoneSet { kg: number; reps: number }
export interface DoneExercise { id: string; name: string; group?: string; sets: DoneSet[] }
export interface Workout {
  id: string; date: string; start: number; end: number;
  name: string; routineId: string; exercises: DoneExercise[];
}
export interface LiveSet { id: string; kg: string; reps: string; done: boolean }
export interface LiveExercise { id: string; name: string; group?: string; plan?: { sets: number; reps: string }; sets: LiveSet[] }
export interface ActiveWorkout {
  id: string; name: string; routineId: string; start: number;
  exercises: LiveExercise[]; restEnd?: number | null; restTotal?: number;
}
export interface ChatMsg {
  id: string; role: 'user' | 'assistant'; content: string; timestamp: string;
  itemsAdded?: FoodItem[]; imageDataUrl?: string | null;
  via?: 'history' | 'ai' | 'offline' | 'barcode'; failed?: string;
  /** Set when a correction changed or removed entries: how they were before, so it can be undone. */
  itemsChanged?: FoodItem[]; undo?: FoodItem[] | null; undone?: boolean; ai?: boolean;
}
export interface LibFood extends Macros {
  key: string; name: string; grams: number; calories: number;
  meal: MealId; src: string; last: string; count: number;
}
/** What is stored in the cloud row and in a backup file. */
export interface AppData {
  v: 1; items: FoodItem[]; targets: TargetEntry[]; profile: Profile;
  weights: WeighIn[]; body: BodyEntry[]; routines: Routine[]; workouts: Workout[];
}
export interface DbFood {
  id: string; name: string; brand: string; barcode?: string;
  per100: { kcal: number; p: number; c: number; f: number };
  serving: { g: number; label: string } | null;
  source: 'common' | 'off'; suspect?: boolean; popular?: number; words?: string;
}
