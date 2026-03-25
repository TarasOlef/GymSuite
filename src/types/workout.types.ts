import type { RoutineJSON, RoutineExercise, RoutineSection } from "./database";

export namespace WorkoutTypes {
  export type Routine = RoutineJSON;
  export type Section = RoutineSection;
  export type Exercise = RoutineExercise;
  
  export interface DailyPlan {
    dayNumber: number;
    title: string;
    sections: Section[];
    isRestDay: boolean;
  }
}
