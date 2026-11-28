import { getCountryDialCode, stripLeadingDialCode } from '../lib/countries';

interface PhoneInputWithDialCodeProps {
  id: string;
  country: string;
  value: string;
  onChange: (localNumber: string) => void;
  placeholder?: string;
  variant?: 'stone' | 'white';
  required?: boolean;
}

export function PhoneInputWithDialCode({
  id,
  country,
  value,
  onChange,
  placeholder = '90 00 00 00',
  variant = 'stone',
  required = true,
}: PhoneInputWithDialCodeProps) {
  const dialCode = getCountryDialCode(country);

  const wrapperBgClass =
    variant === 'white'
      ? 'bg-white'
      : 'bg-stone-50 focus-within:bg-white';

  const handleChange = (nextValue: string) => {
    const cleaned = stripLeadingDialCode(nextValue, dialCode);
    onChange(cleaned);
  };

  return (
    <div
      className={`flex items-center w-full min-h-[44px] ${wrapperBgClass} border border-stone-300 rounded-lg overflow-hidden focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/20 transition-colors`}
    >
      <span
        aria-label={`Indicatif ${country}`}
        className="px-3 py-2.5 text-sm font-mono font-semibold text-stone-500 bg-stone-100 border-r border-stone-200 select-none shrink-0"
      >
        {dialCode}
      </span>
      <input
        id={id}
        type="tel"
        required={required}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 min-w-0 px-3 py-2.5 bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
      />
    </div>
  );
}
