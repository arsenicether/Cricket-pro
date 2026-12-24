import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAGkVADd0UK_vLN6PLeicV5AIlSjJ_8tNs",
  authDomain: "cricket-tournament-c2573.firebaseapp.com",
  projectId: "cricket-tournament-c2573",
  storageBucket: "cricket-tournament-c2573.firebasestorage.app",
  messagingSenderId: "185585105481",
  appId: "1:185585105481:web:193ebc0bebeb54d3785d98"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
