import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBG32hQUJW9PR-A5Q3NG2aAgHpVF9oYdxg",
  authDomain: "spentwise-29ebb.firebaseapp.com",
  projectId: "spentwise-29ebb",
  storageBucket: "spentwise-29ebb.firebasestorage.app",
  messagingSenderId: "194756008374",
  appId: "1:194756008374:web:dc747457287b0335dc0917"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
