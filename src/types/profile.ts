export type ProfessionOption =
  | 'Student'
  | 'Office / Indoor Worker'
  | 'Outdoor / Field Worker'
  | 'Daily Commuter / Driver'
  | 'Athlete / Regular Outdoor Exerciser'
  | 'Work from Home / Homemaker'
  | 'Retired';

export type MaritalStatus = 'Single' | 'Married';

export type ChildrenStatus = 'Yes' | 'No';

export type CommuteMode =
  | 'Walking / Cycling'
  | 'Two-Wheeler'
  | 'Bus / Metro / Train'
  | 'Car / Cab'
  | 'Mostly Indoors';

export type YesNoOption = 'Yes' | 'No';

export type HealthSensitivity =
  | 'Asthma'
  | 'Seasonal Allergies / Sinusitis'
  | 'COPD / Chronic Bronchitis'
  | 'Heart / Cardiovascular Condition'
  | 'Pregnancy'
  | 'General Sensitivity (frequent coughing or eye irritation)'
  | 'None of the above';

export type LocationPreference = 'always' | 'while_using';

export type GeolocationStatus =
  'granted' | 'denied' | 'unavailable' | 'pending';

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
  capturedAt: string;
}

export interface LocationState {
  preference: LocationPreference;
  status: GeolocationStatus;
  coordinates: Coordinates | null;
  statusNote?: string;
  city?: string;
  stationName?: string;
  updatedAt?: string;
  sourceMode?: 'gps' | 'manual' | 'ip' | 'preset';
}

export type ThemeMode = 'light' | 'dark';

export interface UserProfile {
  id: string;
  fullName: string;
  age: number;
  profession: ProfessionOption;
  maritalStatus: MaritalStatus | null;
  hasChildren: ChildrenStatus | null;
  commuteMode?: CommuteMode | null;
  outdoorSports?: YesNoOption | null;
  hasAirPurifier?: YesNoOption | null;
  theme?: ThemeMode;
  healthSensitivities: HealthSensitivity[];
  location: LocationState;
  createdAt: string;
  updatedAt: string;
}

export interface OnboardingDraft {
  profession: ProfessionOption | null;
  maritalStatus: MaritalStatus | null;
  hasChildren: ChildrenStatus | null;
  commuteMode: CommuteMode | null;
  outdoorSports: YesNoOption | null;
  hasAirPurifier: YesNoOption | null;
  healthSensitivities: HealthSensitivity[];
  fullName: string;
  age: string;
  locationPreference: LocationPreference | null;
}
