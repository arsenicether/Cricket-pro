import { useEffect, useState } from "react";
import { db, auth } from "../firebase";
import { collection, getDocs, doc, updateDoc, arrayUnion } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";

export default function Tournaments() {
  const [tournaments, setTournaments] = useState([]);
  const [user] = useAuthState(auth);
  const [joinedTournament, setJoinedTournament] = useState(null);
  const [filter, setFilter] = useState("all");
  const [joined, setJoined] = useState([]);

  useEffect(() => {
    const fetch = async () => {
      const snap = await getDocs(collection(db, "tournaments"));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setTournaments(list);
      setJoined(list.filter(t => t.registeredPlayers?.includes(user?.uid)).map(t => t.id));
    };
    fetch();
  }, [user]);

  const handleJoin = async (tournament) => {
    try {
      await updateDoc(doc(db, "tournaments", tournament.id), {
        registeredPlayers: arrayUnion(user.uid)
      });
      setJoined(prev => [...prev, tournament.id]);
      setJoinedTournament(tournament);
    } catch (err) {
      alert("Something went wrong. Please try again.");
    }
  };

  const filtered = tournaments.filter(t => filter === "all" || t.status === filter);

  if (joinedTournament) {
    return (
      <div style={styles.page}>
        <div style={styles.payPage}>
          <div style={styles.payCard}>
            <div style={styles.paySuccess}>Payment required</div>
            <h2 style={styles.payTitle}>You have joined!</h2>
            <p style={styles.paySub}>Complete your payment to confirm your spot in <strong>{joinedTournament.name}</strong></p>
            <div style={styles.payDetails}>
              <div style={styles.payRow}><span style={styles.payLabel}>Tournament</span><span style={styles.payValue}>{joinedTournament.name}</span></div>
              <div style={styles.payRow}><span style={styles.payLabel}>Date</span><span style={styles.payValue}>{joinedTournament.date}</span></div>
              <div style={styles.payRow}><span style={styles.payLabel}>Venue</span><span style={styles.payValue}>{joinedTournament.venue}</span></div>
              <div style={styles.payRow}><span style={styles.payLabel}>Entry fee</span><span style={{...styles.payValue, color:"#f97316", fontWeight:"700"}}>Rs.{joinedTournament.fee}</span></div>
            </div>
            <p style={styles.scanText}>Scan QR code to pay</p>
            <div style={styles.qrBox}>
              <img src="/qrcode.jpeg" alt="Payment QR Code" style={styles.qrImg} />
            </div>
            <p style={styles.payNote}>After payment your spot is confirmed. Contact admin if you face any issues.</p>
            <button onClick={() => setJoinedTournament(null)} style={styles.backBtn}>Back to tournaments</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <div>
            <h2 style={styles.title}>Tournaments</h2>
            <p style={styles.subtitle}>Browse and join open cricket tournaments</p>
          </div>
          <div style={styles.filters}>
            {["all","open","closed"].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{...styles.filterBtn, ...(filter===f ? styles.filterActive : {})}}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>🏏</p>
            <p style={styles.emptyTitle}>No tournaments found</p>
            <p style={styles.emptySub}>Check back soon for new tournaments!</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {filtered.map(t => (
              <div key={t.id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <h3 style={styles.cardTitle}>{t.name}</h3>
                  <span style={{...styles.badge, background: t.status==="open" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)", color: t.status==="open" ? "#16a34a" : "#dc2626"}}>
                    {t.status}
                  </span>
                </div>
                <div style={styles.cardBody}>
                  <div style={styles.infoRow}><span style={styles.infoIcon}>📅</span><span style={styles.infoText}>{t.date}</span></div>
                  <div style={styles.infoRow}><span style={styles.infoIcon}>📍</span><span style={styles.infoText}>{t.venue}</span></div>
                  <div style={styles.infoRow}><span style={styles.infoIcon}>👥</span><span style={styles.infoText}>{t.registeredPlayers?.length || 0} / {t.maxPlayers} players</span></div>
                  <div style={styles.infoRow}><span style={styles.infoIcon}>📝</span><span style={styles.infoText}>{t.description}</span></div>
                </div>
                <div style={styles.cardFooter}>
                  <div>
                    <p style={styles.feeLabel}>Entry fee</p>
                    <p style={styles.feeAmount}>Rs.{t.fee}</p>
                  </div>
                  {joined.includes(t.id) ? (
                    <button style={styles.joinedBtn} disabled>Joined</button>
                  ) : t.status === "open" ? (
                    <button onClick={() => handleJoin(t)} style={styles.joinBtn}>Join now</button>
                  ) : (
                    <button style={styles.closedBtn} disabled>Closed</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc" },
  container: { maxWidth:"960px", margin:"0 auto", padding:"32px 24px" },
  header: { display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:"28px", flexWrap:"wrap", gap:"16px" },
  title: { color:"#0f172a", fontSize:"26px", fontWeight:"700", margin:"0 0 4px" },
  subtitle: { color:"#64748b", fontSize:"14px", margin:"0" },
  filters: { display:"flex", gap:"8px" },
  filterBtn: { padding:"8px 18px", borderRadius:"20px", border:"1.5px solid #e2e8f0", background:"white", fontSize:"13px", cursor:"pointer", fontWeight:"500", color:"#64748b" },
  filterActive: { background:"#0f172a", color:"white", borderColor:"#0f172a" },
  empty: { textAlign:"center", background:"white", borderRadius:"16px", padding:"60px 20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  emptyIcon: { fontSize:"48px", marginBottom:"12px" },
  emptyTitle: { color:"#0f172a", fontSize:"18px", fontWeight:"700", margin:"0 0 8px" },
  emptySub: { color:"#64748b", fontSize:"14px", margin:"0" },
  grid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(280px, 1fr))", gap:"20px" },
  card: { background:"white", borderRadius:"16px", overflow:"hidden", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", display:"flex", flexDirection:"column" },
  cardHeader: { background:"#0f172a", padding:"16px 20px", display:"flex", justifyContent:"space-between", alignItems:"center" },
  cardTitle: { color:"white", fontSize:"15px", fontWeight:"700", margin:"0" },
  badge: { fontSize:"11px", padding:"3px 10px", borderRadius:"10px", fontWeight:"600" },
  cardBody: { padding:"16px 20px", flex:"1" },
  infoRow: { display:"flex", gap:"8px", alignItems:"flex-start", marginBottom:"8px" },
  infoIcon: { fontSize:"14px", flexShrink:"0", marginTop:"1px" },
  infoText: { color:"#64748b", fontSize:"13px", lineHeight:"1.5" },
  cardFooter: { padding:"16px 20px", borderTop:"1.5px solid #f1f5f9", display:"flex", justifyContent:"space-between", alignItems:"center" },
  feeLabel: { color:"#94a3b8", fontSize:"11px", margin:"0 0 2px", fontWeight:"600", textTransform:"uppercase", letterSpacing:"0.5px" },
  feeAmount: { color:"#f97316", fontSize:"20px", fontWeight:"700", margin:"0" },
  joinBtn: { background:"#f97316", color:"white", border:"none", padding:"10px 20px", borderRadius:"8px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  joinedBtn: { background:"#dcfce7", color:"#16a34a", border:"none", padding:"10px 20px", borderRadius:"8px", fontSize:"13px", fontWeight:"700", cursor:"default" },
  closedBtn: { background:"#f1f5f9", color:"#94a3b8", border:"none", padding:"10px 20px", borderRadius:"8px", fontSize:"13px", fontWeight:"700", cursor:"not-allowed" },
  payPage: { display:"flex", justifyContent:"center", alignItems:"center", minHeight:"100vh", padding:"32px 24px" },
  payCard: { background:"white", borderRadius:"20px", padding:"40px", maxWidth:"460px", width:"100%", boxShadow:"0 4px 24px rgba(0,0,0,0.08)", textAlign:"center" },
  paySuccess: { display:"inline-block", background:"rgba(249,115,22,0.1)", color:"#f97316", fontSize:"13px", fontWeight:"600", padding:"6px 16px", borderRadius:"20px", marginBottom:"16px" },
  payTitle: { color:"#0f172a", fontSize:"24px", fontWeight:"700", margin:"0 0 8px" },
  paySub: { color:"#64748b", fontSize:"14px", margin:"0 0 24px", lineHeight:"1.6" },
  payDetails: { background:"#f8fafc", borderRadius:"12px", padding:"16px", marginBottom:"24px", textAlign:"left" },
  payRow: { display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom:"1px solid #e2e8f0" },
  payLabel: { color:"#94a3b8", fontSize:"13px" },
  payValue: { color:"#0f172a", fontSize:"13px", fontWeight:"600" },
  scanText: { color:"#64748b", fontSize:"14px", marginBottom:"16px", fontWeight:"500" },
  qrBox: { display:"flex", justifyContent:"center", marginBottom:"20px" },
  qrImg: { width:"200px", height:"200px", borderRadius:"12px", border:"2px solid #e2e8f0", objectFit:"contain" },
  payNote: { color:"#94a3b8", fontSize:"13px", marginBottom:"24px", lineHeight:"1.6" },
  backBtn: { background:"#0f172a", color:"white", border:"none", padding:"12px 32px", borderRadius:"8px", fontSize:"14px", fontWeight:"700", cursor:"pointer" },
};