import type {
  ChildrenStatus,
  CommuteMode,
  HealthSensitivity,
  LocationPreference,
  MaritalStatus,
  ProfessionOption,
  YesNoOption,
} from '../types/profile';

export const PROFESSION_OPTIONS: readonly ProfessionOption[] = [
  'Student',
  'Office / Indoor Worker',
  'Outdoor / Field Worker',
  'Daily Commuter / Driver',
  'Athlete / Regular Outdoor Exerciser',
  'Work from Home / Homemaker',
  'Retired',
] as const;

export const MARITAL_STATUS_OPTIONS: readonly MaritalStatus[] = [
  'Single',
  'Married',
] as const;

export const CHILDREN_OPTIONS: readonly ChildrenStatus[] = [
  'Yes',
  'No',
] as const;

export const COMMUTE_MODE_OPTIONS: readonly CommuteMode[] = [
  'Walking / Cycling',
  'Two-Wheeler',
  'Bus / Metro / Train',
  'Car / Cab',
  'Mostly Indoors',
] as const;

export const YES_NO_OPTIONS: readonly YesNoOption[] = ['Yes', 'No'] as const;

export const NONE_HEALTH_OPTION: HealthSensitivity = 'None of the above';

export const HEALTH_SENSITIVITY_OPTIONS: readonly HealthSensitivity[] = [
  'Asthma',
  'Seasonal Allergies / Sinusitis',
  'COPD / Chronic Bronchitis',
  'Heart / Cardiovascular Condition',
  'Pregnancy',
  'General Sensitivity (frequent coughing or eye irritation)',
  'None of the above',
] as const;

export interface LocationChoiceMeta {
  value: LocationPreference;
  title: string;
  description: string;
}

export const LOCATION_PREFERENCE_OPTIONS: readonly LocationChoiceMeta[] = [
  {
    value: 'always',
    title: 'Always allow location',
    description: 'Continuous local AQI updates and proactive pollution alerts.',
  },
  {
    value: 'while_using',
    title: 'Allow only while using the site',
    description: 'Checks your location only when Urban Air is open.',
  },
] as const;

export const AGE_MIN = 5;
export const AGE_MAX = 120;

export interface PresetCityOption {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
}

export const PRESET_CITIES: readonly PresetCityOption[] = [
  {
    id: 'delhi-ncr',
    label: 'Delhi-NCR (Winter Smog)',
    city: 'Delhi-NCR',
    lat: 28.6139,
    lng: 77.209,
  },
  {
    id: 'lucknow',
    label: 'Lucknow',
    city: 'Lucknow',
    lat: 26.8467,
    lng: 80.9462,
  },
  {
    id: 'mumbai',
    label: 'Mumbai',
    city: 'Mumbai',
    lat: 19.076,
    lng: 72.8777,
  },
  {
    id: 'bengaluru',
    label: 'Bengaluru',
    city: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
  },
] as const;
