export type MedicalCategoryFilter = 'all' | 'hospital' | 'clinic';

export type RadiusKm = 3 | 5 | 10;

export type MedicalFacilityType = 'Hospital' | 'Clinic';

export interface MedicalFacility {
  id: string;
  name: string;
  address: string;
  distanceMeters: number;
  lat: number;
  lng: number;
  type: MedicalFacilityType;
  phone: string | null;
  openingHours: string | null;
}
