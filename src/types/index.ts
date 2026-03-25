export * from "./database";
export * from "./ai";
export * from "./workout.types";
export * from "./stripe.types";
export * from "./onboarding";
export * from "./titanium";

// Master interfaces for the Data Layer
export interface UserProfile {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  isPro: boolean;
  freeScansLeft: number;
}
