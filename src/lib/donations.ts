import type { DonationCurrency, DonationRecord } from '../types/mission';

export const DONATION_CURRENCY_OPTIONS: ReadonlyArray<{
  value: DonationCurrency;
  label: string;
  symbol: string;
}> = [
  { value: 'FCFA', label: 'Franc CFA (FCFA)', symbol: 'FCFA' },
  { value: 'EUR', label: 'Euro (€)', symbol: '€' },
  { value: 'USD', label: 'Dollar USD ($)', symbol: '$' },
  { value: 'GBP', label: 'Livre Sterling (£)', symbol: '£' },
  { value: 'CAD', label: 'Dollar Canadien (CAD)', symbol: 'CAD' },
];

export function formatCurrencyLabel(currency: DonationCurrency | '' | undefined): string {
  if (!currency) return 'Non précisée';
  return DONATION_CURRENCY_OPTIONS.find((opt) => opt.value === currency)?.label ?? currency;
}

export function formatCurrencySymbol(currency: DonationCurrency | '' | undefined): string {
  if (!currency) return '';
  return DONATION_CURRENCY_OPTIONS.find((opt) => opt.value === currency)?.symbol ?? currency;
}

export function parseNumericDonationAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip known currency labels/symbols first to verify the remaining value is purely numeric
  const withoutCurrency = trimmed
    .replace(/\b(FCFA|XOF|CFA|EUR|USD|GBP|CAD)\b/gi, '')
    .replace(/[€$£]/g, '')
    .trim();

  if (!withoutCurrency || !/^[\d\s.,]+$/.test(withoutCurrency)) {
    return null;
  }

  let numStr = withoutCurrency.replace(/\s+/g, '');
  if (numStr.includes(',') && numStr.includes('.')) {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else if (numStr.includes(',')) {
    numStr = numStr.replace(',', '.');
  }

  const value = Number.parseFloat(numStr);
  if (Number.isNaN(value) || value <= 0) {
    return null;
  }

  return value;
}

export function formatFrenchNumber(value: number): string {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 2,
  })
    .format(value)
    .replace(/\u202f|\u00a0/g, ' ');
}

export function formatDonationAmountDisplay(
  amount: string,
  currency?: DonationCurrency | ''
): string {
  const trimmed = amount.trim();
  if (!trimmed) return '—';

  const numericValue = parseNumericDonationAmount(trimmed);
  if (numericValue === null) {
    return trimmed;
  }

  const formattedNum = formatFrenchNumber(numericValue);
  const symbol = formatCurrencySymbol(currency);
  return symbol ? `${formattedNum} ${symbol}` : formattedNum;
}

export interface CurrencyTotals {
  FCFA: number;
  EUR: number;
  USD: number;
  GBP: number;
  CAD: number;
  unspecified: number;
}

export function computeDonationTotalsByCurrency(list: DonationRecord[]): CurrencyTotals {
  const totals: CurrencyTotals = {
    FCFA: 0,
    EUR: 0,
    USD: 0,
    GBP: 0,
    CAD: 0,
    unspecified: 0,
  };

  for (const donation of list) {
    if (donation.donationType !== 'Argent') continue;
    const numericValue = parseNumericDonationAmount(donation.amount);
    if (numericValue === null) continue;

    if (donation.currency === 'FCFA') {
      totals.FCFA += numericValue;
    } else if (donation.currency === 'EUR') {
      totals.EUR += numericValue;
    } else if (donation.currency === 'USD') {
      totals.USD += numericValue;
    } else if (donation.currency === 'GBP') {
      totals.GBP += numericValue;
    } else if (donation.currency === 'CAD') {
      totals.CAD += numericValue;
    } else {
      totals.unspecified += numericValue;
    }
  }

  return totals;
}
