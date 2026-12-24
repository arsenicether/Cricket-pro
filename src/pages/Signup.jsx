import { useState } from "react";
import { auth, db } from "../firebase";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { useNavigate, Link } from "react-router-dom";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "players", result.user.uid), {
        name, email, phone,
        uid: result.user.uid,
        createdAt: new Date().toISOString(),
        role: "player"
      });
            await setDoc(doc(db, "playerPrivate", result.user.uid), {
        email, phone
      });
      await setDoc(doc(db, "players", result.user.uid), {
        name,
        uid: result.user.uid,
        createdAt: new Date().toISOString(),
        role: "player"
      });
      navigate("/dashboard");
    } catch (err) {
      setError(err.message.includes("email-already-in-use") ? "This email is already registered. Try logging in." : "Something went wrong. Please try again.");
    }
    setLoading(false);
  };

  return (
    <div style={styles.page}>
      <div style={styles.left}>
        <h1 style={styles.leftTitle}>Join CricketPro today</h1>
        <p style={styles.leftSub}>Create your free account and start competing in cricket tournaments near you.</p>
        <div style={styles.steps}>
          {[
            ["01", "Create your account", "Fill in your details below"],
            ["02", "Browse tournaments", "Find and join open tournaments"],
            ["03", "Pay and play", "Pay via QR and you are confirmed"],
          ].map(([num, title, sub]) => (
            <div key={num} style={styles.step}>
              <div style={styles.stepNum}>{num}</div>
              <div>
                <p style={styles.stepTitle}>{title}</p>
                <p style={styles.stepSub}>{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={styles.right}>
        <div style={styles.card}>
          <h2 style={styles.title}>Create your account</h2>
          <p style={styles.subtitle}>Free to join. Start playing today.</p>
          {error && <div style={styles.error}>{error}</div>}
          <form onSubmit={handleSignup}>
            <label style={styles.label}>Full name</label>
            <input style={styles.input} type="text" placeholder="Ayan Mulani" value={name} onChange={e => setName(e.target.value)} required />
            <label style={styles.label}>Email address</label>
            <input style={styles.input} type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
            <label style={styles.label}>Phone number</label>
            <input style={styles.input} type="tel" placeholder="9999999999" value={phone} onChange={e => setPhone(e.target.value)} required />
            <label style={styles.label}>Password</label>
            <input style={styles.input} type="password" placeholder="At least 6 characters" value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="submit" style={styles.btn} disabled={loading}>
              {loading ? "Creating account..." : "Create account"}
            </button>
          </form>
          <p style={styles.bottom}>Already have an account? <Link to="/login" style={styles.linkText}>Login</Link></p>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", display:"flex" },
  left: { flex:1, background:"#0f172a", padding:"60px 40px", display:"flex", flexDirection:"column", justifyContent:"center" },
  leftTitle: { color:"white", fontSize:"32px", fontWeight:"700", marginBottom:"16px", lineHeight:"1.2" },
  leftSub: { color:"#94a3b8", fontSize:"15px", lineHeight:"1.7", marginBottom:"40px" },
  steps: { display:"flex", flexDirection:"column", gap:"20px" },
  step: { display:"flex", alignItems:"flex-start", gap:"16px" },
  stepNum: { background:"#f97316", color:"white", width:"32px", height:"32px", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"12px", fontWeight:"700", flexShrink:"0" },
  stepTitle: { color:"white", fontSize:"14px", fontWeight:"600", margin:"0 0 2px" },
  stepSub: { color:"#94a3b8", fontSize:"13px", margin:"0" },
  right: { flex:1, background:"#f8fafc", display:"flex", alignItems:"center", justifyContent:"center", padding:"40px 24px" },
  card: { background:"white", borderRadius:"16px", padding:"40px", width:"100%", maxWidth:"400px", boxShadow:"0 4px 24px rgba(0,0,0,0.08)" },
  title: { color:"#0f172a", fontSize:"22px", fontWeight:"700", margin:"0 0 6px" },
  subtitle: { color:"#94a3b8", fontSize:"14px", margin:"0 0 28px" },
  error: { background:"#fef2f2", color:"#dc2626", padding:"12px 16px", borderRadius:"8px", fontSize:"14px", marginBottom:"20px" },
  label: { display:"block", color:"#374151", fontSize:"13px", fontWeight:"600", marginBottom:"6px" },
  input: { width:"100%", padding:"11px 14px", borderRadius:"8px", border:"1.5px solid #e2e8f0", fontSize:"14px", marginBottom:"18px", boxSizing:"border-box", outline:"none" },
  btn: { width:"100%", padding:"12px", background:"#f97316", color:"white", border:"none", borderRadius:"8px", fontSize:"15px", fontWeight:"700", cursor:"pointer", marginTop:"4px" },
  bottom: { textAlign:"center", marginTop:"20px", fontSize:"14px", color:"#64748b" },
  linkText: { color:"#f97316", fontWeight:"600", textDecoration:"none" },
};