import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs, orderBy, query } from "firebase/firestore";

export default function Schedule() {
  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const fetchData = async () => {
      const teamsSnap = await getDocs(collection(db, "teams"));
      const teamsMap = {};
      teamsSnap.docs.forEach((d) => {
        teamsMap[d.id] = { id: d.id, ...d.data() };
      });
      setTeams(teamsMap);

      const q = query(collection(db, "matches"), orderBy("date", "asc"));
      const matchSnap = await getDocs(q);
      setMatches(matchSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

      setLoading(false);
    };
    fetchData();
  }, []);

  const getTeam = (id) => teams[id] || { name: "TBD", logoURL: "" };

  const filteredMatches = matches.filter((m) => {
    if (filter === "upcoming") return m.status !== "completed";
    if (filter === "completed") return m.status === "completed";
    return true;
  });

  if (loading) return <div style={styles.loading}>Loading schedule...</div>;

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <h2 style={styles.title}>🗓️ Match Schedule</h2>
          <p style={styles.subtitle}>Upcoming fixtures and results</p>
        </div>

        <div style={styles.filterBar}>
          {["all", "upcoming", "completed"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                ...styles.filterBtn,
                ...(filter === f ? styles.filterBtnActive : {}),
              }}
            >
              {f === "all" ? "All Matches" : f === "upcoming" ? "Upcoming" : "Completed"}
            </button>
          ))}
        </div>

        {filteredMatches.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>🏏</p>
            <p style={styles.emptyTitle}>No matches found</p>
            <p style={styles.emptySub}>Check back soon for fixtures!</p>
          </div>
        ) : (
          <div style={styles.list}>
            {filteredMatches.map((m) => {
              const team1 = getTeam(m.team1Id);
              const team2 = getTeam(m.team2Id);
              const isCompleted = m.status === "completed";
              const isLive = m.status === "live";

              return (
                <div key={m.id} style={styles.card}>
                  <div style={styles.cardTop}>
                    <span
                      style={{
                        ...styles.statusBadge,
                        background: isCompleted ? "#f0fdf4" : isLive ? "#fef2f2" : "#fff7ed",
                        color: isCompleted ? "#16a34a" : isLive ? "#dc2626" : "#f97316",
                      }}
                    >
                      {isCompleted ? "✅ Completed" : isLive ? "🔴 Live" : "⏳ Upcoming"}
                    </span>
                    <span style={styles.dateText}>
                      {m.date} {m.time ? `• ${m.time}` : ""}
                    </span>
                  </div>

                  <div style={styles.matchRow}>
                    <div style={styles.teamBlock}>
                      {team1.logoURL && (
                        <img src={team1.logoURL} alt={team1.name} style={styles.teamLogo} />
                      )}
                      <span style={styles.teamName}>{team1.name}</span>
                    </div>

                    <span style={styles.vsText}>VS</span>

                    <div style={styles.teamBlock}>
                      {team2.logoURL && (
                        <img src={team2.logoURL} alt={team2.name} style={styles.teamLogo} />
                      )}
                      <span style={styles.teamName}>{team2.name}</span>
                    </div>
                  </div>

                  {isCompleted && m.result && (
                    <div style={styles.resultBox}>
                      <span style={styles.resultLabel}>Result:</span> {m.result}
                    </div>
                  )}

                  {m.venue && <p style={styles.venue}>📍 {m.venue}</p>}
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
  page: { minHeight: "100vh", background: "#f8fafc", padding: "32px 24px" },
  container: { maxWidth: "800px", margin: "0 auto" },
  loading: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#64748b" },
  header: { marginBottom: "24px", textAlign: "center" },
  title: { color: "#0f172a", fontSize: "28px", fontWeight: "700", margin: "0 0 8px" },
  subtitle: { color: "#64748b", fontSize: "15px", margin: "0" },
  filterBar: { display: "flex", gap: "10px", justifyContent: "center", marginBottom: "28px", flexWrap: "wrap" },
  filterBtn: { padding: "8px 18px", borderRadius: "20px", border: "1px solid #e2e8f0", background: "white", color: "#64748b", fontSize: "14px", fontWeight: "600", cursor: "pointer" },
  filterBtnActive: { background: "#0f172a", color: "white", borderColor: "#0f172a" },
  empty: { textAlign: "center", background: "white", borderRadius: "16px", padding: "60px 20px", boxShadow: "0 2px 16px rgba(0,0,0,0.06)" },
  emptyIcon: { fontSize: "48px", marginBottom: "12px" },
  emptyTitle: { color: "#0f172a", fontSize: "18px", fontWeight: "700", margin: "0 0 8px" },
  emptySub: { color: "#64748b", fontSize: "14px", margin: "0" },
  list: { display: "flex", flexDirection: "column", gap: "16px" },
  card: { background: "white", borderRadius: "16px", padding: "24px", boxShadow: "0 2px 16px rgba(0,0,0,0.06)" },
  cardTop: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" },
  statusBadge: { padding: "4px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: "700" },
  dateText: { color: "#94a3b8", fontSize: "13px", fontWeight: "600" },
  matchRow: { display: "flex", alignItems: "center", justifyContent: "center", gap: "20px", marginBottom: "12px" },
  teamBlock: { display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", flex: "1", minWidth: "0" },
  teamLogo: { width: "48px", height: "48px", borderRadius: "50%", objectFit: "cover", border: "2px solid #f1f5f9" },
  teamName: { color: "#0f172a", fontSize: "14px", fontWeight: "700", textAlign: "center" },
  vsText: { color: "#f97316", fontSize: "13px", fontWeight: "800" },
  resultBox: { background: "#f8fafc", borderRadius: "10px", padding: "10px 14px", fontSize: "14px", color: "#374151", marginTop: "8px" },
  resultLabel: { fontWeight: "700", color: "#0f172a" },
  venue: { color: "#64748b", fontSize: "13px", margin: "10px 0 0", textAlign: "center" },
};