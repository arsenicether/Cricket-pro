import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";

export default function Leaderboard() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      // Get all teams
      const teamsSnap = await getDocs(collection(db, "teams"));
      const teamsMap = {};
      teamsSnap.docs.forEach((d) => {
        teamsMap[d.id] = { id: d.id, ...d.data() };
      });

      // Get all leaderboard entries
      const lbSnap = await getDocs(collection(db, "leaderboard"));
      const lbRows = lbSnap.docs.map((d) => {
        const data = d.data();
        const team = teamsMap[data.teamId] || { name: "Unknown Team", logoURL: "" };
        return {
          id: d.id,
          teamName: team.name,
          logoURL: team.logoURL,
          played: data.played || 0,
          won: data.won || 0,
          lost: data.lost || 0,
          points: data.points || 0,
        };
      });

      // Sort by points descending
      lbRows.sort((a, b) => b.points - a.points);

      setRows(lbRows);
      setLoading(false);
    };
    fetchData();
  }, []);

  if (loading) return <div style={styles.loading}>Loading leaderboard...</div>;

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <div style={styles.header}>
          <h2 style={styles.title}>🏆 Leaderboard</h2>
          <p style={styles.subtitle}>Current team standings</p>
        </div>

        {rows.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>📊</p>
            <p style={styles.emptyTitle}>No standings yet</p>
            <p style={styles.emptySub}>Check back once matches begin!</p>
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.headRow}>
                  <th style={styles.th}>#</th>
                  <th style={{ ...styles.th, textAlign: "left" }}>Team</th>
                  <th style={styles.th}>P</th>
                  <th style={styles.th}>W</th>
                  <th style={styles.th}>L</th>
                  <th style={styles.th}>Pts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr
                    key={r.id}
                    style={{
                      ...styles.row,
                      ...(i === 0 ? styles.firstRow : {}),
                    }}
                  >
                    <td style={styles.td}>
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                    </td>
                    <td style={{ ...styles.td, textAlign: "left" }}>
                      <div style={styles.teamCell}>
                        {r.logoURL && (
                          <img src={r.logoURL} alt={r.teamName} style={styles.logo} />
                        )}
                        <span style={styles.teamName}>{r.teamName}</span>
                      </div>
                    </td>
                    <td style={styles.td}>{r.played}</td>
                    <td style={styles.td}>{r.won}</td>
                    <td style={styles.td}>{r.lost}</td>
                    <td style={{ ...styles.td, fontWeight: "800", color: "#f97316" }}>
                      {r.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#f8fafc", padding: "32px 24px" },
  container: { maxWidth: "800px", margin: "0 auto" },
  loading: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
  },
  header: { marginBottom: "24px", textAlign: "center" },
  title: { color: "#0f172a", fontSize: "28px", fontWeight: "700", margin: "0 0 8px" },
  subtitle: { color: "#64748b", fontSize: "15px", margin: "0" },
  empty: {
    textAlign: "center",
    background: "white",
    borderRadius: "16px",
    padding: "60px 20px",
    boxShadow: "0 2px 16px rgba(0,0,0,0.06)",
  },
  emptyIcon: { fontSize: "48px", marginBottom: "12px" },
  emptyTitle: { color: "#0f172a", fontSize: "18px", fontWeight: "700", margin: "0 0 8px" },
  emptySub: { color: "#64748b", fontSize: "14px", margin: "0" },
  tableWrap: {
    background: "white",
    borderRadius: "16px",
    boxShadow: "0 2px 16px rgba(0,0,0,0.06)",
    overflow: "hidden",
    overflowX: "auto",
  },
  table: { width: "100%", borderCollapse: "collapse" },
  headRow: { background: "#0f172a" },
  th: {
    color: "white",
    padding: "14px 10px",
    fontSize: "13px",
    fontWeight: "700",
    textAlign: "center",
  },
  row: { borderBottom: "1px solid #f1f5f9" },
  firstRow: { background: "#fff7ed" },
  td: {
    padding: "14px 10px",
    fontSize: "14px",
    color: "#374151",
    textAlign: "center",
  },
  teamCell: { display: "flex", alignItems: "center", gap: "10px" },
  logo: {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    objectFit: "cover",
    border: "2px solid #f1f5f9",
  },
  teamName: { fontWeight: "700", color: "#0f172a", fontSize: "14px" },
};