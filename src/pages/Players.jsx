import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";

const ROLE_COLORS = {
  captain: { bg: "#fff7ed", color: "#f97316" },
  batter: { bg: "#eff6ff", color: "#3b82f6" },
  bowler: { bg: "#f0fdf4", color: "#16a34a" },
  allrounder: { bg: "#faf5ff", color: "#8b5cf6" },
  wk: { bg: "#fefce8", color: "#ca8a04" },
};

export default function Players() {
  const [players, setPlayers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchPlayers(); }, []);

  const fetchPlayers = async () => {
    const snap = await getDocs(collection(db, "players")).catch(() => ({ docs: [] }));
    setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  const filtered = players.filter(p => p.name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.topBar}>
          <h2 style={styles.title}>All players</h2>
          <p style={styles.subtitle}>{players.length} registered player{players.length === 1 ? "" : "s"}</p>
        </div>

        <input
          style={styles.search}
          type="text"
          placeholder="Search by name..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        {loading ? (
          <p style={{color:"#94a3b8", textAlign:"center", padding:"40px"}}>Loading players...</p>
        ) : !filtered.length ? (
          <p style={{color:"#94a3b8", textAlign:"center", padding:"40px"}}>No players found.</p>
        ) : (
          <div style={styles.grid}>
            {filtered.map(p => {
              const initials = p.name?.split(" ").map(n => n[0]).join("").toUpperCase();
              return (
                <div key={p.id} style={styles.card}>
                  {p.photoURL ? (
                    <img src={p.photoURL} alt={p.name} style={styles.photo} />
                  ) : (
                    <div style={styles.avatar}>{initials}</div>
                  )}
                  <p style={styles.name}>{p.name}</p>
                  <div style={styles.roleRow}>
                    {p.roles?.length ? (
                      p.roles.map(role => (
                        <span key={role} style={{...styles.roleBadge, background: ROLE_COLORS[role]?.bg || "#f1f5f9", color: ROLE_COLORS[role]?.color || "#64748b"}}>
                          {role}
                        </span>
                      ))
                    ) : (
                      <span style={styles.noRole}>No role set yet</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"1100px", margin:"0 auto" },
  topBar: { marginBottom:"20px" },
  title: { color:"#0f172a", fontSize:"26px", fontWeight:"700", margin:"0 0 4px" },
  subtitle: { color:"#64748b", fontSize:"14px", margin:"0" },
  search: { width:"100%", maxWidth:"320px", padding:"10px 14px", borderRadius:"8px", border:"1.5px solid #e2e8f0", fontSize:"14px", boxSizing:"border-box", outline:"none", marginBottom:"20px", display:"block" },
  grid: { display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(180px, 1fr))", gap:"16px" },
  card: { background:"white", borderRadius:"14px", padding:"20px 16px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", textAlign:"center" },
  photo: { width:"64px", height:"64px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e2e8f0", margin:"0 auto 12px", display:"block" },
  avatar: { width:"64px", height:"64px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"22px", fontWeight:"700", margin:"0 auto 12px" },
  name: { fontWeight:"700", color:"#0f172a", fontSize:"15px", margin:"0 0 8px" },
  roleRow: { display:"flex", flexWrap:"wrap", justifyContent:"center", gap:"4px" },
  roleBadge: { padding:"3px 10px", borderRadius:"10px", fontSize:"11px", fontWeight:"600" },
  noRole: { color:"#cbd5e1", fontSize:"11px", fontStyle:"italic" },
};