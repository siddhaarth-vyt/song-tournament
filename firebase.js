import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBwgxQJyc7bvsBsp2PewfNuvV-lthtZOqE",
  authDomain: "knockouttournament-songs.firebaseapp.com",
  projectId: "knockouttournament-songs",
  storageBucket: "knockouttournament-songs.firebasestorage.app",
  messagingSenderId: "841925171129",
  appId: "1:841925171129:web:3a620cd5d710a56d2b0868",
  measurementId: "G-CJ377WR200"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export { signInAnonymously };
