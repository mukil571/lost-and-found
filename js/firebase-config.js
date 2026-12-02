// Firebase setup shared by every page.
//
// To use your real Firebase project, open the Firebase console:
//   Project settings → Your apps → Web app → "SDK setup and configuration" → Config
// and paste the values below.
//
// While apiKey is still "YOUR_API_KEY", the site talks to the local Firebase
// Emulators instead (run `npx firebase-tools emulators:start`), so you can try
// everything without a real project.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage, connectStorageEmulator } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "demo-lost-and-found.firebaseapp.com",
  projectId: "demo-lost-and-found",
  storageBucket: "demo-lost-and-found.appspot.com",
  messagingSenderId: "000000000000",
  appId: "YOUR_APP_ID",
};

export const USING_EMULATORS = firebaseConfig.apiKey === "YOUR_API_KEY";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

if (USING_EMULATORS) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
