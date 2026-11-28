import type {
  AdminUser,
  ContactPayload,
  ContactRecord,
  DonationCurrency,
  DonationPayload,
  DonationRecord,
  DonationType,
  VolunteerDomain,
  VolunteerPayload,
  VolunteerRecord,
  VolunteerStatus,
} from '../types/mission';

const firebaseConfig = {
  apiKey: "AIzaSyCwDz0Qku5HI5T0IEbq_y9f3TAXWyifLVI",
  authDomain: "mission-volontaire-intl.firebaseapp.com",
  projectId: "mission-volontaire-intl",
  storageBucket: "mission-volontaire-intl.firebasestorage.app",
  messagingSenderId: "232043939861",
  appId: "1:232043939861:web:2ae95f629edc6084aa661c",
  measurementId: "G-P8R88HJNSV"
};

const FIREBASE_CDN_BASE = 'https://www.gstatic.com/firebasejs/10.14.1';

interface FirebaseAppModule {
  initializeApp: (config: typeof firebaseConfig) => unknown;
  getApps: () => unknown[];
  getApp: () => unknown;
}

interface FirestoreModule {
  getFirestore: (app: unknown) => unknown;
  collection: (db: unknown, path: string) => unknown;
  doc: (db: unknown, path: string, id: string) => unknown;
  addDoc: (colRef: unknown, data: Record<string, unknown>) => Promise<{ id: string }>;
  updateDoc: (docRef: unknown, data: Record<string, unknown>) => Promise<void>;
  deleteDoc: (docRef: unknown) => Promise<void>;
  serverTimestamp: () => unknown;
  getDocs: (
    ref: unknown
  ) => Promise<{ docs: Array<{ id: string; data: () => Record<string, unknown> }> }>;
  onSnapshot: (
    ref: unknown,
    onNext: (snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }) => void,
    onError?: (error: { code?: string; message?: string }) => void
  ) => () => void;
}

interface AuthModule {
  getAuth: (app: unknown) => unknown;
  signInWithEmailAndPassword: (
    auth: unknown,
    email: string,
    password: string
  ) => Promise<{ user: { uid: string; email: string | null } }>;
  signOut: (auth: unknown) => Promise<void>;
  onAuthStateChanged: (
    auth: unknown,
    callback: (user: { uid: string; email: string | null } | null) => void
  ) => () => void;
}

interface FirebaseServices {
  app: unknown;
  db: unknown;
  auth: unknown;
  firestoreMod: FirestoreModule;
  authMod: AuthModule;
}

let servicesPromise: Promise<FirebaseServices> | null = null;

async function getFirebaseServices(): Promise<FirebaseServices> {
  if (!servicesPromise) {
    servicesPromise = (async () => {
      const [appMod, firestoreMod, authMod] = (await Promise.all([
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-app.js`),
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-firestore.js`),
        import(/* @vite-ignore */ `${FIREBASE_CDN_BASE}/firebase-auth.js`),
      ])) as [FirebaseAppModule, FirestoreModule, AuthModule];

      const existingApps = appMod.getApps();
      const app = existingApps.length > 0 ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
      const db = firestoreMod.getFirestore(app);
      const auth = authMod.getAuth(app);

      return { app, db, auth, firestoreMod, authMod };
    })();
  }
  return servicesPromise;
}

function extractCreatedAtMs(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (typeof value === 'object' && value !== null) {
    const maybeTimestamp = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTimestamp.toMillis === 'function') {
      return maybeTimestamp.toMillis();
    }
    if (typeof maybeTimestamp.seconds === 'number') {
      return maybeTimestamp.seconds * 1000;
    }
  }
  return null;
}

function normalizeVolunteerStatus(value: unknown): VolunteerStatus {
  const str = String(value ?? '').trim();
  if (str === 'Contacté' || str === 'Accepté' || str === 'Refusé' || str === 'Nouveau') {
    return str;
  }
  return 'Nouveau';
}

