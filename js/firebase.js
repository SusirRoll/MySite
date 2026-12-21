import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// Firebase Web config is intended to be included in a client-side app.
// Protect the database with firestore.rules; never publish service-account keys.
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB8Ve_UqDr2qQCoHMpN1Sh2MgJaAWyt_Xk',
  authDomain: 'mysait-adff7.firebaseapp.com',
  projectId: 'mysait-adff7',
  storageBucket: 'mysait-adff7.firebasestorage.app',
  messagingSenderId: '851288998772',
  appId: '1:851288998772:web:c6e22eb99f0c391dd82221',
  measurementId: 'G-C5XM34EPHN'
};

export const ADMIN_UID = 'lBtHr5mEwoThC7NpLbPVuwAH9Fg2';

const app = initializeApp(FIREBASE_CONFIG);
export const auth = getAuth(app);
export const db = getFirestore(app);

export async function signInOwner(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  if (credential.user.uid !== ADMIN_UID) {
    await signOut(auth);
    throw new Error('Этот аккаунт не имеет доступа к редактору.');
  }
  return credential.user;
}

export async function signOutOwner() {
  return signOut(auth);
}

export function observePages(onData, onError) {
  return onSnapshot(collection(db, 'pages'), (snapshot) => {
    const pages = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    onData(pages);
  }, onError);
}

export async function savePage(page) {
  const payload = { ...page, updatedAt: serverTimestamp() };
  return setDoc(doc(db, 'pages', page.id), payload, { merge: true });
}

export async function removePage(pageId) {
  return deleteDoc(doc(db, 'pages', pageId));
}

export async function saveAllPages(pages) {
  for (const page of pages) await savePage(page);
}
