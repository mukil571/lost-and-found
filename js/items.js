// Items: create, read, update, delete, photo upload, reports.
import { db, storage } from "./firebase-config.js";
import {
  collection, addDoc, doc, getDoc, getDocs, updateDoc, deleteDoc,
  query, where, orderBy, limit, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { newestFirst } from "./ui.js";

const itemsCol = collection(db, "items");
const withId = (snap) => ({ id: snap.id, ...snap.data() });

/** Shrinks a photo to at most `maxWidth` px wide and re-encodes it as JPEG. */
export async function compressImage(file, maxWidth = 1200, quality = 0.8) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't process that image."))), "image/jpeg", quality));
}

async function uploadPhoto(uid, file) {
  const blob = await compressImage(file);
  const photoPath = `items/${uid}/${Date.now()}.jpg`;
  const photoRef = ref(storage, photoPath);
  await uploadBytes(photoRef, blob, { contentType: "image/jpeg" });
  return { photoURL: await getDownloadURL(photoRef), photoPath };
}

export async function createItem(fields, file, uid) {
  const photo = file ? await uploadPhoto(uid, file) : { photoURL: "", photoPath: "" };
  const docRef = await addDoc(itemsCol, {
    ...fields,
    ...photo,
    ownerId: uid,
    status: "open",
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateItem(item, fields, file, uid) {
  const patch = { ...fields, updatedAt: serverTimestamp() };
  if (file) {
    Object.assign(patch, await uploadPhoto(uid, file));
  }
  await updateDoc(doc(db, "items", item.id), patch);
  if (file && item.photoPath) deleteObject(ref(storage, item.photoPath)).catch(() => {});
}

export async function setItemStatus(id, status) {
  const patch = { status, updatedAt: serverTimestamp() };
  if (status === "returned") patch.returnedAt = serverTimestamp();
  await updateDoc(doc(db, "items", id), patch);
}

export async function getItem(id) {
  const snap = await getDoc(doc(db, "items", id));
  return snap.exists() ? withId(snap) : null;
}

export async function deleteItem(item) {
  await deleteDoc(doc(db, "items", item.id));
  if (item.photoPath) await deleteObject(ref(storage, item.photoPath)).catch(() => {});
}

/** Open items of one type, newest first. Filtering and search happen in search.js. */
export async function listOpenItems(type) {
  const q = query(itemsCol, where("status", "==", "open"), where("type", "==", type),
    orderBy("createdAt", "desc"), limit(300));
  return (await getDocs(q)).docs.map(withId);
}

export async function listMyItems(uid) {
  const snap = await getDocs(query(itemsCol, where("ownerId", "==", uid)));
  return snap.docs.map(withId).sort(newestFirst);
}

export function reportItem(item, uid, reason) {
  return addDoc(collection(db, "reports"), {
    itemId: item.id,
    itemTitle: item.title,
    reporterId: uid,
    reason,
    createdAt: serverTimestamp(),
  });
}
