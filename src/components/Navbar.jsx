import { Link, useNavigate, useLocation } from "react-router-dom";
import { auth, db } from "../firebase";
import { signOut } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import { useState, useEffect } from "react";
import { doc, getDoc } from "firebase/firestore";
import useIsAdmin from "../hooks/useIsAdmin";

function Icon({ name }) {
  const common = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round" };
  if (name === "players") return <svg {...common}><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
  if (name === "live") return <svg {...common}><polygon points="5 3 19 12 5 21 5 3"/></svg>;
  if (name === "profile") return <svg {...common}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>;
  if (name === "admin") return <svg {...common}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>;
  return null;
}

export default function Navbar() {
  const [user] = useAuthState(auth);
  const { isAdmin } = useIsAdmin(user);
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScorer, setIsScorer] = useState(false);

  useEffect(() => {
    const checkScorer = async () => {
      if (user) {
        const snap = await getDoc(doc(db, "players", user.uid));
        setIsScorer(snap.exists() && snap.data().isLiveScorer === true);
      } else {
        setIsScorer(false);
      }
    };
    checkScorer();
  }, [user]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/");
    setMenuOpen(false);
  };

  const isActive = (path) => location.pathname === path;
  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <nav style={styles.nav}>
        <button onClick={() => setMenuOpen(!menuOpen)} style={styles.iconBtn}>☰</button>

        <Link to="/" style={styles.brand} onClick={closeMenu}>CricPro</Link>

        <Link
          to={user ? "/profile" : "/login"}
          style={styles.iconBtn}
          onClick={closeMenu}
        >
          <Icon name="profile" />
        </Link>
      </nav>

      {menuOpen && (
        <>
          <div style={styles.overlay} onClick={closeMenu}></div>
          <div style={styles.drawer}>
            <Link to="/teams" style={{...styles.drawerLink, ...(isActive("/teams") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>Teams</Link>
                        <Link to="/live" style={{...styles.drawerLink, ...(isActive("/live") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>Live Matches</Link>
            <Link to="/schedule" style={{...styles.drawerLink, ...(isActive("/schedule") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>Schedule</Link>
            {user && (
              <Link to="/dashboard" style={{...styles.drawerLink, ...(isActive("/dashboard") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>Dashboard</Link>
            )}
            {user && (
              <Link to="/tournaments" style={{...styles.drawerLink, ...(isActive("/tournaments") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>Tournaments</Link>
            )}
            <Link to="/announcements" style={{...styles.drawerLink, ...(isActive("/announcements") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>📢 Announcements</Link>
            <Link to="/leaderboard" style={{...styles.drawerLink, ...(isActive("/leaderboard") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>🏆 Leaderboard</Link>
            {(isAdmin || isScorer) && (
              <Link to="/score" style={{...styles.drawerLink, color:"#16a34a", ...(isActive("/score") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>🏏 Live Scoring</Link>
            )}
            <Link to="/ball-tracker" style={{...styles.drawerLink, ...(isActive("/ball-tracker") ? styles.drawerLinkActive : {})}} onClick={closeMenu}>🎥 Ball Tracker</Link>

            <div style={styles.drawerDivider}></div>

            {user ? (
              <button onClick={handleLogout} style={styles.drawerLogoutBtn}>Logout</button>
            ) : (
              <>
                <Link to="/login" style={styles.drawerLink} onClick={closeMenu}>Login</Link>
                <Link to="/signup" style={{...styles.drawerLink, color:"#f97316"}} onClick={closeMenu}>Sign up</Link>
              </>
            )}
          </div>
        </>
      )}

      {user && (
        <div style={styles.footerNav}>
          <Link to="/players" style={{...styles.footerItem, ...(isActive("/players") ? styles.footerItemActive : {})}}>
            <span style={{...styles.footerIndicator, opacity: isActive("/players") ? 1 : 0}}></span>
            <Icon name="players" />
            <span style={styles.footerLabel}>Players</span>
          </Link>
          <Link to="/live" style={{...styles.footerItem, ...(isActive("/live") ? styles.footerItemActive : {})}}>
            <span style={{...styles.footerIndicator, opacity: isActive("/live") ? 1 : 0}}></span>
            <Icon name="live" />
            <span style={styles.footerLabel}>Live</span>
          </Link>
          <Link to="/profile" style={{...styles.footerItem, ...(isActive("/profile") ? styles.footerItemActive : {})}}>
            <span style={{...styles.footerIndicator, opacity: isActive("/profile") ? 1 : 0}}></span>
            <Icon name="profile" />
            <span style={styles.footerLabel}>Profile</span>
          </Link>
          {isAdmin && (
            <Link to="/admin" style={{...styles.footerItem, ...(isActive("/admin") ? styles.footerItemActive : {})}}>
              <span style={{...styles.footerIndicator, opacity: isActive("/admin") ? 1 : 0}}></span>
              <Icon name="admin" />
              <span style={styles.footerLabel}>Admin</span>
            </Link>
          )}
        </div>
      )}
    </>
  );
}

const styles = {
  nav: { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 18px", backgroundColor:"#0f172a", position:"sticky", top:"0", zIndex:"100", borderBottom:"1px solid rgba(255,255,255,0.06)" },
  iconBtn: { background:"transparent", color:"white", border:"none", cursor:"pointer", fontSize:"18px", textDecoration:"none", display:"flex", alignItems:"center", justifyContent:"center", width:"32px", height:"32px" },
  brand: { color:"white", textDecoration:"none", fontSize:"16px", fontWeight:"700", letterSpacing:"0.3px" },

  overlay: { position:"fixed", top:0, left:0, right:0, bottom:0, background:"rgba(0,0,0,0.5)", zIndex:150 },
  drawer: { position:"fixed", top:0, left:0, bottom:0, width:"240px", backgroundColor:"#0f172a", zIndex:200, padding:"70px 12px 20px", display:"flex", flexDirection:"column", gap:"4px", boxShadow:"4px 0 24px rgba(0,0,0,0.4)" },
  drawerLink: { color:"#94a3b8", textDecoration:"none", fontSize:"14px", fontWeight:"600", padding:"12px 14px", borderRadius:"8px" },
  drawerLinkActive: { backgroundColor:"rgba(249,115,22,0.12)", color:"#f97316" },
  drawerDivider: { height:"1px", backgroundColor:"rgba(255,255,255,0.08)", margin:"10px 4px" },
  drawerLogoutBtn: { background:"transparent", color:"#94a3b8", border:"none", textAlign:"left", padding:"12px 14px", borderRadius:"8px", fontSize:"14px", fontWeight:"600", cursor:"pointer" },

  footerNav: { position:"fixed", bottom:0, left:0, right:0, backgroundColor:"#ffffff", display:"flex", justifyContent:"space-around", alignItems:"center", padding:"10px 0 12px", zIndex:100, borderTop:"1px solid #e2e8f0", boxShadow:"0 -2px 10px rgba(0,0,0,0.05)" },
  footerItem: { display:"flex", flexDirection:"column", alignItems:"center", gap:"4px", textDecoration:"none", color:"#64748b" },
  footerItemActive: { color:"#f97316" },
  footerIndicator: { width:"18px", height:"3px", backgroundColor:"#f97316", borderRadius:"2px", marginBottom:"2px" },
  footerLabel: { fontSize:"11px", fontWeight:"600" },
};