import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs, orderBy, query } from "firebase/firestore";

export default function Announcements() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const q = query(collection(db, "announcements"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      setAnnouncements(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) return <div style={styles.loading}>Loading announcements...</div>;

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <h2 style={styles.title}>📢 Announcements</h2>
          <p style={styles.subtitle}>Latest news and updates from the admin</p>
        </div>

        {announcements.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>📭</p>
            <p style={styles.emptyTitle}>No announcements yet</p>
            <p style={styles.emptySub}>Check back soon for updates!</p>
          </div>
        ) : (
          <div style={styles.list}>
            {announcements.map((a, i) => (
              <div key={a.id} style={{...styles.card, ...(i === 0 ? styles.latestCard : {})}}>
                {i === 0 && <div style={styles.latestBadge}>Latest</div>}
                <div style={styles.cardTop}>
                  <h3 style={styles.cardTitle}>{a.title}</h3>
                  <span style={styles.cardDate}>{new Date(a.createdAt).toDateString()}</span>
                </div>
                <p style={styles.cardBody}>{a.message}</p>
                {a.type && (
                  <span style={{...styles.typeBadge, background: a.type === "urgent" ? "#fef2f2" : a.type === "info" ? "#f0f9ff" : "#f0fdf4", color: a.type === "urgent" ? "#dc2626" : a.type === "info" ? "#0369a1" : "#16a34a"}}>
                    {a.type === "urgent" ? "🚨 Urgent" : a.type === "info" ? "ℹ️ Info" : "✅ General"}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"700px", margin:"0 auto" },
  loading: { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b" },
  header: { marginBottom:"32px", textAlign:"center" },
  title: { color:"#0f172a", fontSize:"28px", fontWeight:"700", margin:"0 0 8px" },
  subtitle: { color:"#64748b", fontSize:"15px", margin:"0" },
  empty: { textAlign:"center", background:"white", borderRadius:"16px", padding:"60px 20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  emptyIcon: { fontSize:"48px", marginBottom:"12px" },
  emptyTitle: { color:"#0f172a", fontSize:"18px", fontWeight:"700", margin:"0 0 8px" },
  emptySub: { color:"#64748b", fontSize:"14px", margin:"0" },
  list: { display:"flex", flexDirection:"column", gap:"16px" },
  card: { background:"white", borderRadius:"16px", padding:"24px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", position:"relative" },
  latestCard: { border:"2px solid #f97316" },
  latestBadge: { position:"absolute", top:"-12px", left:"20px", background:"#f97316", color:"white", padding:"3px 12px", borderRadius:"20px", fontSize:"12px", fontWeight:"700" },
  cardTop: { display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"12px", flexWrap:"wrap", gap:"8px" },
  cardTitle: { color:"#0f172a", fontSize:"17px", fontWeight:"700", margin:"0" },
  cardDate: { color:"#94a3b8", fontSize:"13px" },
  cardBody: { color:"#374151", fontSize:"15px", lineHeight:"1.7", margin:"0 0 12px" },
  typeBadge: { padding:"4px 12px", borderRadius:"20px", fontSize:"12px", fontWeight:"600" },
};