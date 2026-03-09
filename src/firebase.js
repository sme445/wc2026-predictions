// ─────────────────────────────────────────────────────────────────────────────
// STEP 1: Replace the values below with your Firebase project config.
// Get these from: Firebase Console → Project Settings → Your apps → Web app
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyBpeDkyVEDurJUACG71qKuGTb5We3kiDeQ",
  authDomain: "predictor-327ef.firebaseapp.com",
  databaseURL: "https://predictor-327ef-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "predictor-327ef",
  storageBucket: "predictor-327ef.firebasestorage.app",
  messagingSenderId: "628554434440",
  appId: "1:628554434440:web:85b2a2260317c7b90c5c3d",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
