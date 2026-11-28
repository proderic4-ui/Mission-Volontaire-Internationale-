export type VolunteerDomain =
  | 'Environnement'
  | 'Social & Culture'
  | 'Enfance'
  | 'Santé'
  | 'Éducation'
  | 'Agriculture'
  | 'Écotourisme'
  | 'Construction';

export type VolunteerStatus = 'Nouveau' | 'Contacté' | 'Accepté' | 'Refusé';

export type DonationType = 'Argent' | 'Matériel';

export type DonationCurrency = 'FCFA' | 'EUR' | 'USD' | 'GBP' | 'CAD';

export interface VolunteerPayload {
  fullName: string;
  email: string;
  whatsapp: string;
  country: string;
  city: string;
  domain: VolunteerDomain;
  message: string;
}

export interface VolunteerRecord extends VolunteerPayload {
  id: string;
  status: VolunteerStatus;
  read: boolean;
  createdAtMs: number | null;
}

export interface DonationPayload {
  name: string;
  email: string;
  whatsapp: string;
  country: string;
  amount: string;
  currency: DonationCurrency;
  message: string;
  donationType?: DonationType;
}

export interface DonationRecord {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  country: string;
  amount: string;
  currency: DonationCurrency | '';
  message: string;
  donationType: DonationType;
  read: boolean;
  createdAtMs: number | null;
}

export interface ContactPayload {
  name: string;
  email: string;
  country: string;
  whatsapp: string;
  subject: string;
  message: string;
}

export interface ContactRecord extends ContactPayload {
  id: string;
  read: boolean;
  createdAtMs: number | null;
}

export interface AdminUser {
  uid: string;
  email: string | null;
}
