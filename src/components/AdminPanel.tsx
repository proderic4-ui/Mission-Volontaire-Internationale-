import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Search,
  Trash2,
  Users,
  HeartHandshake,
  X,
} from 'lucide-react';
import {
  deleteContact,
  deleteVolunteer,
  formatAuthError,
  signInAdmin,
  signOutAdmin,
  subscribeAuthState,
  subscribeContacts,
  subscribeDonations,
  subscribeVolunteers,
  updateContactRead,
  updateVolunteerStatus,
} from '../lib/firebase';
import type {
  AdminUser,
  ContactRecord,
  DonationRecord,
  VolunteerDomain,
  VolunteerRecord,
  VolunteerStatus,
} from '../types/mission';

interface AdminPanelProps {
  onNavigateHome: () => void;
}

type AdminTab = 'volunteers' | 'donations' | 'contacts';

type SelectedDetailRef = {
  kind: 'volunteer' | 'donation' | 'contact';
  id: string;
};

type PendingDelete = {
  kind: 'volunteer' | 'contact';
  id: string;
  label: string;
};

const DOMAIN_FILTERS: ReadonlyArray<'Tous' | VolunteerDomain> = [
  'Tous',
  'Environnement',
  'Social & Culture',
  'Enfance',
  'Santé',
  'Éducation',
  'Agriculture',
  'Écotourisme',
  'Construction',
];

const VOLUNTEER_STATUSES: ReadonlyArray<VolunteerStatus> = [
  'Nouveau',
  'Contacté',
  'Accepté',
  'Refusé',
];

const STATUS_BADGE_CLASSES: Record<VolunteerStatus, string> = {
  Nouveau: 'bg-sky-50 text-sky-800 border-sky-200',
  Contacté: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepté: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Refusé: 'bg-red-50 text-red-800 border-red-200',
};

const STATUS_ACTIVE_BUTTON_CLASSES: Record<VolunteerStatus, string> = {
  Nouveau: 'bg-sky-600 text-white border-sky-600',
  Contacté: 'bg-amber-600 text-white border-amber-600',
  Accepté: 'bg-emerald-700 text-white border-emerald-700',
  Refusé: 'bg-red-600 text-white border-red-600',
};

