import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

export default function Home() {
  const [count, setCount] = useState({ tournaments: 0, players: 0, prize: 0 });

  useEffect(() => {
    const target = { tournaments: 24, players: 500, prize: 50 };
    const duration = 2000;
    const steps = 60;
    const interval = duration / steps;
    let step = 0;
    const timer = setInterval(() => {
      step++;
      setCount({
        tournaments: Math.round((target.tournaments * step) / steps),
        players: Math.round((target.players * step) / steps),
        prize: Math.round((target.prize * step) / steps),
      });
      if (step >= steps) clearInterval(timer);
    }, interval);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={styles.page}>
      {/* Hero */}
      <div style={styles.hero}>
        <div style={styles.badge}>Season 2026 is live</div>
        <h1 style={styles.title}>Compete. Win. Dominate.</h1>
        <p style={styles.subtitle}>Join cricket tournaments, make your mark, and rise to the top.</p>
        <div style={styles.btnRow}>
          <Link to="/signup" style={styles.btnOrange}>Register now</Link>
          <Link to="/tournaments" style={styles.btnOutline}>View tournaments</Link>
        </div>

        {/* Animated Stats */}
        <div style={styles.statsRow}>
          <div style={styles.statBox}>
            <p style={styles.statNum}>{count.tournaments}+</p>
            <p style={styles.statLabel}>Tournaments</p>
          </div>
          <div style={styles.statBox}>
            <p style={styles.statNum}>{count.players}+</p>
            <p style={styles.statLabel}>Players</p>
          </div>
          <div style={styles.statBox}>
            <p style={styles.statNum}>Rs.{count.prize}k</p>
            <p style={styles.statLabel}>Prize pool</p>
          </div>
        </div>
      </div>

      {/* Features */}
      <div style={styles.features}>
        <h2 style={styles.featTitle}>Everything you need to play</h2>
        <div style={styles.featureGrid}>
          {[
            { icon: "👤", title: "Easy Registration", desc: "Sign up in seconds and create your player profile instantly." },
            { icon: "🏆", title: "Join Tournaments", desc: "Browse open tournaments and register with one click." },
            { icon: "💳", title: "Quick Payment", desc: "Pay entry fee instantly via QR code — fast and simple." },
            { icon: "📊", title: "Track Progress", desc: "View your tournament history and stats on your dashboard." },
          ].map((f, i) => (
            <div key={i} style={styles.featureCard}>
              <div style={styles.featureIcon}>{f.icon}</div>
              <h3 style={styles.featureCardTitle}>{f.title}</h3>
              <p style={styles.featureCardDesc}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Banner */}
      <div style={styles.ctaBanner}>
        <h2 style={styles.ctaTitle}>Ready to play?</h2>
        <p style={styles.ctaDesc}>Join hundreds of players already competing this season.</p>
        <Link to="/signup" style={styles.btnOrange}>Create your account</Link>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", backgroundColor:"#f8fafc", fontFamily:"sans-serif" },
  hero: { background:"linear-gradient(135deg, #0f172a 0%, #1e293b 100%)", padding:"80px 24px 60px", textAlign:"center" },
  badge: { display:"inline-block", background:"rgba(249,115,22,0.15)", color:"#f97316", fontSize:"13px", padding:"6px 16px", borderRadius:"20px", marginBottom:"20px", fontWeight:"500" },
  title: { color:"white", fontSize:"42px", fontWeight:"700", margin:"0 0 16px", lineHeight:"1.2" },
  subtitle: { color:"#94a3b8", fontSize:"18px", margin:"0 0 32px", maxWidth:"500px", marginLeft:"auto", marginRight:"auto" },
  btnRow: { display:"flex", gap:"12px", justifyContent:"center", marginBottom:"48px", flexWrap:"wrap" },
  btnOrange: { background:"#f97316", color:"white", padding:"12px 28px", borderRadius:"8px", textDecoration:"none", fontWeight:"600", fontSize:"15px", transition:"opacity 0.2s" },
  btnOutline: { background:"transparent", color:"white", padding:"12px 28px", borderRadius:"8px", textDecoration:"none", fontWeight:"600", fontSize:"15px", border:"1.5px solid rgba(255,255,255,0.25)" },
  statsRow: { display:"flex", gap:"16px", justifyContent:"center", flexWrap:"wrap" },
  statBox: { background:"rgba(255,255,255,0.06)", borderRadius:"12px", padding:"20px 32px", minWidth:"120px", backdropFilter:"blur(8px)" },
  statNum: { color:"white", fontSize:"28px", fontWeight:"700", margin:"0 0 4px" },
  statLabel: { color:"#94a3b8", fontSize:"13px", margin:"0" },
  features: { padding:"64px 24px", maxWidth:"900px", margin:"0 auto" },
  featTitle: { textAlign:"center", fontSize:"28px", fontWeight:"700", color:"#0f172a", marginBottom:"40px" },
  featureGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:"20px" },
  featureCard: { background:"white", borderRadius:"16px", padding:"28px 24px", boxShadow:"0 2px 16px rgba(0,0,0,0.07)", textAlign:"center", transition:"transform 0.2s" },
  featureIcon: { fontSize:"36px", marginBottom:"12px" },
  featureCardTitle: { color:"#0f172a", fontSize:"16px", fontWeight:"600", margin:"0 0 8px" },
  featureCardDesc: { color:"#64748b", fontSize:"14px", margin:"0", lineHeight:"1.6" },
  ctaBanner: { background:"linear-gradient(135deg, #f97316, #ea580c)", padding:"64px 24px", textAlign:"center" },
  ctaTitle: { color:"white", fontSize:"32px", fontWeight:"700", margin:"0 0 12px" },
  ctaDesc: { color:"rgba(255,255,255,0.85)", fontSize:"16px", margin:"0 0 28px" },
};