import type {
  ContactRecord,
  DonationRecord,
  VolunteerDomain,
  VolunteerRecord,
} from '../types/mission';

export function filterVolunteerRows(
  rows: VolunteerRecord[],
  domainFilter: 'Tous' | VolunteerDomain,
  countryFilter: string,
  searchQuery: string
): VolunteerRecord[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return rows.filter((v) => {
    if (
      domainFilter !== 'Tous' &&
      v.domain.trim().toLowerCase() !== domainFilter.toLowerCase()
    ) {
      return false;
    }
    if (
      countryFilter !== 'Tous' &&
      v.country.trim().toLowerCase() !== countryFilter.toLowerCase()
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      v.fullName.toLowerCase().includes(normalizedQuery) ||
      v.email.toLowerCase().includes(normalizedQuery) ||
      v.whatsapp.toLowerCase().includes(normalizedQuery) ||
      v.country.toLowerCase().includes(normalizedQuery) ||
      v.city.toLowerCase().includes(normalizedQuery) ||
      v.domain.toLowerCase().includes(normalizedQuery) ||
      v.status.toLowerCase().includes(normalizedQuery) ||
      v.message.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function filterDonationRows(
  rows: DonationRecord[],
  countryFilter: string,
  searchQuery: string
): DonationRecord[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return rows.filter((d) => {
    if (
      countryFilter !== 'Tous' &&
      (d.country ?? '').trim().toLowerCase() !== countryFilter.toLowerCase()
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      d.name.toLowerCase().includes(normalizedQuery) ||
      d.email.toLowerCase().includes(normalizedQuery) ||
      d.whatsapp.toLowerCase().includes(normalizedQuery) ||
      (d.country ?? '').toLowerCase().includes(normalizedQuery) ||
      d.amount.toLowerCase().includes(normalizedQuery) ||
      d.currency.toLowerCase().includes(normalizedQuery) ||
      d.donationType.toLowerCase().includes(normalizedQuery) ||
      d.message.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function filterContactRows(
  rows: ContactRecord[],
  countryFilter: string,
  searchQuery: string
): ContactRecord[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  return rows.filter((c) => {
    if (
      countryFilter !== 'Tous' &&
      (c.country ?? '').trim().toLowerCase() !== countryFilter.toLowerCase()
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      c.name.toLowerCase().includes(normalizedQuery) ||
      c.email.toLowerCase().includes(normalizedQuery) ||
      (c.whatsapp ?? '').toLowerCase().includes(normalizedQuery) ||
      (c.country ?? '').toLowerCase().includes(normalizedQuery) ||
      c.subject.toLowerCase().includes(normalizedQuery) ||
      c.message.toLowerCase().includes(normalizedQuery)
    );
  });
}
