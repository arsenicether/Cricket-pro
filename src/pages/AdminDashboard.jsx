import { useEffect, useState } from "react";
import { db, auth } from "../firebase";
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc, arrayRemove, writeBatch, deleteField } from "firebase/firestore";
import { useAuthState } from "react-firebase-hooks/auth";
import useIsAdmin from "../hooks/useIsAdmin";
import { Navigate } from "react-router-dom";


const CLOUDINARY_CLOUD = "yqmc9ygz";
const CLOUDINARY_PRESET = "cricket_upload";

const ROLES = ["captain", "batter", "bowler", "allrounder", "wk"];

export default function AdminDashboard() {
  const [user] = useAuthState(auth);
    const { isAdmin, checkingAdmin } = useIsAdmin(user);
  const [players, setPlayers] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [form, setForm] = useState({ name:"", date:"", venue:"", fee:"", maxPlayers:"", description:"", status:"open" });
  const [teamForm, setTeamForm] = useState({ name:"" });
  const [message, setMessage] = useState("");
  const [selectedTournament, setSelectedTournament] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [matches, setMatches] = useState([]);
  const [seriesList, setSeriesList] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [announcementForm, setAnnouncementForm] = useState({ title:"", message:"", type:"general" });
  const [matchForm, setMatchForm] = useState({ team1Id:"", team2Id:"", date:"", time:"", venue:"", status:"upcoming" });
  const [seriesForm, setSeriesForm] = useState({ name:"", team1Id:"", team2Id:"", numberOfMatches:3 });
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [expandedTeams, setExpandedTeams] = useState({});

  useEffect(() => { fetchPlayers(); fetchTournaments(); fetchTeams(); fetchAnnouncements(); fetchMatches(); fetchSeries(); fetchLeaderboard(); }, []);
    const fetchPlayers = async () => {
    const snap = await getDocs(collection(db, "players"));
    const privateSnap = await getDocs(collection(db, "playerPrivate"));
    const privateData = Object.fromEntries(privateSnap.docs.map(d => [d.id, d.data()]));

    // Move any email/phone still in the public profile to the private place
    for (const d of snap.docs) {
      const { email, phone } = d.data();
      if (email === undefined && phone === undefined) continue;
      const batch = writeBatch(db);
      batch.set(doc(db, "playerPrivate", d.id), {
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone })
      }, { merge: true });
      batch.update(d.ref, { email: deleteField(), phone: deleteField() });
      await batch.commit();
    }

    setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data(), ...privateData[d.id] })));
  };

  const fetchTournaments = async () => {
    const snap = await getDocs(collection(db, "tournaments"));
    setTournaments(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const fetchTeams = async () => {
    const snap = await getDocs(collection(db, "teams"));
    setTeams(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };
  const fetchAnnouncements = async () => {
    const snap = await getDocs(collection(db, "announcements"));
    setAnnouncements(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const fetchMatches = async () => {
    const snap = await getDocs(collection(db, "matches"));
    setMatches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const fetchSeries = async () => {
    const snap = await getDocs(collection(db, "series"));
    setSeriesList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const handleAddSeries = async (e) => {
    e.preventDefault();
    if (!seriesForm.name.trim()) { showMessage("Please give the series a name."); return; }
    if (seriesForm.team1Id === seriesForm.team2Id) { showMessage("Pick two different teams."); return; }
    try {
      const seriesRef = await addDoc(collection(db, "series"), {
        name: seriesForm.name.trim(),
        team1Id: seriesForm.team1Id,
        team2Id: seriesForm.team2Id,
        numberOfMatches: Number(seriesForm.numberOfMatches),
        createdAt: new Date().toISOString(),
      });
      for (let i = 1; i <= Number(seriesForm.numberOfMatches); i++) {
        await addDoc(collection(db, "matches"), {
          team1Id: seriesForm.team1Id,
          team2Id: seriesForm.team2Id,
          date: "", time: "", venue: "",
          status: "upcoming",
          result: "",
          team1PlayingXI: [], team2PlayingXI: [],
          locked: true,
          seriesId: seriesRef.id,
          seriesMatchNumber: i,
          createdAt: new Date().toISOString(),
        });
      }
      showMessage(`Series created with ${seriesForm.numberOfMatches} matches!`);
      setSeriesForm({ name:"", team1Id:"", team2Id:"", numberOfMatches:3 });
      fetchSeries();
      fetchMatches();
    } catch { showMessage("Error creating series."); }
  };

  const handleUpdateMatchField = async (matchId, field, value) => {
    await updateDoc(doc(db, "matches", matchId), { [field]: value });
    fetchMatches();
  };

  const fetchLeaderboard = async () => {
    const snap = await getDocs(collection(db, "leaderboard"));
    setLeaderboard(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const showMessage = (msg) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3000);
  };

  // Tournament functions
  const handleAddTournament = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "tournaments"), { ...form, registeredPlayers:[], createdAt: new Date().toISOString() });
      showMessage("Tournament added successfully!");
      setForm({ name:"", date:"", venue:"", fee:"", maxPlayers:"", description:"", status:"open" });
      fetchTournaments();
    } catch { showMessage("Error adding tournament."); }
  };

  const handleDeleteTournament = async (id) => {
    if (window.confirm("Delete this tournament?")) {
      await deleteDoc(doc(db, "tournaments", id));
      if (selectedTournament?.id === id) setSelectedTournament(null);
      fetchTournaments();
    }
  };

  const handleToggleStatus = async (tournament) => {
    const newStatus = tournament.status === "open" ? "closed" : "open";
    await updateDoc(doc(db, "tournaments", tournament.id), { status: newStatus });
    if (selectedTournament?.id === tournament.id) setSelectedTournament({ ...tournament, status: newStatus });
    fetchTournaments();
  };

  const handleDeletePlayer = async (playerId) => {
    if (window.confirm("Permanently remove this player from the website?")) {
      await deleteDoc(doc(db, "playerPrivate", playerId));
      await deleteDoc(doc(db, "players", playerId));
      fetchPlayers();
    }
  };

  const handleRemoveFromTournament = async (tournamentId, playerUid) => {
    if (window.confirm("Remove this player from the tournament?")) {
      await updateDoc(doc(db, "tournaments", tournamentId), { registeredPlayers: arrayRemove(playerUid) });
      setSelectedTournament(prev => ({ ...prev, registeredPlayers: prev.registeredPlayers.filter(uid => uid !== playerUid) }));
      fetchTournaments();
    }
  };

  // Team functions
  const toggleTeamExpanded = (teamId) => {
    setExpandedTeams(prev => ({ ...prev, [teamId]: !prev[teamId] }));
  };
  const handleAddTeam = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "teams"), { name: teamForm.name, logoURL:"", playerUIDs:[], createdAt: new Date().toISOString() });
      showMessage("Team created!");
      setTeamForm({ name:"" });
      fetchTeams();
    } catch { showMessage("Error creating team."); }
  };

  const handleDeleteTeam = async (id) => {
    if (window.confirm("Delete this team?")) {
      await deleteDoc(doc(db, "teams", id));
      fetchTeams();
    }
  };

  const handleTeamLogoUpload = async (e, teamId) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingLogo(teamId);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_PRESET);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, { method:"POST", body: formData });
      const data = await res.json();
      await updateDoc(doc(db, "teams", teamId), { logoURL: data.secure_url });
      fetchTeams();
      showMessage("Team logo updated!");
    } catch { showMessage("Logo upload failed."); }
    setUploadingLogo(null);
  };

  const handleRenameTeam = async (teamId, newName) => {
    if (!newName.trim()) return;
    await updateDoc(doc(db, "teams", teamId), { name: newName });
    fetchTeams();
    showMessage("Team name updated!");
  };

  const handleAddPlayerToTeam = async (teamId, playerUid) => {
    const team = teams.find(t => t.id === teamId);
    if (team?.playerUIDs?.includes(playerUid)) { showMessage("Player already in this team!"); return; }
    await updateDoc(doc(db, "teams", teamId), { playerUIDs: [...(team?.playerUIDs || []), playerUid] });
    fetchTeams();
    showMessage("Player added to team!");
  };

  const handleRemovePlayerFromTeam = async (teamId, playerUid) => {
    const team = teams.find(t => t.id === teamId);
    await updateDoc(doc(db, "teams", teamId), { playerUIDs: team.playerUIDs.filter(uid => uid !== playerUid) });
    fetchTeams();
  };

  const handleSetPlayerRoles = async (playerUid, roles) => {
    const player = players.find(p => p.uid === playerUid);
    if (!player) return;
    await updateDoc(doc(db, "players", player.id), { roles });
    fetchPlayers();
    showMessage("Player roles updated!");
  };
  const handleToggleLiveScorer = async (playerUid, value) => {
    const player = players.find(p => p.uid === playerUid);
    if (!player) return;
    await updateDoc(doc(db, "players", player.id), { isLiveScorer: value });
    fetchPlayers();
    showMessage(value ? "Live Scorer access granted!" : "Live Scorer access removed!");
  };

  const handleUploadPlayerPhoto = async (e, player) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_PRESET);
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, { method:"POST", body: formData });
      const data = await res.json();
      await updateDoc(doc(db, "players", player.id), { photoURL: data.secure_url });
      fetchPlayers();
      showMessage("Player photo updated!");
    } catch { showMessage("Photo upload failed."); }
  };
  // Announcement functions
  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "announcements"), { ...announcementForm, createdAt: new Date().toISOString() });
      showMessage("Announcement posted!");
      setAnnouncementForm({ title:"", message:"", type:"general" });
      fetchAnnouncements();
    } catch { showMessage("Error posting announcement."); }
  };

  const handleDeleteAnnouncement = async (id) => {
    if (window.confirm("Delete this announcement?")) {
      await deleteDoc(doc(db, "announcements", id));
      fetchAnnouncements();
    }
  };

  // Match / Schedule functions
  const handleAddMatch = async (e) => {
    e.preventDefault();
    if (matchForm.team1Id === matchForm.team2Id) { showMessage("Pick two different teams."); return; }
    try {
      await addDoc(collection(db, "matches"), { ...matchForm, result:"", team1PlayingXI:[], team2PlayingXI:[], locked:true, createdAt: new Date().toISOString() });
      showMessage("Match added!");
      setMatchForm({ team1Id:"", team2Id:"", date:"", time:"", venue:"", status:"upcoming" });
      fetchMatches();
    } catch { showMessage("Error adding match."); }
  };

  const handleToggleMatchLock = async (matchId, locked) => {
    await updateDoc(doc(db, "matches", matchId), { locked });
    if (selectedMatch?.id === matchId) setSelectedMatch(prev => ({ ...prev, locked }));
    fetchMatches();
  };

  const handleDeleteMatch = async (id) => {
    if (window.confirm("Delete this match?")) {
      await deleteDoc(doc(db, "matches", id));
      if (selectedMatch?.id === id) setSelectedMatch(null);
      fetchMatches();
    }
  };

  const handleSetMatchStatus = async (matchId, status) => {
    await updateDoc(doc(db, "matches", matchId), { status });
    if (selectedMatch?.id === matchId) setSelectedMatch(prev => ({ ...prev, status }));
    fetchMatches();
  };

  const handleSetMatchResult = async (matchId, result) => {
    await updateDoc(doc(db, "matches", matchId), { result });
    fetchMatches();
    showMessage("Result updated!");
  };

  const handleTogglePlayingXI = async (matchId, field, playerUid) => {
    const match = matches.find(m => m.id === matchId);
    if (!match) return;
    const current = match[field] || [];
    const updated = current.includes(playerUid) ? current.filter(uid => uid !== playerUid) : [...current, playerUid];
    await updateDoc(doc(db, "matches", matchId), { [field]: updated });
    setSelectedMatch(prev => prev ? { ...prev, [field]: updated } : prev);
    fetchMatches();
  };

  // Leaderboard functions
  const getLeaderboardForTeam = (teamId) => leaderboard.find(l => l.teamId === teamId) || { played:0, won:0, lost:0, points:0 };

  const handleUpdateLeaderboardStat = async (teamId, field, value) => {
    const numValue = Number(value) || 0;
    const existing = leaderboard.find(l => l.teamId === teamId);
    if (existing) {
      await updateDoc(doc(db, "leaderboard", existing.id), { [field]: numValue });
    } else {
      await addDoc(collection(db, "leaderboard"), { teamId, played:0, won:0, lost:0, points:0, [field]: numValue });
    }
    fetchLeaderboard();
  };

  const getPlayer = (uid) => players.find(p => p.uid === uid);
  const totalRevenue = tournaments.reduce((a, t) => a + (t.registeredPlayers?.length || 0) * Number(t.fee || 0), 0);

    if (checkingAdmin) return null;
  if (!user || !isAdmin) return <Navigate to="/dashboard" />;

  return (
    <div style={styles.page}>
      <div style={styles.container}>

        <div style={styles.topBar}>
          <div>
            <h2 style={styles.title}>Admin dashboard</h2>
            <p style={styles.subtitle}>Full control panel for CricketPro</p>
          </div>
          <div style={styles.adminBadge}>Admin</div>
        </div>

        {message && <div style={styles.successMsg}>{message}</div>}

        {/* Stats */}
        <div style={styles.statsGrid}>
          {[
            { label:"Total players", value: players.length, color:"#3b82f6", icon:"👥" },
            { label:"Tournaments", value: tournaments.length, color:"#f97316", icon:"🏆" },
            { label:"Teams", value: teams.length, color:"#8b5cf6", icon:"🏏" },
            { label:"Total revenue", value:`Rs.${totalRevenue}`, color:"#16a34a", icon:"💰" },
          ].map((s,i) => (
            <div key={i} style={styles.statCard}>
              <div style={styles.statIcon}>{s.icon}</div>
              <p style={{...styles.statNum, color:s.color}}>{s.value}</p>
              <p style={styles.statLabel}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={styles.tabs}>
          {[
            { id:"overview", label:"Players" },
            { id:"tournaments", label:"Tournaments" },
            { id:"teams", label:"Teams" },
            { id:"announcements", label:"Announcements" },
            { id:"schedule", label:"Schedule" },
            { id:"leaderboard", label:"Leaderboard" },
            { id:"add", label:"+ Add Tournament" },
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{...styles.tab, ...(activeTab===t.id ? styles.activeTab : {})}}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Players Tab */}
        {activeTab === "overview" && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>All registered players</h3>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thead}>
                    <th style={styles.th}>Player</th>
                    <th style={styles.th}>Email</th>
                    <th style={styles.th}>Phone</th>
                    <th style={styles.th}>Roles</th>
                    <th style={styles.th}>Live Scorer</th>
                    <th style={styles.th}>Photo</th>
                    <th style={styles.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map(p => {
                    const initials = p.name?.split(" ").map(n=>n[0]).join("").toUpperCase();
                    return (
                      <tr key={p.id} style={styles.tr}>
                        <td style={styles.td}>
                          <div style={styles.playerCell}>
                            {p.photoURL ? (
                              <img src={p.photoURL} alt={p.name} style={styles.miniPhoto} />
                            ) : (
                              <div style={styles.miniAvatar}>{initials}</div>
                            )}
                            <span style={styles.playerName}>{p.name}</span>
                          </div>
                        </td>
                        <td style={styles.td}>{p.email}</td>
                        <td style={styles.td}>{p.phone}</td>
                        <td style={styles.td}>
                          <div style={{display:"flex", flexWrap:"wrap", gap:"4px"}}>
                            {ROLES.map(role => (
                              <label key={role} style={styles.roleCheck}>
                                <input
                                  type="checkbox"
                                  checked={p.roles?.includes(role) || false}
                                  onChange={(e) => {
                                    const current = p.roles || [];
                                    const updated = e.target.checked ? [...current, role] : current.filter(r => r !== role);
                                    handleSetPlayerRoles(p.uid, updated);
                                  }}
                                />
                                {role}
                              </label>
                            ))}
                          </div>
                        </td>
                        <td style={styles.td}>
                          <label style={styles.roleCheck}>
                            <input
                              type="checkbox"
                              checked={p.isLiveScorer || false}
                              onChange={(e) => handleToggleLiveScorer(p.uid, e.target.checked)}
                            />
                            Scorer
                          </label>
                        </td>
                        <td style={styles.td}>
                          <label style={styles.uploadPhotoBtn}>
                            Upload
                            <input type="file" accept="image/*" onChange={(e) => handleUploadPlayerPhoto(e, p)} style={{display:"none"}} />
                          </label>
                        </td>
                        <td style={styles.td}>
                          {p.id !== user.uid && (
                            <button onClick={() => handleDeletePlayer(p.id)} style={styles.deleteBtn}>Remove</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tournaments Tab */}
        {activeTab === "tournaments" && (
          <div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>All tournaments</h3>
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thead}>
                      <th style={styles.th}>Name</th>
                      <th style={styles.th}>Date</th>
                      <th style={styles.th}>Venue</th>
                      <th style={styles.th}>Fee</th>
                      <th style={styles.th}>Players</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tournaments.map(t => (
                      <tr key={t.id} style={styles.tr}>
                        <td style={styles.td}><span style={styles.playerName}>{t.name}</span></td>
                        <td style={styles.td}>{t.date}</td>
                        <td style={styles.td}>{t.venue}</td>
                        <td style={styles.td}>Rs.{t.fee}</td>
                        <td style={styles.td}>{t.registeredPlayers?.length || 0} / {t.maxPlayers}</td>
                        <td style={styles.td}>
                          <span style={{...styles.statusBadge, background: t.status==="open" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)", color: t.status==="open" ? "#16a34a" : "#dc2626"}}>
                            {t.status}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <div style={{display:"flex", gap:"6px", flexWrap:"wrap"}}>
                            <button onClick={() => setSelectedTournament(selectedTournament?.id===t.id ? null : t)} style={styles.viewBtn}>{selectedTournament?.id===t.id ? "Hide" : "Players"}</button>
                            <button onClick={() => handleToggleStatus(t)} style={{...styles.toggleBtn, background: t.status==="open" ? "#dc2626" : "#16a34a"}}>{t.status === "open" ? "Close" : "Open"}</button>
                            <button onClick={() => handleDeleteTournament(t.id)} style={styles.deleteBtn}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedTournament && (
              <div style={{...styles.card, marginTop:"16px"}}>
                <h3 style={styles.cardTitle}>Players in: {selectedTournament.name}</h3>
                {!selectedTournament.registeredPlayers?.length ? (
                  <p style={{color:"#94a3b8"}}>No players joined yet.</p>
                ) : (
                  <div style={styles.tableWrap}>
                    <table style={styles.table}>
                      <thead><tr style={styles.thead}><th style={styles.th}>Player</th><th style={styles.th}>Email</th><th style={styles.th}>Phone</th><th style={styles.th}>Action</th></tr></thead>
                      <tbody>
                        {selectedTournament.registeredPlayers?.map(uid => {
                          const p = getPlayer(uid);
                          return p ? (
                            <tr key={uid} style={styles.tr}>
                              <td style={styles.td}>
                                <div style={styles.playerCell}>
                                  {p.photoURL ? <img src={p.photoURL} alt={p.name} style={styles.miniPhoto} /> : <div style={styles.miniAvatar}>{p.name?.split(" ").map(n=>n[0]).join("").toUpperCase()}</div>}
                                  <span style={styles.playerName}>{p.name}</span>
                                </div>
                              </td>
                              <td style={styles.td}>{p.email}</td>
                              <td style={styles.td}>{p.phone}</td>
                              <td style={styles.td}><button onClick={() => handleRemoveFromTournament(selectedTournament.id, uid)} style={styles.removeBtn}>Remove</button></td>
                            </tr>
                          ) : null;
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Teams Tab */}
        {activeTab === "teams" && (
          <div>
            {/* Create Team */}
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Create new team</h3>
              <form onSubmit={handleAddTeam} style={{display:"flex", gap:"12px", flexWrap:"wrap"}}>
                <input style={{...styles.input, flex:"1", minWidth:"200px"}} type="text" placeholder="Team name e.g. Mumbai Indians" value={teamForm.name} onChange={e => setTeamForm({name: e.target.value})} required />
                <button type="submit" style={styles.submitBtn}>Create team</button>
              </form>
            </div>

            {/* Teams List */}
            {teams.map(team => (
              <div key={team.id} style={{...styles.card, marginTop:"16px"}}>
                <div style={styles.teamAdminHeader}>
                  {/* Team Logo */}
                  <div style={styles.teamLogoWrap}>
                    {team.logoURL ? (
                      <img src={team.logoURL} alt={team.name} style={styles.teamLogoAdmin} />
                    ) : (
                      <div style={styles.teamLogoFallback}>{team.name?.charAt(0)}</div>
                    )}
                    <label style={styles.uploadPhotoBtn}>
                      {uploadingLogo === team.id ? "Uploading..." : "Logo"}
                      <input type="file" accept="image/*" onChange={(e) => handleTeamLogoUpload(e, team.id)} style={{display:"none"}} />
                    </label>
                  </div>

                  {/* Team Name Edit */}
                  <div style={{flex:"1"}}>
                    <input
                      style={{...styles.input, fontSize:"16px", fontWeight:"700"}}
                      defaultValue={team.name}
                      onBlur={(e) => handleRenameTeam(team.id, e.target.value)}
                    />
                    <p style={{color:"#94a3b8", fontSize:"13px", margin:"4px 0 0"}}>{team.playerUIDs?.length || 0} players — click name to rename</p>
                  </div>

                  <button onClick={() => toggleTeamExpanded(team.id)} style={styles.viewBtn}>
                    {expandedTeams[team.id] ? "Hide players" : "View players"}
                  </button>
                  <button onClick={() => handleDeleteTeam(team.id)} style={styles.deleteBtn}>Delete team</button>
                </div>

                {/* Add Player to Team */}
                <div style={styles.addPlayerRow}>
                  <select style={styles.input} onChange={(e) => { if(e.target.value) handleAddPlayerToTeam(team.id, e.target.value); e.target.value=""; }}>
                    <option value="">+ Add player to team</option>
                    {players.filter(p => !team.playerUIDs?.includes(p.uid)).map(p => (
                      <option key={p.uid} value={p.uid}>{p.name}</option>
                    ))}
                  </select>
                </div>

                {/* Players in Team */}
                {expandedTeams[team.id] && (
                <div style={styles.teamPlayersList}>
                  {!team.playerUIDs?.length ? (
                    <p style={{color:"#94a3b8", textAlign:"center", padding:"20px"}}>No players yet. Add players above.</p>
                  ) : (
                    team.playerUIDs.map((uid, index) => {
                      const p = getPlayer(uid);
                      if (!p) return null;
                      const isCaptain = index === 0;
                      return (
                        <div key={uid} style={{...styles.teamPlayerCard, ...(isCaptain ? {borderColor:"#f97316", background:"#fff7ed"} : {})}}>
                          <div style={styles.playerCell}>
                            {p.photoURL ? <img src={p.photoURL} alt={p.name} style={styles.miniPhoto} /> : <div style={styles.miniAvatar}>{p.name?.charAt(0).toUpperCase()}</div>}
                            <div>
                              <p style={{...styles.playerName, margin:"0 0 2px"}}>{p.name} {isCaptain && <span style={styles.captainTag}>Captain</span>}</p>
                              <p style={{color:"#94a3b8", fontSize:"12px", margin:"0"}}>{p.roles?.join(", ") || "No roles set"}</p>
                            </div>
                          </div>
                          <button onClick={() => handleRemovePlayerFromTeam(team.id, uid)} style={styles.removeBtn}>Remove</button>
                        </div>
                      );
                    })
                  )}
                </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Announcements Tab */}
        {activeTab === "announcements" && (
          <div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Post new announcement</h3>
              <form onSubmit={handleAddAnnouncement} style={styles.form}>
                <div style={styles.formGrid}>
                  <div><label style={styles.label}>Title</label><input style={styles.input} type="text" placeholder="Match rescheduled" value={announcementForm.title} onChange={e => setAnnouncementForm({...announcementForm, title:e.target.value})} required /></div>
                  <div><label style={styles.label}>Type</label>
                    <select style={styles.input} value={announcementForm.type} onChange={e => setAnnouncementForm({...announcementForm, type:e.target.value})}>
                      <option value="general">General</option>
                      <option value="urgent">Urgent</option>
                      <option value="match">Match update</option>
                    </select>
                  </div>
                </div>
                <div><label style={styles.label}>Message</label><textarea style={{...styles.input, height:"100px", resize:"vertical"}} placeholder="Write the announcement..." value={announcementForm.message} onChange={e => setAnnouncementForm({...announcementForm, message:e.target.value})} required /></div>
                <button type="submit" style={styles.submitBtn}>Post announcement</button>
              </form>
            </div>

            <div style={{...styles.card, marginTop:"16px"}}>
              <h3 style={styles.cardTitle}>All announcements</h3>
              {!announcements.length ? (
                <p style={{color:"#94a3b8"}}>No announcements yet.</p>
              ) : (
                [...announcements].sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(a => (
                  <div key={a.id} style={styles.announcementCard}>
                    <div style={{display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:"10px"}}>
                      <div>
                        <p style={{margin:"0 0 4px", fontWeight:"700", color:"#0f172a"}}>
                          {a.title}{" "}
                          <span style={{...styles.statusBadge, background: a.type==="urgent" ? "rgba(239,68,68,0.15)" : a.type==="match" ? "rgba(59,130,246,0.15)" : "rgba(148,163,184,0.15)", color: a.type==="urgent" ? "#dc2626" : a.type==="match" ? "#2563eb" : "#64748b"}}>
                            {a.type}
                          </span>
                        </p>
                        <p style={{margin:"0", color:"#374151", fontSize:"13px"}}>{a.message}</p>
                      </div>
                      <button onClick={() => handleDeleteAnnouncement(a.id)} style={styles.deleteBtn}>Delete</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
        {/* Schedule Tab */}
        {activeTab === "schedule" && (
          <div>
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Add new match</h3>
              <form onSubmit={handleAddMatch} style={styles.form}>
                <div style={styles.formGrid}>
                  <div><label style={styles.label}>Team 1</label>
                    <select style={styles.input} value={matchForm.team1Id} onChange={e => setMatchForm({...matchForm, team1Id:e.target.value})} required>
                      <option value="">Select team</option>
                      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div><label style={styles.label}>Team 2</label>
                    <select style={styles.input} value={matchForm.team2Id} onChange={e => setMatchForm({...matchForm, team2Id:e.target.value})} required>
                      <option value="">Select team</option>
                      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div><label style={styles.label}>Date</label><input style={styles.input} type="date" value={matchForm.date} onChange={e => setMatchForm({...matchForm, date:e.target.value})} required /></div>
                  <div><label style={styles.label}>Time</label><input style={styles.input} type="time" value={matchForm.time} onChange={e => setMatchForm({...matchForm, time:e.target.value})} required /></div>
                  <div><label style={styles.label}>Venue</label><input style={styles.input} type="text" placeholder="Wankhede Stadium" value={matchForm.venue} onChange={e => setMatchForm({...matchForm, venue:e.target.value})} required /></div>
                  <div><label style={styles.label}>Status</label>
                    <select style={styles.input} value={matchForm.status} onChange={e => setMatchForm({...matchForm, status:e.target.value})}>
                      <option value="upcoming">Upcoming</option>
                      <option value="live">Live</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>
                <button type="submit" style={styles.submitBtn}>Add match</button>
              </form>
            </div>

            <div style={{...styles.card, marginTop:"16px"}}>
              <h3 style={styles.cardTitle}>Create a series</h3>
              <form onSubmit={handleAddSeries} style={styles.form}>
                <div style={styles.formGrid}>
                  <div><label style={styles.label}>Series name</label>
                    <input style={styles.input} type="text" placeholder="e.g. India vs Australia 2026" value={seriesForm.name} onChange={e => setSeriesForm({...seriesForm, name:e.target.value})} required />
                  </div>
                  <div><label style={styles.label}>Team 1</label>
                    <select style={styles.input} value={seriesForm.team1Id} onChange={e => setSeriesForm({...seriesForm, team1Id:e.target.value})} required>
                      <option value="">Select team</option>
                      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div><label style={styles.label}>Team 2</label>
                    <select style={styles.input} value={seriesForm.team2Id} onChange={e => setSeriesForm({...seriesForm, team2Id:e.target.value})} required>
                      <option value="">Select team</option>
                      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <div><label style={styles.label}>Number of matches</label>
                    <select style={styles.input} value={seriesForm.numberOfMatches} onChange={e => setSeriesForm({...seriesForm, numberOfMatches:e.target.value})}>
                      <option value={3}>3 matches</option>
                      <option value={5}>5 matches</option>
                    </select>
                  </div>
                </div>
                <button type="submit" style={styles.submitBtn}>Create series</button>
              </form>
            </div>

            {seriesList.length > 0 && (
              <div style={{...styles.card, marginTop:"16px"}}>
                <h3 style={styles.cardTitle}>Series</h3>
                {seriesList.map(s => {
                  const seriesMatches = matches.filter(m => m.seriesId === s.id).sort((a,b) => (a.seriesMatchNumber||0) - (b.seriesMatchNumber||0));
                  const team1 = teams.find(t => t.id === s.team1Id);
                  const team2 = teams.find(t => t.id === s.team2Id);
                  return (
                    <div key={s.id} style={{marginBottom:"20px"}}>
                      <p style={styles.playerName}>{s.name} — {team1?.name || "?"} vs {team2?.name || "?"} ({s.numberOfMatches} matches)</p>
                      <div style={styles.tableWrap}>
                        <table style={styles.table}>
                          <thead>
                            <tr style={styles.thead}>
                              <th style={styles.th}>#</th>
                              <th style={styles.th}>Date</th>
                              <th style={styles.th}>Time</th>
                              <th style={styles.th}>Venue</th>
                              <th style={styles.th}>Status</th>
                              <th style={styles.th}>Scoring</th>
                              <th style={styles.th}>Result</th>
                            </tr>
                          </thead>
                          <tbody>
                            {seriesMatches.map(m => (
                              <tr key={m.id} style={styles.tr}>
                                <td style={styles.td}>{m.seriesMatchNumber}</td>
                                <td style={styles.td}>
                                  <input style={{...styles.input, padding:"5px 8px", fontSize:"12px"}} type="date" defaultValue={m.date} onBlur={(e) => handleUpdateMatchField(m.id, "date", e.target.value)} />
                                </td>
                                <td style={styles.td}>
                                  <input style={{...styles.input, padding:"5px 8px", fontSize:"12px"}} type="time" defaultValue={m.time} onBlur={(e) => handleUpdateMatchField(m.id, "time", e.target.value)} />
                                </td>
                                <td style={styles.td}>
                                  <input style={{...styles.input, padding:"5px 8px", fontSize:"12px"}} type="text" placeholder="Venue" defaultValue={m.venue} onBlur={(e) => handleUpdateMatchField(m.id, "venue", e.target.value)} />
                                </td>
                                <td style={styles.td}>
                                  <select style={{...styles.input, padding:"5px 8px", fontSize:"12px"}} value={m.status} onChange={(e) => handleSetMatchStatus(m.id, e.target.value)}>
                                    <option value="upcoming">Upcoming</option>
                                    <option value="live">Live</option>
                                    <option value="completed">Completed</option>
                                  </select>
                                </td>
                                <td style={styles.td}>
                                  <button onClick={() => handleToggleMatchLock(m.id, !m.locked)} style={m.locked ? styles.lockedToggleBtn : styles.openToggleBtn}>
                                    {m.locked ? "🔒 Locked" : "🔓 Open"}
                                  </button>
                                </td>
                                <td style={styles.td}>
                                  <input style={{...styles.input, padding:"5px 8px", fontSize:"12px", minWidth:"140px"}} type="text" placeholder="e.g. Mumbai won by 20 runs" defaultValue={m.result} onBlur={(e) => handleSetMatchResult(m.id, e.target.value)} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={{...styles.card, marginTop:"16px"}}>
              <h3 style={styles.cardTitle}>All matches</h3>
              <p style={styles.emptyNote}>Series matches are managed above, in the Series section.</p>
              <div style={styles.tableWrap}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thead}>
                      <th style={styles.th}>Match</th>
                      <th style={styles.th}>Date</th>
                      <th style={styles.th}>Venue</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Scoring</th>
                      <th style={styles.th}>Result</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matches.filter(m => !m.seriesId).map(m => {
                      const team1 = teams.find(t => t.id === m.team1Id);
                      const team2 = teams.find(t => t.id === m.team2Id);
                      return (
                        <tr key={m.id} style={styles.tr}>
                          <td style={styles.td}><span style={styles.playerName}>{team1?.name || "?"} vs {team2?.name || "?"}</span></td>
                          <td style={styles.td}>{m.date} {m.time}</td>
                          <td style={styles.td}>{m.venue}</td>
                          <td style={styles.td}>
                            <select
                              style={{...styles.input, padding:"5px 8px", fontSize:"12px"}}
                              value={m.status}
                              onChange={(e) => handleSetMatchStatus(m.id, e.target.value)}
                            >
                              <option value="upcoming">Upcoming</option>
                              <option value="live">Live</option>
                              <option value="completed">Completed</option>
                            </select>
                          </td>
                          <td style={styles.td}>
                            <button
                              onClick={() => handleToggleMatchLock(m.id, !m.locked)}
                              style={m.locked ? styles.lockedToggleBtn : styles.openToggleBtn}
                            >
                              {m.locked ? "🔒 Locked" : "🔓 Open"}
                            </button>
                          </td>
                          <td style={styles.td}>
                            <input
                              style={{...styles.input, padding:"5px 8px", fontSize:"12px", minWidth:"140px"}}
                              type="text"
                              placeholder="e.g. Mumbai won by 20 runs"
                              defaultValue={m.result}
                              onBlur={(e) => handleSetMatchResult(m.id, e.target.value)}
                            />
                          </td>
                          <td style={styles.td}>
                            <div style={{display:"flex", gap:"6px", flexWrap:"wrap"}}>
                              <button onClick={() => setSelectedMatch(selectedMatch?.id===m.id ? null : m)} style={styles.viewBtn}>{selectedMatch?.id===m.id ? "Hide" : "Playing XI"}</button>
                              <button onClick={() => handleDeleteMatch(m.id)} style={styles.deleteBtn}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedMatch && (
              <div style={{...styles.card, marginTop:"16px"}}>
                <h3 style={styles.cardTitle}>Playing XI</h3>
                <div style={styles.formGrid}>
                  {[
                    { team: teams.find(t => t.id === selectedMatch.team1Id), field:"team1PlayingXI" },
                    { team: teams.find(t => t.id === selectedMatch.team2Id), field:"team2PlayingXI" },
                  ].map(({team, field}) => (
                    <div key={field}>
                      <p style={{fontWeight:"700", color:"#0f172a", margin:"0 0 10px"}}>{team?.name || "Team"}</p>
                      {!team?.playerUIDs?.length ? (
                        <p style={{color:"#94a3b8", fontSize:"13px"}}>This team has no players yet.</p>
                      ) : (
                        <div style={{display:"flex", flexDirection:"column", gap:"6px"}}>
                          {team.playerUIDs.map(uid => {
                            const p = getPlayer(uid);
                            if (!p) return null;
                            const checked = (selectedMatch[field] || []).includes(uid);
                            return (
                              <label key={uid} style={{...styles.roleCheck, justifyContent:"flex-start"}}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleTogglePlayingXI(selectedMatch.id, field, uid)}
                                />
                                {p.name}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {/* Leaderboard Tab */}
        {activeTab === "leaderboard" && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Team leaderboard</h3>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr style={styles.thead}>
                    <th style={styles.th}>Team</th>
                    <th style={styles.th}>Played</th>
                    <th style={styles.th}>Won</th>
                    <th style={styles.th}>Lost</th>
                    <th style={styles.th}>Points</th>
                  </tr>
                </thead>
                <tbody>
                  {teams.map(team => {
                    const stats = getLeaderboardForTeam(team.id);
                    return (
                      <tr key={team.id} style={styles.tr}>
                        <td style={styles.td}><span style={styles.playerName}>{team.name}</span></td>
                        <td style={styles.td}><input type="number" style={styles.smallNumInput} defaultValue={stats.played} onBlur={(e) => handleUpdateLeaderboardStat(team.id, "played", e.target.value)} /></td>
                        <td style={styles.td}><input type="number" style={styles.smallNumInput} defaultValue={stats.won} onBlur={(e) => handleUpdateLeaderboardStat(team.id, "won", e.target.value)} /></td>
                        <td style={styles.td}><input type="number" style={styles.smallNumInput} defaultValue={stats.lost} onBlur={(e) => handleUpdateLeaderboardStat(team.id, "lost", e.target.value)} /></td>
                        <td style={styles.td}><input type="number" style={styles.smallNumInput} defaultValue={stats.points} onBlur={(e) => handleUpdateLeaderboardStat(team.id, "points", e.target.value)} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {/* Add Tournament Tab */}
        {activeTab === "add" && (
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Add new tournament</h3>
            <form onSubmit={handleAddTournament} style={styles.form}>
              <div style={styles.formGrid}>
                <div><label style={styles.label}>Tournament name</label><input style={styles.input} type="text" placeholder="Mumbai Cricket Cup" value={form.name} onChange={e => setForm({...form, name:e.target.value})} required /></div>
                <div><label style={styles.label}>Date</label><input style={styles.input} type="date" value={form.date} onChange={e => setForm({...form, date:e.target.value})} required /></div>
                <div><label style={styles.label}>Venue</label><input style={styles.input} type="text" placeholder="Wankhede Stadium" value={form.venue} onChange={e => setForm({...form, venue:e.target.value})} required /></div>
                <div><label style={styles.label}>Entry fee (Rs.)</label><input style={styles.input} type="number" placeholder="500" value={form.fee} onChange={e => setForm({...form, fee:e.target.value})} required /></div>
                <div><label style={styles.label}>Max players</label><input style={styles.input} type="number" placeholder="20" value={form.maxPlayers} onChange={e => setForm({...form, maxPlayers:e.target.value})} required /></div>
                <div><label style={styles.label}>Status</label><select style={styles.input} value={form.status} onChange={e => setForm({...form, status:e.target.value})}><option value="open">Open</option><option value="closed">Closed</option></select></div>
              </div>
              <div><label style={styles.label}>Description</label><textarea style={{...styles.input, height:"100px", resize:"vertical"}} placeholder="Describe the tournament..." value={form.description} onChange={e => setForm({...form, description:e.target.value})} required /></div>
              <button type="submit" style={styles.submitBtn}>Add tournament</button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"1100px", margin:"0 auto" },
  topBar: { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"24px", flexWrap:"wrap", gap:"12px" },
  title: { color:"#0f172a", fontSize:"26px", fontWeight:"700", margin:"0 0 4px" },
  subtitle: { color:"#64748b", fontSize:"14px", margin:"0" },
  adminBadge: { background:"#f97316", color:"white", padding:"6px 16px", borderRadius:"20px", fontSize:"13px", fontWeight:"700" },
  statsGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:"16px", marginBottom:"24px" },
  statCard: { background:"white", borderRadius:"12px", padding:"20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)", textAlign:"center" },
  statIcon: { fontSize:"28px", marginBottom:"8px" },
  statNum: { fontSize:"26px", fontWeight:"700", margin:"0 0 4px" },
  statLabel: { color:"#64748b", fontSize:"13px", margin:"0" },
  successMsg: { background:"#f0fdf4", color:"#16a34a", padding:"12px 16px", borderRadius:"8px", fontSize:"14px", fontWeight:"600", marginBottom:"20px" },
  tabs: { display:"flex", gap:"8px", marginBottom:"20px", flexWrap:"wrap" },
  tab: { padding:"9px 20px", borderRadius:"8px", border:"1.5px solid #e2e8f0", background:"white", cursor:"pointer", fontWeight:"600", fontSize:"13px", color:"#64748b" },
  activeTab: { background:"#0f172a", color:"white", borderColor:"#0f172a" },
  card: { background:"white", borderRadius:"16px", padding:"24px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  cardTitle: { color:"#0f172a", fontSize:"16px", fontWeight:"700", margin:"0 0 20px" },
  tableWrap: { overflowX:"auto" },
  table: { width:"100%", borderCollapse:"collapse", minWidth:"600px" },
  thead: { background:"#0f172a" },
  th: { padding:"12px 16px", textAlign:"left", color:"white", fontSize:"13px", fontWeight:"600" },
  tr: { borderBottom:"1px solid #f1f5f9" },
  td: { padding:"12px 16px", fontSize:"13px", color:"#374151", verticalAlign:"middle" },
  playerCell: { display:"flex", alignItems:"center", gap:"10px" },
  miniPhoto: { width:"36px", height:"36px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e2e8f0" },
  miniAvatar: { width:"36px", height:"36px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"13px", fontWeight:"700", flexShrink:"0" },
  playerName: { fontWeight:"600", color:"#0f172a" },
  roleCheck: { display:"flex", alignItems:"center", gap:"4px", fontSize:"12px", color:"#374151", cursor:"pointer", background:"#f8fafc", padding:"3px 8px", borderRadius:"6px" },
  uploadPhotoBtn: { background:"#0f172a", color:"white", padding:"5px 12px", borderRadius:"6px", fontSize:"12px", fontWeight:"600", cursor:"pointer" },
  statusBadge: { padding:"3px 10px", borderRadius:"10px", fontSize:"12px", fontWeight:"600" },
  viewBtn: { background:"#0f172a", color:"white", border:"none", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"600" },
  toggleBtn: { color:"white", border:"none", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"600" },
  deleteBtn: { background:"#fef2f2", color:"#dc2626", border:"none", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"600" },
  emptyNote: { color:"#94a3b8", fontSize:"12px", marginBottom:"10px" },
  lockedToggleBtn: { background:"#fef2f2", color:"#dc2626", border:"1.5px solid #fecaca", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"700" },
  openToggleBtn: { background:"#f0fdf4", color:"#16a34a", border:"1.5px solid #bbf7d0", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"700" },
  removeBtn: { background:"#fff7ed", color:"#ea580c", border:"none", padding:"6px 12px", borderRadius:"6px", cursor:"pointer", fontSize:"12px", fontWeight:"600" },
  teamAdminHeader: { display:"flex", alignItems:"center", gap:"16px", marginBottom:"16px", flexWrap:"wrap" },
  teamLogoWrap: { display:"flex", flexDirection:"column", alignItems:"center", gap:"6px" },
  teamLogoAdmin: { width:"60px", height:"60px", borderRadius:"50%", objectFit:"cover", border:"2px solid #f97316" },
  teamLogoFallback: { width:"60px", height:"60px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"24px", fontWeight:"700" },
  addPlayerRow: { marginBottom:"16px" },
  teamPlayersList: { display:"flex", flexDirection:"column", gap:"8px" },
  teamPlayerCard: { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px", borderRadius:"10px", border:"1px solid #f1f5f9" },
  captainTag: { background:"#f97316", color:"white", padding:"2px 8px", borderRadius:"10px", fontSize:"11px", fontWeight:"700", marginLeft:"6px" },
  announcementCard: { padding:"14px 16px", borderRadius:"10px", border:"1px solid #f1f5f9", marginBottom:"10px" },
  smallNumInput: { width:"64px", padding:"6px 8px", borderRadius:"6px", border:"1.5px solid #e2e8f0", fontSize:"13px", textAlign:"center", boxSizing:"border-box" },
  form: { display:"flex", flexDirection:"column", gap:"16px" },
  formGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(220px, 1fr))", gap:"16px" },
  label: { display:"block", color:"#374151", fontSize:"13px", fontWeight:"600", marginBottom:"6px" },
  input: { width:"100%", padding:"10px 14px", borderRadius:"8px", border:"1.5px solid #e2e8f0", fontSize:"14px", boxSizing:"border-box", outline:"none" },
  submitBtn: { background:"#f97316", color:"white", border:"none", padding:"12px 32px", borderRadius:"8px", fontSize:"15px", fontWeight:"700", cursor:"pointer", alignSelf:"flex-start" },
};