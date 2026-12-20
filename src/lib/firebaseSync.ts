import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { LifeCareStore } from './types';
import type { LifeHubStore } from './lifeTypes';

// Programmatic bounds matching firebase-blueprint.json verbatim
export const BLUEPRINT_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMax: 128,
  emailMax: 254,
  displayNameMax: 120,
  photoUrlMax: 500,
  layerTitleMax: 160,
  layerSvgMax: 150000,
  fileNameMax: 200,
  mimeTypeMax: 128,
  summaryMax: 24000,
} as const;

function sanitizeId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.idMax);
  return clean || 'item';
}

export function stripUndefinedForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefinedForFirestore(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedForFirestore(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const email = (user.email || 'user@example.com').slice(0, BLUEPRINT_LIMITS.emailMax);
  const displayName = (user.displayName || '').slice(0, BLUEPRINT_LIMITS.displayNameMax);
  const photoURL = (user.photoURL || '').slice(0, BLUEPRINT_LIMITS.photoUrlMax);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(ref, {
        uid,
        email,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    return;
  }

  const prev = snap.data();
  if (prev.email !== email || prev.displayName !== displayName || prev.photoURL !== photoURL) {
    try {
      await updateDoc(ref, {
        email,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function loadCloudWorkspaces(uid: string): Promise<{
  lifecare: LifeCareStore | null;
  lifehub: LifeHubStore | null;
}> {
  const safeUid = sanitizeId(uid);
  const lcPath = `users/${safeUid}/workspaces/lifecare`;
  const hubPath = `users/${safeUid}/workspaces/lifehub`;

  let lifecare: LifeCareStore | null = null;
  let lifehub: LifeHubStore | null = null;

  try {
    const lcSnap = await getDoc(doc(db, 'users', safeUid, 'workspaces', 'lifecare'));
    if (lcSnap.exists()) {
      lifecare = (lcSnap.data().payload as LifeCareStore) || null;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, lcPath);
  }

  try {
    const hubSnap = await getDoc(doc(db, 'users', safeUid, 'workspaces', 'lifehub'));
    if (hubSnap.exists()) {
      lifehub = (hubSnap.data().payload as LifeHubStore) || null;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, hubPath);
  }

  return { lifecare, lifehub };
}

export async function saveCloudWorkspace(
  uid: string,
  kind: 'lifecare' | 'lifehub',
  payload: LifeCareStore | LifeHubStore
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/workspaces/${kind}`;
  const ref = doc(db, 'users', safeUid, 'workspaces', kind);
  const cleanPayload = stripUndefinedForFirestore(payload);

  let existing;
  try {
    existing = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!existing.exists()) {
    try {
      await setDoc(ref, {
        ownerId: safeUid,
        kind,
        schemaVersion: 1,
        payload: cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        schemaVersion: 1,
        payload: cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export interface CloudSavedLayer {
  id: string;
  title: string;
  svg: string;
}

export async function listSavedLayers(uid: string): Promise<CloudSavedLayer[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/saved_layers`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'saved_layers'),
      where('ownerId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: String(d.data().id || d.id),
      title: String(d.data().title || 'Untitled layer'),
      svg: String(d.data().svg || ''),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveLayerToCloud(uid: string, layer: CloudSavedLayer): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(layer.id);
  const path = `users/${safeUid}/saved_layers/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'saved_layers', safeId);
  const title = (layer.title || 'Layered Graphic').trim().slice(0, BLUEPRINT_LIMITS.layerTitleMax);
  const svg = layer.svg.slice(0, BLUEPRINT_LIMITS.layerSvgMax);

  let existing;
  try {
    existing = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!existing.exists()) {
    try {
      await setDoc(ref, {
        ownerId: safeUid,
        id: safeId,
        title,
        svg,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        title,
        svg,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function deleteLayerFromCloud(uid: string, layerId: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(layerId);
  const path = `users/${safeUid}/saved_layers/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'saved_layers', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface CloudSavedAnalysis {
  id: string;
  fileName: string;
  mimeType: string;
  mode: 'summary' | 'extract' | 'qa';
  summary: string;
}

export async function listSavedAnalyses(uid: string): Promise<CloudSavedAnalysis[]> {
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/saved_analyses`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'saved_analyses'),
      where('ownerId', '==', safeUid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: String(d.data().id || d.id),
      fileName: String(d.data().fileName || 'Document'),
      mimeType: String(d.data().mimeType || 'application/pdf'),
      mode: (d.data().mode as CloudSavedAnalysis['mode']) || 'summary',
      summary: String(d.data().summary || ''),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAnalysisToCloud(uid: string, item: CloudSavedAnalysis): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(item.id);
  const path = `users/${safeUid}/saved_analyses/${safeId}`;
  const ref = doc(db, 'users', safeUid, 'saved_analyses', safeId);
  const fileName = (item.fileName || 'Document').slice(0, BLUEPRINT_LIMITS.fileNameMax);
  const mimeType = (item.mimeType || 'application/pdf').slice(0, BLUEPRINT_LIMITS.mimeTypeMax);
  const summary = (item.summary || 'No summary').slice(0, BLUEPRINT_LIMITS.summaryMax);

  let existing;
  try {
    existing = await getDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!existing.exists()) {
    try {
      await setDoc(ref, {
        ownerId: safeUid,
        id: safeId,
        fileName,
        mimeType,
        mode: item.mode,
        summary,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(ref, {
        fileName,
        mimeType,
        mode: item.mode,
        summary,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }
}

export async function deleteAnalysisFromCloud(uid: string, id: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const safeId = sanitizeId(id);
  const path = `users/${safeUid}/saved_analyses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'saved_analyses', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
