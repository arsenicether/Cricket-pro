import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../firebase";
import { Navigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import AccessDenied from "../pages/AccessDenied";
import useIsAdmin from "../hooks/useIsAdmin";

export default function ProtectedRoute({ children, adminOnly = false, scorerOnly = false }) {
  const [user, loading] = useAuthState(auth);
  const { isAdmin, checkingAdmin } = useIsAdmin(user);
  const [scorer, setScorer] = useState({ uid: null, isScorer: false });

  useEffect(() => {
    if (!scorerOnly || !user) return;
    getDoc(doc(db, "players", user.uid))
      .then((snap) => {
        setScorer({ uid: user.uid, isScorer: snap.exists() && snap.data().isLiveScorer === true });
      })
      .catch(() => setScorer({ uid: user.uid, isScorer: false }));
  }, [scorerOnly, user]);

  const checkingScorer = scorerOnly && user && scorer.uid !== user.uid;

  if (loading || checkingAdmin || checkingScorer) return <div style={styles.loading}>Loading...</div>;
  if (!user) return <Navigate to="/login" />;
  if (adminOnly && !isAdmin) return <Navigate to="/dashboard" />;
  if (scorerOnly && !isAdmin && !scorer.isScorer) return <AccessDenied />;

  return children;
}

const styles = {
  loading: { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"16px", color:"#64748b" }
};