import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Search,
  Users,
  HeartHandshake,
  Mail,
  X,
} from 'lucide-react';
import {
  formatAuthError,
  signInAdmin,
  signOutAdmin,
  subscribeAuthState,
  subscribeContacts,
  subscribeDonations,
  subscribeVolunteers,
} from '../lib/firebase';
import type {
  AdminUser,
  ContactRecord,
  DonationRecord,
  VolunteerDomain,
  VolunteerRecord,
} from '../types/mission';

interface AdminPanelProps {
  onNavigateHome: () => void;
}

type AdminTab = 'volunteers' | 'donations' | 'contacts';

type SelectedDetail =
  | { kind: 'volunteer'; record: VolunteerRecord }
  | { kind: 'donation'; record: DonationRecord }
  | { kind: 'contact'; record: ContactRecord };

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

  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail | null>(null);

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
      setSelectedDetail(null);
    } catch {
      // Ignore transient signOut error
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredVolunteers = useMemo(() => {
    return volunteers.filter((v) => {
      if (domainFilter !== 'Tous' && v.domain !== domainFilter) {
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

  const handleExportCsv = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = 'export.csv';

    if (activeTab === 'volunteers') {
      filename = 'volontaires-mission-volontaire.csv';
      headers = ['Date', 'Nom complet', 'Email', 'WhatsApp', 'Pays', 'Ville', 'Domaine', 'Message'];
      rows = filteredVolunteers.map((v) => [
        formatDateFr(v.createdAtMs),
        v.fullName,
        v.email,
        v.whatsapp,
        v.country,
        v.city,
        v.domain,
        v.message,
      ]);
    } else if (activeTab === 'donations') {
      filename = 'dons-mission-volontaire.csv';
      headers = ['Date', 'Donateur', 'WhatsApp', 'Montant libre', 'Message'];
      rows = filteredDonations.map((d) => [
        formatDateFr(d.createdAtMs),
        d.name,
        d.whatsapp || d.country || '',
        d.amount,
        d.message,
      ]);
    } else {
      filename = 'contacts-mission-volontaire.csv';
      headers = ['Date', 'Nom', 'Email', 'Objet', 'Message'];
      rows = filteredContacts.map((c) => [
        formatDateFr(c.createdAtMs),
        c.name,
        c.email,
        c.subject,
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
              {(['Tous', 'Santé', 'Éducation', 'Environnement', 'Construction'] as const).map((dom) => (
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

          {/* Error Banner */}
          {currentError && (
            <div
              role="alert"
              className="m-4 flex items-start gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <p>{currentError}</p>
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
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap">Nom complet</th>
                          <th className="py-3 px-4 whitespace-nowrap">Domaine</th>
                          <th className="py-3 px-4 whitespace-nowrap">Localisation</th>
                          <th className="py-3 px-4 whitespace-nowrap">WhatsApp</th>
                          <th className="py-3 px-4 whitespace-nowrap">Email</th>
                          <th className="py-3 px-4 whitespace-nowrap">Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredVolunteers.map((v) => (
                          <tr
                            key={v.id}
                            onClick={() => setSelectedDetail({ kind: 'volunteer', record: v })}
                            className="hover:bg-stone-50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                              {formatDateFr(v.createdAtMs)}
                            </td>
                            <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                              {v.fullName}
                            </td>
                            <td className="py-3 px-4 text-emerald-900 font-medium whitespace-nowrap">
                              {v.domain}
                            </td>
                            <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                              {v.city ? `${v.city}, ${v.country}` : v.country}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-stone-700 tabular-nums whitespace-nowrap">
                              {v.whatsapp}
                            </td>
                            <td className="py-3 px-4 text-stone-600 whitespace-nowrap">{v.email}</td>
                            <td className="py-3 px-4 text-stone-600 max-w-xs truncate">
                              {v.message || '—'}
                            </td>
                          </tr>
                        ))}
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
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap">Nom</th>
                          <th className="py-3 px-4 whitespace-nowrap">WhatsApp</th>
                          <th className="py-3 px-4 whitespace-nowrap">Montant libre</th>
                          <th className="py-3 px-4 whitespace-nowrap">Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredDonations.map((d) => (
                          <tr
                            key={d.id}
                            onClick={() => setSelectedDetail({ kind: 'donation', record: d })}
                            className="hover:bg-stone-50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                              {formatDateFr(d.createdAtMs)}
                            </td>
                            <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                              {d.name}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-stone-700 tabular-nums whitespace-nowrap">
                              {d.whatsapp || d.country || '—'}
                            </td>
                            <td className="py-3 px-4 font-mono font-semibold text-orange-600 tabular-nums whitespace-nowrap">
                              {d.amount}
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
                          <th className="py-3 px-4 whitespace-nowrap">Date</th>
                          <th className="py-3 px-4 whitespace-nowrap">Nom</th>
                          <th className="py-3 px-4 whitespace-nowrap">Email</th>
                          <th className="py-3 px-4 whitespace-nowrap">Objet</th>
                          <th className="py-3 px-4 whitespace-nowrap">Message</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-200 text-sm">
                        {filteredContacts.map((c) => (
                          <tr
                            key={c.id}
                            onClick={() => setSelectedDetail({ kind: 'contact', record: c })}
                            className="hover:bg-stone-50 cursor-pointer transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-stone-500 tabular-nums whitespace-nowrap">
                              {formatDateFr(c.createdAtMs)}
                            </td>
                            <td className="py-3 px-4 font-semibold text-stone-900 whitespace-nowrap">
                              {c.name}
                            </td>
                            <td className="py-3 px-4 text-stone-600 whitespace-nowrap">{c.email}</td>
                            <td className="py-3 px-4 text-stone-800 whitespace-nowrap">
                              {c.subject || 'Demande générale'}
                            </td>
                            <td className="py-3 px-4 text-stone-600 max-w-md truncate">{c.message}</td>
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
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="bg-white border border-stone-200 rounded-2xl max-w-lg w-full p-6 space-y-5"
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
                onClick={() => setSelectedDetail(null)}
                aria-label="Fermer les détails"
                className="p-2 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedDetail.kind === 'volunteer' && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Domaine</dt>
                  <dd className="font-semibold text-emerald-900 mt-0.5">{selectedDetail.record.domain}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Date</dt>
                  <dd className="font-mono text-xs text-stone-700 tabular-nums mt-0.5">
                    {formatDateFr(selectedDetail.record.createdAtMs)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Email</dt>
                  <dd className="text-stone-800 break-all mt-0.5">{selectedDetail.record.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Téléphone WhatsApp</dt>
                  <dd className="font-mono text-xs text-stone-800 tabular-nums mt-0.5">
                    {selectedDetail.record.whatsapp}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-stone-500">Localisation</dt>
                  <dd className="text-stone-800 mt-0.5">
                    {selectedDetail.record.city}, {selectedDetail.record.country}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-stone-500 mb-1">Message</dt>
                  <dd className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-800 whitespace-pre-wrap leading-relaxed">
                    {selectedDetail.record.message || 'Aucun message complémentaire.'}
                  </dd>
                </div>
              </dl>
            )}

            {selectedDetail.kind === 'donation' && (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-stone-500">Montant libre</dt>
                  <dd className="font-mono text-lg font-bold text-orange-600 tabular-nums mt-0.5">
                    {selectedDetail.record.amount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-stone-500">Date</dt>
                  <dd className="font-mono text-xs text-stone-700 tabular-nums mt-0.5">
                    {formatDateFr(selectedDetail.record.createdAtMs)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-xs text-stone-500">WhatsApp</dt>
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
                  <dt className="text-xs text-stone-500">Objet</dt>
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
            )}
          </div>
        </div>
      )}
    </div>
  );
}
