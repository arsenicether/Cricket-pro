import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

export default function useIsAdmin(user) {
  const [result, setResult] = useState({ uid: null, isAdmin: false });

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "admins", user.uid))
      .then((snap) => {
        setResult({ uid: user.uid, isAdmin: snap.exists() && snap.data().active === true });
      })
      .catch((error) => {
        console.error("Admin check failed:", error);
        setResult({ uid: user.uid, isAdmin: false });
      });
  }, [user]);

  const checked = user && result.uid === user.uid;

  return {
    isAdmin: Boolean(checked && result.isAdmin),
    checkingAdmin: Boolean(user && !checked),
  };
}