function formatDateFr(ms: number | null): string {
  if (!ms) return 'En attente';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatPhoneHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

function parseDonationAmount(raw: string): { value: number; currency: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const numericMatch = trimmed.match(/[\d\s.,]+/);
  if (!numericMatch) return null;

  let numStr = numericMatch[0].replace(/\s+/g, '');
  if (numStr.includes(',') && numStr.includes('.')) {
    numStr = numStr.replace(/\./g, '').replace(',', '.');
  } else if (numStr.includes(',')) {
    numStr = numStr.replace(',', '.');
  }
  const value = Number.parseFloat(numStr);
  if (Number.isNaN(value) || value <= 0) return null;

  const upper = trimmed.toUpperCase();
  let currency = '€';
  if (upper.includes('FCFA') || upper.includes('XOF') || upper.includes('CFA')) {
    currency = 'FCFA';
  } else if (upper.includes('USD') || upper.includes('$')) {
    currency = '$';
  } else if (upper.includes('EUR') || upper.includes('€')) {
    currency = '€';
  }

  return { value, currency };
}

function formatDonationsTotalSummary(list: DonationRecord[]): string {
  const totalsByCurrency = new Map<string, number>();

  for (const donation of list) {
    if (donation.donationType !== 'Argent') continue;
    const parsed = parseDonationAmount(donation.amount);
    if (!parsed) continue;
    totalsByCurrency.set(
      parsed.currency,
      (totalsByCurrency.get(parsed.currency) ?? 0) + parsed.value
    );
  }

  if (totalsByCurrency.size === 0) {
    return '0 €';
  }

  return Array.from(totalsByCurrency.entries())
    .map(([currency, total]) => {
      const formattedNumber = new Intl.NumberFormat('fr-FR', {
        maximumFractionDigits: 2,
      }).format(total);
      return currency === '$' ? `$${formattedNumber}` : `${formattedNumber} ${currency}`;
    })
    .join(' · ');
}

export function AdminPanel({ onNavigateHome }: AdminPanelProps) {
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<AdminUser | null>(null);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('volunteers');
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<'Tous' | VolunteerDomain>('Tous');

  const [volunteers, setVolunteers] = useState<VolunteerRecord[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);

  const [loadingVol, setLoadingVol] = useState(true);
  const [loadingDon, setLoadingDon] = useState(true);
  const [loadingCon, setLoadingCon] = useState(true);

  const [volError, setVolError] = useState('');
  const [donError, setDonError] = useState('');
  const [conError, setConError] = useState('');

  const [selectedDetailRef, setSelectedDetailRef] = useState<SelectedDetailRef | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeAuthState(
      (nextUser) => {
        setUser(nextUser);
        setAuthChecking(false);
      },
      () => {
        setAuthChecking(false);
        setLoginError("Impossible d'initialiser Firebase Auth.");
      }
    );
    return unsubscribe;
  }, []);

  // Subscribe to all 3 Firestore collections in real-time ONLY when authenticated
  useEffect(() => {
    if (!user) {
      setVolunteers([]);
      setDonations([]);
      setContacts([]);
      return;
    }

    setLoadingVol(true);
    setLoadingDon(true);
    setLoadingCon(true);
    setVolError('');
    setDonError('');
    setConError('');

    const unsubVol = subscribeVolunteers(
      (rows) => {
        setVolunteers(rows);
        setLoadingVol(false);
        setVolError('');
      },
      (msg) => {
        setVolError(msg);
        setLoadingVol(false);
      }
    );

    const unsubDon = subscribeDonations(
      (rows) => {
        setDonations(rows);
        setLoadingDon(false);
        setDonError('');
      },
      (msg) => {
        setDonError(msg);
        setLoadingDon(false);
      }
    );

    const unsubCon = subscribeContacts(
      (rows) => {
        setContacts(rows);
        setLoadingCon(false);
        setConError('');
      },
      (msg) => {
        setConError(msg);
        setLoadingCon(false);
      }
    );

    return () => {
      unsubVol();
      unsubDon();
      unsubCon();
    };
  }, [user]);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setLoginError('Veuillez saisir votre email et votre mot de passe.');
      return;
    }

    setLoginLoading(true);
    setLoginError('');
    try {
      const signedInUser = await signInAdmin(email, password);
      setUser(signedInUser);
      setPassword('');
    } catch (err) {
      setLoginError(formatAuthError(err));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutAdmin();
      setUser(null);
      setSelectedDetailRef(null);
      setPendingDelete(null);
    } catch {
      // Ignore transient signOut error
    }
  };

  const handleCopyEmail = async (targetEmail: string, key: string) => {
    if (!targetEmail) return;
    try {
      await navigator.clipboard.writeText(targetEmail);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      setActionError("Impossible de copier l'adresse email dans le presse-papiers.");
    }
  };

  const handleStatusChange = async (id: string, status: VolunteerStatus) => {
    setUpdatingId(id);
    setActionError('');
    try {
      await updateVolunteerStatus(id, status);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du statut.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleContactRead = async (contact: ContactRecord) => {
    setUpdatingId(contact.id);
    setActionError('');
    try {
      await updateContactRead(contact.id, !contact.read);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour du message.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setActionError('');
    try {
      if (pendingDelete.kind === 'volunteer') {
        await deleteVolunteer(pendingDelete.id);
      } else {
        await deleteContact(pendingDelete.id);
      }
      if (selectedDetailRef?.id === pendingDelete.id && selectedDetailRef?.kind === pendingDelete.kind) {
        setSelectedDetailRef(null);
      }
      setPendingDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    } finally {
      setDeleting(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredVolunteers = useMemo(() => {
    return volunteers.filter((v) => {
      if (
        domainFilter !== 'Tous' &&
        v.domain.trim().toLowerCase() !== domainFilter.toLowerCase()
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
  }, [volunteers, domainFilter, normalizedQuery]);

  const filteredDonations = useMemo(() => {
    if (!normalizedQuery) return donations;
    return donations.filter(
      (d) =>
        d.name.toLowerCase().includes(normalizedQuery) ||
        d.whatsapp.toLowerCase().includes(normalizedQuery) ||
        (d.country ?? '').toLowerCase().includes(normalizedQuery) ||
        d.amount.toLowerCase().includes(normalizedQuery) ||
        d.donationType.toLowerCase().includes(normalizedQuery) ||
        d.message.toLowerCase().includes(normalizedQuery)
    );
  }, [donations, normalizedQuery]);

  const filteredContacts = useMemo(() => {
    if (!normalizedQuery) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(normalizedQuery) ||
        c.email.toLowerCase().includes(normalizedQuery) ||
        c.subject.toLowerCase().includes(normalizedQuery) ||
        c.message.toLowerCase().includes(normalizedQuery)
    );
  }, [contacts, normalizedQuery]);

  const donationSummary = useMemo(() => {
    const moneyCount = donations.filter((d) => d.donationType === 'Argent').length;
    const materialCount = donations.filter((d) => d.donationType === 'Matériel').length;
    const totalFormatted = formatDonationsTotalSummary(donations);
    return { moneyCount, materialCount, totalFormatted };
  }, [donations]);

  const selectedDetail = useMemo(() => {
    if (!selectedDetailRef) return null;
    if (selectedDetailRef.kind === 'volunteer') {
      const record = volunteers.find((v) => v.id === selectedDetailRef.id);
      return record ? { kind: 'volunteer' as const, record } : null;
    }
    if (selectedDetailRef.kind === 'donation') {
      const record = donations.find((d) => d.id === selectedDetailRef.id);
      return record ? { kind: 'donation' as const, record } : null;
    }
    const record = contacts.find((c) => c.id === selectedDetailRef.id);
    return record ? { kind: 'contact' as const, record } : null;
  }, [selectedDetailRef, volunteers, donations, contacts]);

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = 'export.csv';

    if (activeTab === 'volunteers') {
      filename = 'volontaires-mission-volontaire.csv';
      headers = [
        'Date',
        'Nom complet',
        'Email',
        'Téléphone',
        'Pays',
        'Ville',
        'Domaine',
        'Statut',
        'Message',
      ];
      rows = filteredVolunteers.map((v) => [
        formatDateFr(v.createdAtMs),
        v.fullName,
        v.email,
        v.whatsapp,
        v.country,
        v.city,
        v.domain,
        v.status,
        v.message,
      ]);
    } else if (activeTab === 'donations') {
      filename = 'dons-mission-volontaire.csv';
      headers = ['Date', 'Nom du donateur', 'Téléphone', 'Montant', 'Type de don', 'Message'];
      rows = filteredDonations.map((d) => [
        formatDateFr(d.createdAtMs),
        d.name,
        d.whatsapp || d.country || '',
        d.amount,
        d.donationType,
        d.message,
      ]);
    } else {
      filename = 'contacts-mission-volontaire.csv';
      headers = ['Date', 'Nom', 'Email', 'Sujet', 'Statut', 'Message'];
      rows = filteredContacts.map((c) => [
        formatDateFr(c.createdAtMs),
        c.name,
        c.email,
        c.subject,
        c.read ? 'Lu' : 'Non lu',
        c.message,
      ]);
    }

    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsvCell).join(';'), ...rows.map((r) => r.map(escapeCsvCell).join(';'))].join(
        '\n'
      );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-6">
        <Loader2 className="w-7 h-7 text-emerald-800 animate-spin mb-3" />
        <p className="text-sm font-medium text-stone-600">
          Vérification de votre session administrateur...
        </p>
      </div>
    );
  }

  // AUTH GATE: If not signed in, render ONLY the Login View
  if (!user) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto pt-8 sm:pt-16">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-600 hover:text-emerald-900 mb-8 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour au site public
          </a>

          <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-950 text-orange-400 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-stone-950">
                  Espace Administration
                </h1>
                <p className="text-xs text-stone-500">
                  Mission Volontaire International
                </p>
              </div>
            </div>

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-sm font-medium text-stone-800 mb-1.5">
                  Adresse email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mission-volontaire.org"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-sm font-medium text-stone-800 mb-1.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 bg-stone-50 border border-stone-300 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-stone-500 hover:text-stone-800 rounded-md"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs sm:text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p>{loginError}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-orange-600"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Connexion en cours...
                  </>
                ) : (
                  'Se connecter'
                )}
              </button>
            </form>
          </div>
        </div>

        <p className="text-center text-xs text-stone-500 py-4">
          Accès réservé à la direction et à la coordination de Mission Volontaire International.
        </p>
      </div>
    );
  }

  const currentLoading =
    activeTab === 'volunteers' ? loadingVol : activeTab === 'donations' ? loadingDon : loadingCon;
  const currentError =
    activeTab === 'volunteers' ? volError : activeTab === 'donations' ? donError : conError;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* ADMIN TOP BAR */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-emerald-900 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Site public</span>
            </a>
            <span className="text-stone-300" aria-hidden="true">/</span>
            <h1 className="font-display text-base sm:text-lg font-bold text-stone-950 truncate">
              Administration · Mission Volontaire
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs font-mono text-stone-500 truncate max-w-[220px]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* SUMMARY KPI STRIP */}
        <section aria-label="Indicateurs en temps réel" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-stone-200 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-1">Candidatures volontaires</p>
              <p className="font-display text-2xl font-bold text-stone-950 tabular-nums">
                {loadingVol ? '—' : volunteers.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-800 shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-1">Dons enregistrés</p>
              <p className="font-display text-2xl font-bold text-orange-600 tabular-nums">
                {loadingDon ? '—' : donations.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600 shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-stone-500 mb-1">Messages de contact</p>
              <p className="font-display text-2xl font-bold text-stone-950 tabular-nums">
                {loadingCon ? '—' : contacts.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 shrink-0">
              <Mail className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* TABS + CONTROLS TOOLBAR */}
        <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-stone-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* 3 Tabs */}
            <div role="tablist" aria-label="Collections Firestore" className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl overflow-x-auto">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'volunteers'}
                onClick={() => setActiveTab('volunteers')}
                className={`px-4 py-2 min-h-[40px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'volunteers'
                    ? 'bg-emerald-900 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Volontaires <span className="ml-1 font-mono text-xs tabular-nums opacity-85">({volunteers.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'donations'}
                onClick={() => setActiveTab('donations')}
                className={`px-4 py-2 min-h-[40px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'donations'
                    ? 'bg-emerald-900 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Dons <span className="ml-1 font-mono text-xs tabular-nums opacity-85">({donations.length})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'contacts'}
                onClick={() => setActiveTab('contacts')}
                className={`px-4 py-2 min-h-[40px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'contacts'
                    ? 'bg-emerald-900 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Contacts <span className="ml-1 font-mono text-xs tabular-nums opacity-85">({contacts.length})</span>
              </button>
            </div>

            {/* Search + Export */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  aria-label="Rechercher dans la liste"
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-lg text-sm text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:border-emerald-700"
                />
              </div>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-sm font-medium text-stone-700 bg-white hover:bg-stone-50 border border-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                Exporter CSV
              </button>
            </div>
          </div>

          {/* Domain filter strip for Volunteers tab */}
          {activeTab === 'volunteers' && (
            <div className="px-4 sm:px-5 py-3 bg-stone-50 border-b border-stone-200 flex items-center gap-2 overflow-x-auto">
              <span className="text-xs font-medium text-stone-500 mr-1 whitespace-nowrap">Domaine :</span>
              {DOMAIN_FILTERS.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setDomainFilter(dom)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    domainFilter === dom
                      ? 'bg-orange-600 text-white'
                      : 'bg-white text-stone-700 border border-stone-200 hover:border-stone-300'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          )}

          {/* Donations total summary strip */}
          {activeTab === 'donations' && !loadingDon && (
            <div className="px-4 sm:px-5 py-3.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium text-stone-500">Total des dons :</span>
                <span className="font-display text-lg font-bold text-orange-600 tabular-nums">
                  {donationSummary.totalFormatted}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                <span className="px-2.5 py-1 rounded-md bg-white border border-stone-200 font-medium tabular-nums">
                  {donations.length} don{donations.length > 1 ? 's' : ''} au total
                </span>
                <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium tabular-nums">
                  {donationSummary.moneyCount} Argent
                </span>
                <span className="px-2.5 py-1 rounded-md bg-stone-100 border border-stone-200 text-stone-700 font-medium tabular-nums">
                  {donationSummary.materialCount} Matériel
                </span>
              </div>
            </div>
          )}

          {/* Action / Error Banners */}
          {(currentError || actionError) && (
            <div
              role="alert"
              className="m-4 flex items-start justify-between gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <p>{actionError || currentError}</p>
              </div>
              {actionError && (
                <button
                  type="button"
                  onClick={() => setActionError('')}
                  aria-label="Fermer le message d'erreur"
                  className="p-1 text-red-700 hover:text-red-900 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Loading Skeleton */}
          {currentLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="h-11 bg-stone-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* TAB 1: VOLUNTEERS */}
              {activeTab === 'volunteers' && (
                <>
                  {filteredVolunteers.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="font-display text-base font-semibold text-stone-900 mb-1">
                        Aucune candidature trouvée
                      </p>
                      <p className="text-sm text-stone-500">
                        Les nouvelles inscriptions envoyées depuis la section « Devenir Volontaire » apparaîtront ici en temps réel.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-semibold text-stone-500">
                          <th className="py-3 px-4 whitespace-nowrap">Nom complet</th>
                          <th className="py-3 px-4 whitespace-nowrap">Email</th>
                          <th className="py-3 px-4 whitespace-nowrap">Téléphone</th>
                          <th className="py-3 px-4 whitespace-nowrap">Domaine</th>
                          <th className="py-3 px-4 whitespace-nowrap">Date d'inscription</th>
                          <th className="py-3 px-4 whitespace-nowrap">Statut</th>
                          <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredVolunteers.map((v) => {
                          const phoneHref = formatPhoneHref(v.whatsapp);
                          const copyKey = `vol-${v.id}`;
                          return (
                            <tr
                              key={v.id}
                              onClick={() => setSelectedDetailRef({ kind: 'volunteer', id: v.id })}
                              className="hover:bg-stone-50 cursor-pointer transition-colors"
                            >
                              <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                                {v.fullName}
                              </td>
                              <td className="py-3 px-4 text-stone-600 whitespace-nowrap">{v.email}</td>
                              <td className="py-3 px-4 font-mono text-xs text-stone-700 tabular-nums whitespace-nowrap">
                                {v.whatsapp || '—'}
                              </td>
                              <td className="py-3 px-4 text-emerald-900 font-medium whitespace-nowrap">
                                {v.domain}
                              </td>
                              <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                                {formatDateFr(v.createdAtMs)}
                              </td>
                              <td
                                className="py-3 px-4 whitespace-nowrap"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <select
                                  aria-label={`Statut de ${v.fullName}`}
                                  value={v.status}
                                  disabled={updatingId === v.id}
                                  onChange={(e) =>
                                    handleStatusChange(v.id, e.target.value as VolunteerStatus)
                                  }
                                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:opacity-60 ${STATUS_BADGE_CLASSES[v.status]}`}
                                >
                                  {VOLUNTEER_STATUSES.map((st) => (
                                    <option key={st} value={st} className="bg-white text-stone-900">
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td
                                className="py-3 px-4 whitespace-nowrap text-right"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyEmail(v.email, copyKey)}
                                    title="Copier l'email"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-white hover:bg-stone-100 border border-stone-200 rounded-md transition-colors"
                                  >
                                    {copiedKey === copyKey ? (
                                      <>
                                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                                        <span>Copié</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copier l'email</span>
                                      </>
                                    )}
                                  </button>

                                  {phoneHref && (
                                    <a
                                      href={phoneHref}
                                      title="Appeler"
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      <span>Appeler</span>
                                    </a>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'volunteer',
                                        id: v.id,
                                        label: v.fullName,
                                      })
                                    }
                                    title="Supprimer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Supprimer</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </>
              )}

              {/* TAB 2: DONATIONS */}
              {activeTab === 'donations' && (
                <>
                  {filteredDonations.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="font-display text-base font-semibold text-stone-900 mb-1">
                        Aucun don enregistré
                      </p>
                      <p className="text-sm text-stone-500">
                        Les contributions soumises depuis la section « Faire un Don » s’afficheront automatiquement ici.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-semibold text-stone-500">
                          <th className="py-3 px-4 whitespace-nowrap">Nom du donateur</th>
                          <th className="py-3 px-4 whitespace-nowrap">Montant</th>
                          <th className="py-3 px-4 whitespace-nowrap">Type de don</th>
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap">Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredDonations.map((d) => (
                          <tr
                            key={d.id}
                            onClick={() => setSelectedDetailRef({ kind: 'donation', id: d.id })}
                            className="hover:bg-stone-50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                              {d.name}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-orange-600 tabular-nums whitespace-nowrap">
                              {d.amount || '—'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-md border ${
                                  d.donationType === 'Argent'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {d.donationType}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                              {formatDateFr(d.createdAtMs)}
                            </td>
                            <td className="py-3 px-4 text-stone-600 max-w-md truncate">
                              {d.message || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}

              {/* TAB 3: CONTACTS */}
              {activeTab === 'contacts' && (
                <>
                  {filteredContacts.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="font-display text-base font-semibold text-stone-900 mb-1">
                        Aucun message de contact
                      </p>
                      <p className="text-sm text-stone-500">
                        Les demandes envoyées depuis le formulaire Contact apparaîtront ici en direct.
                      </p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-stone-200 bg-stone-50/70 text-xs font-semibold text-stone-500">
                          <th className="py-3 px-4 whitespace-nowrap">Nom</th>
                          <th className="py-3 px-4 whitespace-nowrap">Email</th>
                          <th className="py-3 px-4 whitespace-nowrap">Sujet</th>
                          <th className="py-3 px-4 whitespace-nowrap">Message</th>
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredContacts.map((c) => (
                          <tr
                            key={c.id}
                            onClick={() => setSelectedDetailRef({ kind: 'contact', id: c.id })}
                            className={`hover:bg-stone-50 cursor-pointer transition-colors ${
                              c.read ? 'bg-stone-50/40' : 'bg-white'
                            }`}
                          >
                            <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                              <span className="inline-flex items-center gap-2">
                                {!c.read && (
                                  <span
                                    className="w-2 h-2 rounded-full bg-orange-600 shrink-0"
                                    title="Non lu"
                                  />
                                )}
                                <span className={c.read ? 'text-stone-600 font-medium' : ''}>
                                  {c.name}
                                </span>
                              </span>
                            </td>
                            <td className="py-3 px-4 text-stone-600 whitespace-nowrap">{c.email}</td>
                            <td className="py-3 px-4 text-stone-800 whitespace-nowrap">
                              {c.subject || 'Demande générale'}
                            </td>
                            <td className="py-3 px-4 text-stone-600 max-w-md truncate">{c.message}</td>
                            <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                              {formatDateFr(c.createdAtMs)}
                            </td>
                            <td
                              className="py-3 px-4 whitespace-nowrap text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={updatingId === c.id}
                                  onClick={() => handleToggleContactRead(c)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors disabled:opacity-60 ${
                                    c.read
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{c.read ? 'Lu' : 'Marqué comme lu'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingDelete({
                                      kind: 'contact',
                                      id: c.id,
                                      label: c.name,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Supprimer</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </main>

      {/* DETAIL MODAL FOR FULL MESSAGE READING */}
      {selectedDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedDetailRef(null)}
        >
          <div
            className="bg-white border border-stone-200 rounded-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
              <div>
                <p className="text-xs font-medium text-emerald-800 mb-1">
                  {selectedDetail.kind === 'volunteer'
                    ? 'Fiche Volontaire'
                    : selectedDetail.kind === 'donation'
                    ? 'Fiche Don'
                    : 'Message de Contact'}
                </p>
                <h2 className="font-display text-xl font-bold text-stone-950">
                  {selectedDetail.kind === 'volunteer'
                    ? selectedDetail.record.fullName
                    : selectedDetail.record.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailRef(null)}
                aria-label="Fermer les détails"
                className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedDetail.kind === 'volunteer' && (
              <div className="space-y-5">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-stone-500">Domaine</dt>
                    <dd className="font-semibold text-emerald-900 mt-0.5">
                      {selectedDetail.record.domain}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Date d'inscription</dt>
                    <dd className="font-mono text-xs text-stone-700 tabular-nums mt-0.5">
                      {formatDateFr(selectedDetail.record.createdAtMs)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Email</dt>
                    <dd className="text-stone-800 break-all mt-0.5">{selectedDetail.record.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Téléphone</dt>
                    <dd className="font-mono text-xs text-stone-800 tabular-nums mt-0.5">
                      {selectedDetail.record.whatsapp || '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-stone-500">Localisation</dt>
                    <dd className="text-stone-800 mt-0.5">
                      {selectedDetail.record.city
                        ? `${selectedDetail.record.city}, ${selectedDetail.record.country}`
                        : selectedDetail.record.country || '—'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-stone-500 mb-1.5">Statut de la candidature</dt>
                    <dd className="flex flex-wrap gap-2">
                      {VOLUNTEER_STATUSES.map((st) => {
                        const isActive = selectedDetail.record.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={updatingId === selectedDetail.record.id}
                            onClick={() => handleStatusChange(selectedDetail.record.id, st)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-60 ${
                              isActive
                                ? STATUS_ACTIVE_BUTTON_CLASSES[st]
                                : `${STATUS_BADGE_CLASSES[st]} hover:opacity-85`
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-stone-500 mb-1">Message du volontaire</dt>
                    <dd className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-800 whitespace-pre-wrap leading-relaxed">
                      {selectedDetail.record.message || 'Aucun message complémentaire.'}
                    </dd>
                  </div>
                </dl>

                <div className="pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyEmail(
                          selectedDetail.record.email,
                          `modal-vol-${selectedDetail.record.id}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 rounded-lg transition-colors"
                    >
                      {copiedKey === `modal-vol-${selectedDetail.record.id}` ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-700" />
                          <span>Email copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copier l'email</span>
                        </>
                      )}
                    </button>

                    {formatPhoneHref(selectedDetail.record.whatsapp) && (
                      <a
                        href={formatPhoneHref(selectedDetail.record.whatsapp)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                        <span>Appeler</span>
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setPendingDelete({
                        kind: 'volunteer',
                        id: selectedDetail.record.id,
                        label: selectedDetail.record.fullName,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Supprimer</span>
                  </button>
                </div>
              </div>
            )}

            {selectedDetail.kind === 'donation' && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Montant</dt>
                  <dd className="font-mono text-lg font-bold text-orange-600 tabular-nums mt-0.5">
                    {selectedDetail.record.amount || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Type de don</dt>
                  <dd className="mt-1">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-md border ${
                        selectedDetail.record.donationType === 'Argent'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {selectedDetail.record.donationType}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Date</dt>
                  <dd className="font-mono text-xs text-stone-700 tabular-nums mt-0.5">
                    {formatDateFr(selectedDetail.record.createdAtMs)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Téléphone / WhatsApp</dt>
                  <dd className="font-mono text-xs text-stone-800 tabular-nums mt-0.5">
                    {selectedDetail.record.whatsapp || selectedDetail.record.country || '—'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-stone-500 mb-1">Message</dt>
                  <dd className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-800 whitespace-pre-wrap leading-relaxed">
                    {selectedDetail.record.message || 'Aucun message.'}
                  </dd>
                </div>
              </dl>
            )}

            {selectedDetail.kind === 'contact' && (
              <div className="space-y-5">
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-stone-500">Email</dt>
                    <dd className="text-stone-800 break-all mt-0.5">{selectedDetail.record.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Date</dt>
                    <dd className="font-mono text-xs text-stone-700 tabular-nums mt-0.5">
                      {formatDateFr(selectedDetail.record.createdAtMs)}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-stone-500">Sujet</dt>
                    <dd className="font-medium text-stone-900 mt-0.5">
                      {selectedDetail.record.subject || 'Demande générale'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-stone-500 mb-1">Message</dt>
                    <dd className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-800 whitespace-pre-wrap leading-relaxed">
                      {selectedDetail.record.message}
                    </dd>
                  </div>
                </dl>

                <div className="pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={updatingId === selectedDetail.record.id}
                    onClick={() => handleToggleContactRead(selectedDetail.record)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors disabled:opacity-60 ${
                      selectedDetail.record.read
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-emerald-800 text-white border-emerald-800 hover:bg-emerald-900'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {selectedDetail.record.read ? 'Lu' : 'Marqué comme lu'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setPendingDelete({
                        kind: 'contact',
                        id: selectedDetail.record.id,
                        label: selectedDetail.record.name,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Supprimer</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div
            className="bg-white border border-stone-200 rounded-2xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-950">
                  Confirmer la suppression
                </h2>
                <p className="text-sm text-stone-600 mt-1">
                  Voulez-vous vraiment supprimer{' '}
                  <span className="font-semibold text-stone-900">{pendingDelete.label}</span> ?
                  Cette action est irréversible.
                </p>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                aria-label="Annuler la suppression"
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Suppression...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>Supprimer</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
