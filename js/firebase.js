import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, onSnapshot, setDoc, deleteDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js';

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
export const storage = getStorage(app);

export async function signInOwner(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  if (credential.user.uid !== ADMIN_UID) {
    await signOut(auth);
    throw new Error('Этот аккаунт не имеет доступа к редактору.');
  }
  return credential.user;
}

export async function signOutOwner() { return signOut(auth); }

export function observePages(onData, onError) {
  return onSnapshot(collection(db, 'pages'), (snapshot) => {
    const pages = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
    pages.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    onData(pages);
  }, onError);
}

export async function savePage(page) {
  const payload = { ...page, slug: page.slug || page.id, updatedAt: serverTimestamp() };
  return setDoc(doc(db, 'pages', page.id), payload, { merge: true });
}

export async function removePage(pageId) { return deleteDoc(doc(db, 'pages', pageId)); }
export async function saveAllPages(pages) { for (const page of pages) await savePage(page); }

function cleanFileName(name) {
  return String(name || 'file').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').slice(-90) || 'file';
}

export async function uploadAsset(file, pageId = 'shared') {
  if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) throw new Error('Сначала войдите в редактор владельцем сайта.');
  if (!(file instanceof File)) throw new Error('Файл не выбран.');
  const maxBytes = file.type.startsWith('video/') ? 100 * 1024 * 1024 : 40 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error(`Файл слишком большой. Лимит: ${Math.round(maxBytes / 1024 / 1024)} МБ.`);
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const path = `uploads/${ADMIN_UID}/${pageId}/${id}-${cleanFileName(file.name)}`;
  const target = ref(storage, path);
  await uploadBytes(target, file, { contentType: file.type || 'application/octet-stream', customMetadata: { originalName: file.name, uploadedBy: ADMIN_UID } });
  return { url: await getDownloadURL(target), path, name: file.name, size: file.size, type: file.type };
}

export async function removeAsset(path) {
  if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) throw new Error('Нет доступа.');
  if (!path || !String(path).startsWith(`uploads/${ADMIN_UID}/`)) throw new Error('Недопустимый путь к файлу.');
  return deleteObject(ref(storage, path));
}
