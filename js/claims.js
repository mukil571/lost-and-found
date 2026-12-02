// Claims ("this is mine" / "I found this") and the chat attached to each claim.
import { db } from "./firebase-config.js";
import {
  collection, addDoc, doc, getDoc, getDocs, updateDoc, deleteDoc,
  query, where, orderBy, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { setItemStatus } from "./items.js";
import { newestFirst } from "./ui.js";

const claimsCol = collection(db, "claims");
const withId = (snap) => ({ id: snap.id, ...snap.data() });

export async function findMyClaim(itemId, uid) {
  const snap = await getDocs(query(claimsCol, where("itemId", "==", itemId), where("claimantId", "==", uid)));
  return snap.empty ? null : withId(snap.docs[0]);
}

export async function createClaim(item, { user, profile }, answer) {
  if (await findMyClaim(item.id, user.uid)) throw new Error("You've already sent a claim for this item.");
  return addDoc(claimsCol, {
    itemId: item.id,
    itemTitle: item.title,
    itemType: item.type,
    question: item.type === "found" ? item.verificationQuestion || "" : "",
    answer,
    claimantId: user.uid,
    claimantName: profile?.name || user.email,
    posterId: item.ownerId,
    posterName: item.ownerName,
    status: "pending",
    createdAt: serverTimestamp(),
  });
}

export async function getClaim(id) {
  const snap = await getDoc(doc(db, "claims", id));
  return snap.exists() ? withId(snap) : null;
}

export async function listClaimsReceived(uid) {
  const snap = await getDocs(query(claimsCol, where("posterId", "==", uid)));
  return snap.docs.map(withId).sort(newestFirst);
}

export async function listClaimsSent(uid) {
  const snap = await getDocs(query(claimsCol, where("claimantId", "==", uid)));
  return snap.docs.map(withId).sort(newestFirst);
}

/** Poster accepts or rejects a claim. Accepting hides the item from browse while it's handed over. */
export async function respondToClaim(claim, status) {
  await updateDoc(doc(db, "claims", claim.id), { status, updatedAt: serverTimestamp() });
  if (status === "accepted") await setItemStatus(claim.itemId, "claimed");
}

export const withdrawClaim = (claimId) => deleteDoc(doc(db, "claims", claimId));

export function sendMessage(claimId, { user, profile }, text) {
  return addDoc(collection(db, "claims", claimId, "messages"), {
    senderId: user.uid,
    senderName: profile?.name || user.email,
    text,
    createdAt: serverTimestamp(),
  });
}

/** Live-updates the chat. Returns an unsubscribe function. */
export function watchMessages(claimId, callback, onError) {
  const q = query(collection(db, "claims", claimId, "messages"), orderBy("createdAt"));
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })));
  }, onError);
}