function resolveDonationType(
  rawType: unknown,
  amount: string,
  message: string
): DonationType {
  const explicit = String(rawType ?? '').trim().toLowerCase();
  if (explicit === 'matériel' || explicit === 'materiel') return 'Matériel';
  if (explicit === 'argent') return 'Argent';

  const combined = `${amount} ${message}`.toLowerCase();
  const hasDigits = /\d/.test(amount);
  const mentionsMaterial =
    /\b(mat[ée]riel|fourniture|cahier|livre|v[êe]tement|don en nature|équipement|equipement|m[ée]dicament|outil)\b/i.test(
      amount
    ) ||
    (!hasDigits &&
      /\b(mat[ée]riel|fourniture|cahier|livre|v[êe]tement|don en nature|équipement|equipement)\b/i.test(
        combined
      ));

  return mentionsMaterial && !hasDigits ? 'Matériel' : 'Argent';
}

function normalizeDonationCurrency(rawCurrency: unknown, amount: string): DonationCurrency | '' {
  const explicit = String(rawCurrency ?? '').trim().toUpperCase();
  if (explicit === 'FCFA' || explicit === 'XOF' || explicit === 'CFA' || explicit.includes('FCFA')) {
    return 'FCFA';
  }
  if (explicit === 'EUR' || explicit === '€' || explicit.includes('EURO')) {
    return 'EUR';
  }
  if (explicit === 'USD' || explicit === '$' || explicit.includes('USD')) {
    return 'USD';
  }
  if (explicit === 'GBP' || explicit === '£' || explicit.includes('LIVRE')) {
    return 'GBP';
  }
  if (explicit === 'CAD' || explicit.includes('CAD')) {
    return 'CAD';
  }

  const upperAmount = amount.toUpperCase();
  if (upperAmount.includes('FCFA') || upperAmount.includes('XOF') || upperAmount.includes('CFA')) {
    return 'FCFA';
  }
  if (upperAmount.includes('€') || upperAmount.includes('EUR')) {
    return 'EUR';
  }
  if (upperAmount.includes('CAD')) {
    return 'CAD';
  }
  if (upperAmount.includes('$') || upperAmount.includes('USD')) {
    return 'USD';
  }
  if (upperAmount.includes('£') || upperAmount.includes('GBP')) {
    return 'GBP';
  }

  return '';
}

export async function submitVolunteer(payload: VolunteerPayload): Promise<string> {
  const { db, firestoreMod } = await getFirebaseServices();
  const docRef = await firestoreMod.addDoc(firestoreMod.collection(db, 'volunteers'), {
    fullName: payload.fullName.trim(),
    email: payload.email.trim(),
    whatsapp: payload.whatsapp.trim(),
    country: payload.country.trim(),
    city: payload.city.trim(),
    domain: payload.domain,
    message: payload.message.trim(),
    status: 'Nouveau',
    read: false,
    createdAt: firestoreMod.serverTimestamp(),
  });
  return docRef.id;
}

export async function submitDonation(payload: DonationPayload): Promise<string> {
  const { db, firestoreMod } = await getFirebaseServices();
  const phone = payload.whatsapp.trim();
  const country = payload.country.trim();
  const docRef = await firestoreMod.addDoc(firestoreMod.collection(db, 'donations'), {
    name: payload.name.trim(),
    email: payload.email.trim(),
    whatsapp: phone,
    phone,
    country,
    amount: payload.amount.trim(),
    currency: payload.currency,
    message: payload.message.trim(),
    read: false,
    createdAt: firestoreMod.serverTimestamp(),
  });
  return docRef.id;
}

export async function submitContact(payload: ContactPayload): Promise<string> {
  const { db, firestoreMod } = await getFirebaseServices();
  const phone = payload.whatsapp.trim();
  const docRef = await firestoreMod.addDoc(firestoreMod.collection(db, 'contacts'), {
    name: payload.name.trim(),
    email: payload.email.trim(),
    country: payload.country.trim(),
    whatsapp: phone,
    phone,
    subject: payload.subject.trim(),
    message: payload.message.trim(),
    read: false,
    createdAt: firestoreMod.serverTimestamp(),
  });
  return docRef.id;
}

export async function signInAdmin(email: string, password: string): Promise<AdminUser> {
  const { auth, authMod } = await getFirebaseServices();
  const credential = await authMod.signInWithEmailAndPassword(auth, email.trim(), password);
  return {
    uid: credential.user.uid,
    email: credential.user.email,
  };
}

