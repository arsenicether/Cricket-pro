import { useAuthState } from "react-firebase-hooks/auth";
import { auth, db } from "../firebase";
import { useEffect, useState } from "react";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { Link } from "react-router-dom";

export default function Dashboard() {
  const [user] = useAuthState(auth);
  const [profile, setProfile] = useState(null);
  const [joinedTournaments, setJoinedTournaments] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      if (user) {
        const docSnap = await getDoc(doc(db, "players", user.uid));
        const privateSnap = await getDoc(doc(db, "playerPrivate", user.uid));
        if (docSnap.exists()) setProfile({ ...docSnap.data(), ...privateSnap.data() });

        const snap = await getDocs(collection(db, "tournaments"));
        const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        const joined = all.filter(t => t.registeredPlayers?.includes(user.uid));
        setJoinedTournaments(joined);
      }
    };
    fetchData();
  }, [user]);

  const initials = profile?.name?.split(" ").map(n => n[0]).join("").toUpperCase() || "?";

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        {/* Profile Header */}
        <div style={styles.profileCard}>
          <div style={styles.profileLeft}>
            <div style={styles.avatar}>{initials}</div>
            <div>
              <h2 style={styles.name}>{profile?.name || "Loading..."}</h2>
              <p style={styles.email}>{profile?.email}</p>
              <p style={styles.phone}>📞 {profile?.phone}</p>
            </div>
          </div>
          <div style={styles.memberSince}>
            <p style={styles.memberLabel}>Member since</p>
            <p style={styles.memberDate}>{profile ? new Date(profile.createdAt).toDateString() : ""}</p>
          </div>
        </div>

        {/* Stats Row */}
        <div style={styles.statsRow}>
          {[
            { label:"Tournaments joined", value: joinedTournaments.length, color:"#f97316" },
            { label:"Total paid", value:`Rs.${joinedTournaments.reduce((a,t) => a + Number(t.fee||0), 0)}`, color:"#16a34a" },
            { label:"Active tournaments", value: joinedTournaments.filter(t=>t.status==="open").length, color:"#3b82f6" },
          ].map((s,i) => (
            <div key={i} style={styles.statCard}>
              <p style={{...styles.statNum, color:s.color}}>{s.value}</p>
              <p style={styles.statLabel}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* Joined Tournaments */}
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <h3 style={styles.sectionTitle}>Your tournaments</h3>
            <Link to="/tournaments" style={styles.browseBtn}>Browse more</Link>
          </div>
          {joinedTournaments.length === 0 ? (
            <div style={styles.empty}>
              <p style={styles.emptyIcon}>🏏</p>
              <p style={styles.emptyTitle}>No tournaments yet</p>
              <p style={styles.emptySub}>Join your first tournament and start competing!</p>
              <Link to="/tournaments" style={styles.joinBtn}>Browse tournaments</Link>
            </div>
          ) : (
            <div style={styles.tGrid}>
              {joinedTournaments.map(t => (
                <div key={t.id} style={styles.tCard}>
                  <div style={styles.tHeader}>
                    <h4 style={styles.tName}>{t.name}</h4>
                    <span style={{...styles.tBadge, background: t.status==="open" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)", color: t.status==="open" ? "#16a34a" : "#dc2626"}}>
                      {t.status}
                    </span>
                  </div>
                  <p style={styles.tInfo}>📅 {t.date}</p>
                  <p style={styles.tInfo}>📍 {t.venue}</p>
                  <p style={styles.tFee}>Entry fee: Rs.{t.fee}</p>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"900px", margin:"0 auto" },
  profileCard: { background:"white", borderRadius:"16px", padding:"28px", marginBottom:"20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:"16px" },
  profileLeft: { display:"flex", alignItems:"center", gap:"16px" },
  avatar: { width:"64px", height:"64px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"22px", fontWeight:"700", flexShrink:"0" },
  name: { color:"#0f172a", fontSize:"20px", fontWeight:"700", margin:"0 0 4px" },
  email: { color:"#64748b", fontSize:"14px", margin:"0 0 2px" },
  phone: { color:"#64748b", fontSize:"14px", margin:"0" },
  memberSince: { textAlign:"right" },
  memberLabel: { color:"#94a3b8", fontSize:"12px", margin:"0 0 4px" },
  memberDate: { color:"#0f172a", fontSize:"14px", fontWeight:"600", margin:"0" },
  statsRow: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:"16px", marginBottom:"20px" },
  statCard: { background:"white", borderRadius:"12px", padding:"20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", textAlign:"center" },
  statNum: { fontSize:"28px", fontWeight:"700", margin:"0 0 6px" },
  statLabel: { color:"#64748b", fontSize:"13px", margin:"0" },
  section: { background:"white", borderRadius:"16px", padding:"24px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  sectionHeader: { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"20px" },
  sectionTitle: { color:"#0f172a", fontSize:"17px", fontWeight:"700", margin:"0" },
  browseBtn: { background:"#f97316", color:"white", textDecoration:"none", padding:"8px 16px", borderRadius:"8px", fontSize:"13px", fontWeight:"600" },
  empty: { textAlign:"center", padding:"40px 20px" },
  emptyIcon: { fontSize:"48px", marginBottom:"12px" },
  emptyTitle: { color:"#0f172a", fontSize:"18px", fontWeight:"700", margin:"0 0 8px" },
  emptySub: { color:"#64748b", fontSize:"14px", margin:"0 0 24px" },
  joinBtn: { background:"#f97316", color:"white", textDecoration:"none", padding:"12px 28px", borderRadius:"8px", fontSize:"14px", fontWeight:"600", display:"inline-block" },
  tGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))", gap:"16px" },
  tCard: { border:"1.5px solid #e2e8f0", borderRadius:"12px", padding:"16px" },
  tHeader: { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"10px" },
  tName: { color:"#0f172a", fontSize:"14px", fontWeight:"700", margin:"0" },
  tBadge: { fontSize:"11px", padding:"3px 10px", borderRadius:"10px", fontWeight:"600" },
  tInfo: { color:"#64748b", fontSize:"13px", margin:"0 0 4px" },
  tFee: { color:"#f97316", fontSize:"13px", fontWeight:"700", margin:"8px 0 0" },
};