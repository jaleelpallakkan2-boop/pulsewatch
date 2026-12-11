import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  FIELD_LIMITS,
  type EmergencyContact,
  type EmergencyIncident,
  type IncidentStatus,
  type PulseStatus,
  type UserMedicalProfile,
} from '../types/emergency';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeToAuth(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function isValidDocId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export async function ensureAndLoadProfile(user: User): Promise<UserMedicalProfile> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data() as UserMedicalProfile;
    }
    const initialProfile: UserMedicalProfile = {
      uid: user.uid,
      displayName: clampString(user.displayName || 'Watch Wearer', FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Watch Wearer',
      email: clampString(user.email || 'wearer@pulsewatch.app', FIELD_LIMITS.EMAIL_MAX),
      bloodType: 'O+',
      allergies: 'None reported',
      conditions: 'No known cardiac history',
      medications: 'None',
      cprThresholdBpm: 40,
      fallSensitivity: 'high',
      autoCallDelaySec: 10,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(docRef, initialProfile);
    return initialProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: Omit<UserMedicalProfile, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  if (!isValidDocId(uid)) throw new Error('Invalid user ID');
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(docRef);
    const sanitized = {
      displayName: clampString(profile.displayName || 'Watch Wearer', FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Watch Wearer',
      email: clampString(profile.email || 'wearer@pulsewatch.app', FIELD_LIMITS.EMAIL_MAX),
      bloodType: profile.bloodType,
      allergies: clampString(profile.allergies, FIELD_LIMITS.MEDICAL_TEXT_MAX),
      conditions: clampString(profile.conditions, FIELD_LIMITS.MEDICAL_TEXT_MAX),
      medications: clampString(profile.medications, FIELD_LIMITS.MEDICAL_TEXT_MAX),
      cprThresholdBpm: clampInt(profile.cprThresholdBpm, FIELD_LIMITS.CPR_THRESHOLD_MIN, FIELD_LIMITS.CPR_THRESHOLD_MAX),
      fallSensitivity: profile.fallSensitivity,
      autoCallDelaySec: clampInt(profile.autoCallDelaySec, FIELD_LIMITS.AUTO_DELAY_MIN, FIELD_LIMITS.AUTO_DELAY_MAX),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(docRef, sanitized);
    } else {
      await setDoc(docRef, {
        uid,
        ...sanitized,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadEmergencyContacts(uid: string): Promise<EmergencyContact[]> {
  const path = `users/${uid}/contacts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'contacts'),
      where('ownerId', '==', uid),
      orderBy('priority', 'asc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EmergencyContact, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertEmergencyContact(
  uid: string,
  contact: Omit<EmergencyContact, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(contact.id)) {
    throw new Error('Invalid contact identifier');
  }
  const path = `users/${uid}/contacts/${contact.id}`;
  const docRef = doc(db, 'users', uid, 'contacts', contact.id);
  try {
    const snap = await getDoc(docRef);
    const payload = {
      name: clampString(contact.name, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Contact',
      relationship: clampString(contact.relationship, FIELD_LIMITS.RELATIONSHIP_MAX) || 'Family',
      phone: clampString(contact.phone, FIELD_LIMITS.PHONE_MAX) || '00000',
      email: clampString(contact.email, FIELD_LIMITS.EMAIL_MAX),
      notifySms: Boolean(contact.notifySms),
      notifyPush: Boolean(contact.notifyPush),
      priority: clampInt(contact.priority, 1, 10),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeEmergencyContact(uid: string, contactId: string): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(contactId)) return;
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function timestampToMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts) {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

export async function createIncidentRecord(
  uid: string,
  incident: Omit<EmergencyIncident, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  if (!isValidDocId(uid) || !isValidDocId(incident.id)) return;
  const path = `incidents/${incident.id}`;
  try {
    const cleanEmails = incident.notifiedEmails
      .map((e) => clampString(e, FIELD_LIMITS.EMAIL_MAX))
      .filter((e) => e.length > 0)
      .slice(0, FIELD_LIMITS.NOTIFIED_EMAILS_MAX);

    await setDoc(doc(db, 'incidents', incident.id), {
      ownerId: uid,
      wearerName: clampString(incident.wearerName, FIELD_LIMITS.DISPLAY_NAME_MAX) || 'Wearer',
      status: incident.status,
      triggerType: incident.triggerType,
      pulseBpm: clampInt(incident.pulseBpm, 0, 240),
      pulseStatus: incident.pulseStatus,
      latitude: Math.max(-90, Math.min(90, Number(incident.latitude) || 0)),
      longitude: Math.max(-180, Math.min(180, Number(incident.longitude) || 0)),
      locationLabel: clampString(incident.locationLabel, FIELD_LIMITS.LOCATION_MAX),
      cprStarted: Boolean(incident.cprStarted),
      compressionsCount: clampInt(incident.compressionsCount, 0, 10000),
      medicalSummary: clampString(incident.medicalSummary, FIELD_LIMITS.MEDICAL_SUMMARY_MAX),
      notifiedEmails: cleanEmails,
      acknowledgedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIncidentState(
  incidentId: string,
  patch: {
    status?: IncidentStatus;
    pulseBpm?: number;
    pulseStatus?: PulseStatus;
    cprStarted?: boolean;
    compressionsCount?: number;
    locationLabel?: string;
    latitude?: number;
    longitude?: number;
  }
): Promise<void> {
  if (!isValidDocId(incidentId)) return;
  const path = `incidents/${incidentId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.pulseBpm !== undefined) updatePayload.pulseBpm = clampInt(patch.pulseBpm, 0, 240);
    if (patch.pulseStatus !== undefined) updatePayload.pulseStatus = patch.pulseStatus;
    if (patch.cprStarted !== undefined) updatePayload.cprStarted = Boolean(patch.cprStarted);
    if (patch.compressionsCount !== undefined) {
      updatePayload.compressionsCount = clampInt(patch.compressionsCount, 0, 10000);
    }
    if (patch.locationLabel !== undefined) {
      updatePayload.locationLabel = clampString(patch.locationLabel, FIELD_LIMITS.LOCATION_MAX);
    }
    if (patch.latitude !== undefined) {
      updatePayload.latitude = Math.max(-90, Math.min(90, Number(patch.latitude) || 0));
    }
    if (patch.longitude !== undefined) {
      updatePayload.longitude = Math.max(-180, Math.min(180, Number(patch.longitude) || 0));
    }
    await updateDoc(doc(db, 'incidents', incidentId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acknowledgeIncidentAsContact(
  incidentId: string,
  responderEmail: string
): Promise<void> {
  if (!isValidDocId(incidentId)) return;
  const path = `incidents/${incidentId}`;
  try {
    await updateDoc(doc(db, 'incidents', incidentId), {
      acknowledgedBy: clampString(responderEmail, FIELD_LIMITS.EMAIL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeOwnerIncidents(
  uid: string,
  onData: (incidents: EmergencyIncident[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'incidents';
  const q = query(
    collection(db, 'incidents'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmergencyIncident[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          ownerId: raw.ownerId,
          wearerName: raw.wearerName,
          status: raw.status,
          triggerType: raw.triggerType,
          pulseBpm: raw.pulseBpm,
          pulseStatus: raw.pulseStatus,
          latitude: raw.latitude,
          longitude: raw.longitude,
          locationLabel: raw.locationLabel,
          cprStarted: raw.cprStarted,
          compressionsCount: raw.compressionsCount,
          medicalSummary: raw.medicalSummary,
          notifiedEmails: raw.notifiedEmails || [],
          acknowledgedBy: raw.acknowledgedBy || '',
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeResponderAlerts(
  email: string,
  onData: (incidents: EmergencyIncident[]) => void,
  onError?: (err: Error) => void
) {
  const path = 'incidents';
  const q = query(
    collection(db, 'incidents'),
    where('notifiedEmails', 'array-contains', email),
    orderBy('createdAt', 'desc'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: EmergencyIncident[] = snapshot.docs.map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          ownerId: raw.ownerId,
          wearerName: raw.wearerName,
          status: raw.status,
          triggerType: raw.triggerType,
          pulseBpm: raw.pulseBpm,
          pulseStatus: raw.pulseStatus,
          latitude: raw.latitude,
          longitude: raw.longitude,
          locationLabel: raw.locationLabel,
          cprStarted: raw.cprStarted,
          compressionsCount: raw.compressionsCount,
          medicalSummary: raw.medicalSummary,
          notifiedEmails: raw.notifiedEmails || [],
          acknowledgedBy: raw.acknowledgedBy || '',
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}