export async function signOutAdmin(): Promise<void> {
  const { auth, authMod } = await getFirebaseServices();
  await authMod.signOut(auth);
}

export function subscribeAuthState(
  onChange: (user: AdminUser | null) => void,
  onError?: (err: unknown) => void
): () => void {
  let cancelled = false;
  let unsubscribe = () => {};

  getFirebaseServices()
    .then(({ auth, authMod }) => {
      if (cancelled) return;
      unsubscribe = authMod.onAuthStateChanged(auth, (user) => {
        if (cancelled) return;
        onChange(user ? { uid: user.uid, email: user.email } : null);
      });
    })
    .catch((err) => {
      if (!cancelled && onError) {
        onError(err);
      }
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

function mapVolunteerDoc(doc: { id: string; data: () => Record<string, unknown> }): VolunteerRecord {
  const d = doc.data();
  return {
    id: doc.id,
    fullName: String(d.fullName ?? d.nom ?? ''),
    email: String(d.email ?? ''),
    whatsapp: String(d.whatsapp ?? d.telephone ?? ''),
    country: String(d.country ?? d.pays ?? ''),
    city: String(d.city ?? d.ville ?? ''),
    domain: (String(d.domain ?? d.domaine ?? 'Santé') as VolunteerDomain),
    message: String(d.message ?? ''),
    status: normalizeVolunteerStatus(d.status ?? d.statut),
    read: Boolean(d.read ?? d.isRead ?? d.lu ?? false),
    createdAtMs: extractCreatedAtMs(d.createdAt),
  };
}

function mapDonationDoc(doc: { id: string; data: () => Record<string, unknown> }): DonationRecord {
  const d = doc.data();
  const amount = String(d.amount ?? d.montant ?? '');
  const message = String(d.message ?? '');
  return {
    id: doc.id,
    name: String(d.name ?? d.nom ?? ''),
    email: String(d.email ?? ''),
    whatsapp: String(d.whatsapp ?? d.phone ?? d.telephone ?? d.tel ?? d.numero ?? ''),
    country: String(d.country ?? d.pays ?? ''),
    amount,
    currency: normalizeDonationCurrency(d.currency ?? d.monnaie ?? d.devise, amount),
    message,
    donationType: resolveDonationType(d.donationType ?? d.type ?? d.typeDon, amount, message),
    read: Boolean(d.read ?? d.isRead ?? d.lu ?? false),
    createdAtMs: extractCreatedAtMs(d.createdAt),
  };
}

function mapContactDoc(doc: { id: string; data: () => Record<string, unknown> }): ContactRecord {
  const d = doc.data();
  return {
    id: doc.id,
    name: String(d.name ?? d.nom ?? ''),
    email: String(d.email ?? ''),
    country: String(d.country ?? d.pays ?? ''),
    whatsapp: String(d.whatsapp ?? d.phone ?? d.telephone ?? d.tel ?? d.numero ?? ''),
    subject: String(d.subject ?? d.sujet ?? ''),
    message: String(d.message ?? ''),
    read: Boolean(d.read ?? d.isRead ?? d.lu ?? false),
    createdAtMs: extractCreatedAtMs(d.createdAt),
  };
}

export async function fetchVolunteersOnce(): Promise<VolunteerRecord[]> {
  const { db, firestoreMod } = await getFirebaseServices();
  const snapshot = await firestoreMod.getDocs(firestoreMod.collection(db, 'volunteers'));
  const rows = snapshot.docs.map(mapVolunteerDoc);
  rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  return rows;
}

export async function fetchDonationsOnce(): Promise<DonationRecord[]> {
  const { db, firestoreMod } = await getFirebaseServices();
  const snapshot = await firestoreMod.getDocs(firestoreMod.collection(db, 'donations'));
  const rows = snapshot.docs.map(mapDonationDoc);
  rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  return rows;
}

export async function fetchContactsOnce(): Promise<ContactRecord[]> {
  const { db, firestoreMod } = await getFirebaseServices();
  const snapshot = await firestoreMod.getDocs(firestoreMod.collection(db, 'contacts'));
  const rows = snapshot.docs.map(mapContactDoc);
  rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  return rows;
}

export function subscribeVolunteers(
  onData: (rows: VolunteerRecord[]) => void,
  onError: (message: string) => void
): () => void {
  let cancelled = false;
  let unsubscribe = () => {};

  getFirebaseServices()
    .then(({ db, firestoreMod }) => {
      if (cancelled) return;
      unsubscribe = firestoreMod.onSnapshot(
        firestoreMod.collection(db, 'volunteers'),
        (snapshot) => {
          if (cancelled) return;
          const rows = snapshot.docs.map(mapVolunteerDoc);
          rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          onData(rows);
        },
        (err) => {
          if (cancelled) return;
          onError(formatFirestoreError(err));
        }
      );
    })
    .catch((err) => {
      if (!cancelled) onError(formatFirestoreError(err));
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export function subscribeDonations(
  onData: (rows: DonationRecord[]) => void,
  onError: (message: string) => void
): () => void {
  let cancelled = false;
  let unsubscribe = () => {};

  getFirebaseServices()
    .then(({ db, firestoreMod }) => {
      if (cancelled) return;
      unsubscribe = firestoreMod.onSnapshot(
        firestoreMod.collection(db, 'donations'),
        (snapshot) => {
          if (cancelled) return;
          const rows = snapshot.docs.map(mapDonationDoc);
          rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          onData(rows);
        },
        (err) => {
          if (cancelled) return;
          onError(formatFirestoreError(err));
        }
      );
    })
    .catch((err) => {
      if (!cancelled) onError(formatFirestoreError(err));
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export function subscribeContacts(
  onData: (rows: ContactRecord[]) => void,
  onError: (message: string) => void
): () => void {
  let cancelled = false;
  let unsubscribe = () => {};

  getFirebaseServices()
    .then(({ db, firestoreMod }) => {
      if (cancelled) return;
      unsubscribe = firestoreMod.onSnapshot(
        firestoreMod.collection(db, 'contacts'),
        (snapshot) => {
          if (cancelled) return;
          const rows = snapshot.docs.map(mapContactDoc);
          rows.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
          onData(rows);
        },
        (err) => {
          if (cancelled) return;
          onError(formatFirestoreError(err));
        }
      );
    })
    .catch((err) => {
      if (!cancelled) onError(formatFirestoreError(err));
    });

  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export async function updateVolunteerStatus(id: string, status: VolunteerStatus): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.updateDoc(firestoreMod.doc(db, 'volunteers', id), { status });
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function deleteVolunteer(id: string): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.deleteDoc(firestoreMod.doc(db, 'volunteers', id));
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function updateVolunteerRead(id: string, read: boolean): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.updateDoc(firestoreMod.doc(db, 'volunteers', id), { read });
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function updateDonationRead(id: string, read: boolean): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.updateDoc(firestoreMod.doc(db, 'donations', id), { read });
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function deleteDonation(id: string): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.deleteDoc(firestoreMod.doc(db, 'donations', id));
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function updateContactRead(id: string, read: boolean): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.updateDoc(firestoreMod.doc(db, 'contacts', id), { read });
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

export async function deleteContact(id: string): Promise<void> {
  const { db, firestoreMod } = await getFirebaseServices();
  try {
    await firestoreMod.deleteDoc(firestoreMod.doc(db, 'contacts', id));
  } catch (err) {
    throw new Error(formatFirestoreError(err));
  }
}

function formatFirestoreError(err: unknown): string {
  const errorObj = err as { code?: string; message?: string };
  if (errorObj?.code === 'permission-denied') {
    return 'Accès refusé par les règles de sécurité Firestore. Vérifiez que votre compte administrateur est autorisé à lire cette collection.';
  }
  return errorObj?.message || 'Erreur de connexion temps réel avec Firestore.';
}

export function formatAuthError(err: unknown): string {
  const errorObj = err as { code?: string; message?: string };
  switch (errorObj?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email ou mot de passe incorrect. Veuillez vérifier vos identifiants.';
    case 'auth/invalid-email':
      return "Le format de l'adresse email est invalide.";
    case 'auth/too-many-requests':
      return 'Trop de tentatives échouées. Veuillez patienter quelques instants avant de réessayer.';
    case 'auth/network-request-failed':
      return 'Erreur réseau. Vérifiez votre connexion Internet.';
    default:
      return 'Connexion impossible. Vérifiez vos identifiants administrateur.';
  }
}
