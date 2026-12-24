export default function AccessDenied() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <p style={styles.icon}>🚫</p>
        <h2 style={styles.title}>Access Denied</h2>
        <p style={styles.text}>
          You don't have permission to view this page. Only the admin and
          players assigned as Live Scorers can access match scoring.
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", display:"flex", alignItems:"center", justifyContent:"center", padding:"24px" },
  card: { background:"white", borderRadius:"16px", padding:"48px 32px", textAlign:"center", maxWidth:"400px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  icon: { fontSize:"48px", margin:"0 0 16px" },
  title: { color:"#0f172a", fontSize:"22px", fontWeight:"700", margin:"0 0 12px" },
  text: { color:"#64748b", fontSize:"14px", lineHeight:"1.6", margin:"0" },
};