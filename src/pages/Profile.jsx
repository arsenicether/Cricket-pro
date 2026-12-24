import { useState, useEffect } from "react";
import { auth, db } from "../firebase";
import { useAuthState } from "react-firebase-hooks/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";

const CLOUDINARY_CLOUD = "yqmc9ygz";
const CLOUDINARY_PRESET = "cricket_upload";

export default function Profile() {
  const [user] = useAuthState(auth);
  const [profile, setProfile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        const snap = await getDoc(doc(db, "players", user.uid));
        const privateSnap = await getDoc(doc(db, "playerPrivate", user.uid));
        if (snap.exists()) setProfile({ ...snap.data(), ...privateSnap.data() });
      }
    };
    fetchProfile();
  }, [user]);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_PRESET);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      await updateDoc(doc(db, "players", user.uid), { photoURL: data.secure_url });
      setProfile(prev => ({ ...prev, photoURL: data.secure_url }));
      setMessage("Profile picture updated!");
      setTimeout(() => setMessage(""), 3000);
    } catch (err) {
      setMessage("Upload failed. Please try again.");
    }
    setUploading(false);
  };

  const initials = profile?.name?.split(" ").map(n => n[0]).join("").toUpperCase() || "?";

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h2 style={styles.title}>My Profile</h2>

        {message && <div style={styles.message}>{message}</div>}

        <div style={styles.card}>
          {/* Avatar Section */}
          <div style={styles.avatarSection}>
            <div style={styles.avatarWrap}>
              {profile?.photoURL ? (
                <img src={profile.photoURL} alt="Profile" style={styles.avatarImg} />
              ) : (
                <div style={styles.avatarFallback}>{initials}</div>
              )}
              <label style={styles.uploadBtn}>
                {uploading ? "Uploading..." : "Change photo"}
                <input type="file" accept="image/*" onChange={handleImageUpload} style={{display:"none"}} disabled={uploading} />
              </label>
            </div>
          </div>

          {/* Profile Info */}
          <div style={styles.infoSection}>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Full name</span>
              <span style={styles.infoValue}>{profile?.name}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Email</span>
              <span style={styles.infoValue}>{profile?.email}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Phone</span>
              <span style={styles.infoValue}>{profile?.phone}</span>
            </div>
            <div style={styles.infoRow}>
              <span style={styles.infoLabel}>Member since</span>
              <span style={styles.infoValue}>{profile ? new Date(profile.createdAt).toDateString() : ""}</span>
            </div>
            {profile?.roles?.length > 0 && (
              <div style={styles.infoRow}>
                <span style={styles.infoLabel}>Roles</span>
                <div style={styles.rolesRow}>
                  {profile.roles.map(r => (
                    <span key={r} style={styles.rolePill}>{r}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"600px", margin:"0 auto" },
  title: { color:"#0f172a", fontSize:"24px", fontWeight:"700", marginBottom:"24px" },
  message: { background:"#f0fdf4", color:"#16a34a", padding:"12px 16px", borderRadius:"8px", marginBottom:"16px", fontWeight:"600" },
  card: { background:"white", borderRadius:"16px", padding:"32px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  avatarSection: { display:"flex", justifyContent:"center", marginBottom:"32px" },
  avatarWrap: { display:"flex", flexDirection:"column", alignItems:"center", gap:"12px" },
  avatarImg: { width:"120px", height:"120px", borderRadius:"50%", objectFit:"cover", border:"4px solid #f97316" },
  avatarFallback: { width:"120px", height:"120px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"40px", fontWeight:"700", border:"4px solid #f97316" },
  uploadBtn: { background:"#0f172a", color:"white", padding:"8px 20px", borderRadius:"8px", fontSize:"13px", fontWeight:"600", cursor:"pointer" },
  infoSection: { display:"flex", flexDirection:"column", gap:"16px" },
  infoRow: { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 0", borderBottom:"1px solid #f1f5f9" },
  infoLabel: { color:"#94a3b8", fontSize:"13px", fontWeight:"600" },
  infoValue: { color:"#0f172a", fontSize:"14px", fontWeight:"600" },
  rolesRow: { display:"flex", gap:"8px", flexWrap:"wrap" },
  rolePill: { background:"#f0f9ff", color:"#0369a1", padding:"4px 10px", borderRadius:"20px", fontSize:"12px", fontWeight:"600" },
};