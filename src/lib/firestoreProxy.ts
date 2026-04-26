import { 
  getDoc as originalGetDoc, 
  setDoc as originalSetDoc, 
  updateDoc as originalUpdateDoc, 
  onSnapshot as originalOnSnapshot, 
  addDoc as originalAddDoc,
  deleteDoc as originalDeleteDoc,
  getDocs as originalGetDocs,
  doc, query, collection, where 
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './firestoreError';

export { doc, query, collection, where };

function getPath(ref: any) {
  if (ref && typeof ref.path === 'string') return ref.path;
  if (ref && typeof ref.id === 'string' && ref.parent && typeof ref.parent.path === 'string') return `${ref.parent.path}/${ref.id}`;
  return 'unknown-path';
}

export async function getDoc(ref: any) {
  try {
    return await originalGetDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, getPath(ref));
    throw error;
  }
}

export async function setDoc(ref: any, data: any, options?: any) {
  try {
    return await originalSetDoc(ref, data, options);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, getPath(ref));
    throw error;
  }
}

export async function updateDoc(ref: any, data: any) {
  try {
    return await originalUpdateDoc(ref, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, getPath(ref));
    throw error;
  }
}

export async function addDoc(ref: any, data: any) {
  try {
    return await originalAddDoc(ref, data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, getPath(ref));
    throw error;
  }
}

export async function deleteDoc(ref: any) {
  try {
    return await originalDeleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, getPath(ref));
    throw error;
  }
}

export async function getDocs(ref: any) {
  try {
    return await originalGetDocs(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, getPath(ref));
    throw error;
  }
}

export function onSnapshot(ref: any, onNext: any, onError?: any) {
  return originalOnSnapshot(ref, onNext, (error: any) => {
    handleFirestoreError(error, OperationType.GET, getPath(ref));
    if (onError) onError(error);
  });
}
