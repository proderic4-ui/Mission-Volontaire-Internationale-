export type VolunteerDomain = 'Santé' | 'Éducation' | 'Environnement' | 'Construction';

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
  createdAtMs: number | null;
}

export interface DonationPayload {
  name: string;
  whatsapp: string;
  amount: string;
  message: string;
}

export interface DonationRecord extends DonationPayload {
  id: string;
  country?: string;
  createdAtMs: number | null;
}

export interface ContactPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactRecord extends ContactPayload {
  id: string;
  createdAtMs: number | null;
}

export interface AdminUser {
  uid: string;
  email: string | null;
}
