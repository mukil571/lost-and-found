// Sign up / sign in / sign out and the current user's profile.
import { auth, db } from "./firebase-config.js";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

let sessionPromise = null;

/** Resolves once with { user, profile } for the signed-in user (both null when signed out). */
export function getSession() {
  if (!sessionPromise) {
    sessionPromise = new Promise((resolve) => {
      const unsubscribe = onAuthStateChanged(auth, async (user) => {
        unsubscribe();
        let profile = null;
        if (user) {
          try {
            profile = await loadProfile(user);
          } catch (err) {
            console.error("Could not load profile", err);
          }
        }
        resolve({ user, profile });
      });
    });
  }
  return sessionPromise;
}

async function loadProfile(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return { id: snap.id, ...snap.data() };
  // Profile missing (e.g. sign-up was interrupted) — create a default one.
  const profile = {
    name: user.displayName || user.email.split("@")[0],
    email: user.email,
    role: "student",
    createdAt: serverTimestamp(),
  };
  await setDoc(ref, profile);
  return { id: user.uid, ...profile };
}

export async function signUp(name, email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), {
    name,
    email,
    role: "student",
    createdAt: serverTimestamp(),
  });
  sendEmailVerification(user).catch((err) => console.warn("Verification email failed", err));
  return user;
}

export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logOut = () => signOut(auth);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const resendVerification = () => sendEmailVerification(auth.currentUser);

const AUTH_ERRORS = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "No account found with that email.",
  "auth/invalid-email": "That email address isn't valid.",
  "auth/email-already-in-use": "An account with this email already exists. Try logging in.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
};
export const authErrorMessage = (err) => AUTH_ERRORS[err?.code] || err?.message || "Something went wrong.";
