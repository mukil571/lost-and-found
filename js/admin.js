// Admin-only data access. Firestore rules enforce that only admins can do these.
import { db } from "./firebase-config.js";
import {
  collection, doc, getDocs, updateDoc, deleteDoc, query, where, orderBy, limit,
  getCountFromServer, Timestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const withId = (snap) => ({ id: snap.id, ...snap.data() });
const count = async (q) => (await getCountFromServer(q)).data().count;

export async function getStats() {
  const items = collection(db, "items");
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [lost, found, returned, reports] = await Promise.all([
    count(query(items, where("status", "==", "open"), where("type", "==", "lost"))),
    count(query(items, where("status", "==", "open"), where("type", "==", "found"))),
    count(query(items, where("status", "==", "returned"), where("returnedAt", ">=", Timestamp.fromDate(monthStart)))),
    count(collection(db, "reports")),
  ]);
  return { lost, found, returned, reports };
}

export async function listAllItems() {
  const snap = await getDocs(query(collection(db, "items"), orderBy("createdAt", "desc"), limit(500)));
  return snap.docs.map(withId);
}

export async function listReports() {
  const snap = await getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc")));
  return snap.docs.map(withId);
}

export const dismissReport = (id) => deleteDoc(doc(db, "reports", id));

export async function listUsers() {
  const snap = await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc")));
  return snap.docs.map(withId);
}

export const setUserRole = (uid, role) => updateDoc(doc(db, "users", uid), { role });
