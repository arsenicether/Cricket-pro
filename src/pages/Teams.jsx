import { useEffect, useState } from "react";
import { db } from "../firebase";
import { collection, getDocs } from "firebase/firestore";
import RoleBadge from "../components/RoleBadge";

export default function Teams() {
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const teamsSnap = await getDocs(collection(db, "teams"));
      const playersSnap = await getDocs(collection(db, "players")).catch(() => ({ docs: [] }));
      setTeams(teamsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setPlayers(playersSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    };
    fetchData();
  }, []);

  const getPlayer = (uid) => players.find(p => p.uid === uid);

  if (loading) return <div style={styles.loading}>Loading teams...</div>;

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h2 style={styles.pageTitle}>Teams</h2>

        {teams.length === 0 ? (
          <div style={styles.empty}>
            <p style={styles.emptyIcon}>🏏</p>
            <p style={styles.emptyTitle}>No teams yet</p>
            <p style={styles.emptySub}>Teams will appear here once admin creates them.</p>
          </div>
        ) : (
          <>
            {/* Match Header - shown when exactly 2 teams */}
            {teams.length === 2 && (
              <div style={styles.matchHeader}>
                <div style={styles.matchTeam}>
                  {teams[0].logoURL ? (
                    <img src={teams[0].logoURL} alt={teams[0].name} style={styles.matchLogo} />
                  ) : (
                    <div style={styles.matchLogoFallback}>{teams[0].name?.charAt(0)}</div>
                  )}
                  <h2 style={styles.matchTeamName}>{teams[0].name}</h2>
                </div>
                <div style={styles.vsBox}>
                  <span style={styles.vs}>VS</span>
                </div>
                <div style={styles.matchTeam}>
                  {teams[1].logoURL ? (
                    <img src={teams[1].logoURL} alt={teams[1].name} style={styles.matchLogo} />
                  ) : (
                    <div style={styles.matchLogoFallback}>{teams[1].name?.charAt(0)}</div>
                  )}
                  <h2 style={styles.matchTeamName}>{teams[1].name}</h2>
                </div>
              </div>
            )}

            {/* Teams Grid */}
            <div style={{...styles.teamsGrid, gridTemplateColumns: teams.length === 1 ? "1fr" : "repeat(auto-fit, minmax(300px, 1fr))"}}>
              {teams.map((team, teamIndex) => (
                <div key={team.id} style={styles.teamCard}>
                  {/* Team Header */}
                  <div style={styles.teamHeader}>
                    {team.logoURL ? (
                      <img src={team.logoURL} alt={team.name} style={styles.teamLogo} />
                    ) : (
                      <div style={styles.teamLogoFallback}>{team.name?.charAt(0)}</div>
                    )}
                    <div>
                      <h3 style={styles.teamName}>{team.name}</h3>
                      <p style={styles.teamCount}>{team.playerUIDs?.length || 0} players</p>
                    </div>
                  </div>

                  {/* Players List */}
                  <div style={styles.playersList}>
                    {team.playerUIDs?.length === 0 ? (
                      <p style={styles.noPlayers}>No players in this team yet.</p>
                    ) : (
                      team.playerUIDs?.map((uid, index) => {
                        const p = getPlayer(uid);
                        if (!p) return null;
                        const isCaptain = index === 0;
                        return (
                          <div key={uid} style={{...styles.playerCard, ...(isCaptain ? styles.captainCard : {})}}>
                            {/* Player Photo */}
                            <div style={styles.playerPhotoWrap}>
                              {p.photoURL ? (
                                <img src={p.photoURL} alt={p.name} style={{...styles.playerPhoto, ...(isCaptain ? styles.captainPhoto : {})}} />
                              ) : (
                                <div style={{...styles.playerPhotoFallback, ...(isCaptain ? styles.captainPhotoFallback : {})}}>
                                  {p.name?.charAt(0).toUpperCase()}
                                </div>
                              )}
                              {isCaptain && <div style={styles.captainTag}>C</div>}
                            </div>

                            {/* Player Info */}
                            <div style={styles.playerInfo}>
                              <p style={{...styles.playerName, ...(isCaptain ? styles.captainName : {})}}>{p.name}</p>
                              {p.roles?.length > 0 && (
                                <div style={styles.rolesRow}>
                                  {p.roles.map(r => <RoleBadge key={r} role={r} />)}
                                </div>
                              )}
                            </div>

                            {isCaptain && <div style={styles.captainBadge}>Captain</div>}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"1100px", margin:"0 auto" },
  loading: { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b", fontSize:"16px" },
  pageTitle: { color:"#0f172a", fontSize:"28px", fontWeight:"700", marginBottom:"28px", textAlign:"center" },
  empty: { textAlign:"center", background:"white", borderRadius:"16px", padding:"60px 20px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  emptyIcon: { fontSize:"48px", marginBottom:"12px" },
  emptyTitle: { color:"#0f172a", fontSize:"18px", fontWeight:"700", margin:"0 0 8px" },
  emptySub: { color:"#64748b", fontSize:"14px", margin:"0" },
  matchHeader: { display:"flex", alignItems:"center", justifyContent:"center", gap:"24px", background:"#0f172a", borderRadius:"20px", padding:"32px 24px", marginBottom:"32px", flexWrap:"wrap" },
  matchTeam: { display:"flex", flexDirection:"column", alignItems:"center", gap:"12px" },
  matchLogo: { width:"80px", height:"80px", borderRadius:"50%", objectFit:"cover", border:"3px solid #f97316" },
  matchLogoFallback: { width:"80px", height:"80px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"32px", fontWeight:"700" },
  matchTeamName: { color:"white", fontSize:"20px", fontWeight:"700", margin:"0", textAlign:"center" },
  vsBox: { background:"rgba(255,255,255,0.1)", borderRadius:"50%", width:"60px", height:"60px", display:"flex", alignItems:"center", justifyContent:"center" },
  vs: { color:"#f97316", fontSize:"20px", fontWeight:"900" },
  teamsGrid: { display:"grid", gap:"24px" },
  teamCard: { background:"white", borderRadius:"16px", overflow:"hidden", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  teamHeader: { background:"#0f172a", padding:"20px 24px", display:"flex", alignItems:"center", gap:"16px" },
  teamLogo: { width:"56px", height:"56px", borderRadius:"50%", objectFit:"cover", border:"2px solid #f97316" },
  teamLogoFallback: { width:"56px", height:"56px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"24px", fontWeight:"700", flexShrink:"0" },
  teamName: { color:"white", fontSize:"18px", fontWeight:"700", margin:"0 0 4px" },
  teamCount: { color:"#94a3b8", fontSize:"13px", margin:"0" },
  playersList: { padding:"16px" },
  noPlayers: { color:"#94a3b8", textAlign:"center", padding:"20px" },
  playerCard: { display:"flex", alignItems:"center", gap:"12px", padding:"12px", borderRadius:"10px", marginBottom:"8px", border:"1px solid #f1f5f9", transition:"background 0.2s" },
  captainCard: { background:"linear-gradient(135deg, #fff7ed, #fef3c7)", border:"1.5px solid #f97316" },
  playerPhotoWrap: { position:"relative", flexShrink:"0" },
  playerPhoto: { width:"44px", height:"44px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e2e8f0" },
  captainPhoto: { width:"56px", height:"56px", border:"2px solid #f97316" },
  playerPhotoFallback: { width:"44px", height:"44px", borderRadius:"50%", background:"#94a3b8", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"16px", fontWeight:"700" },
  captainPhotoFallback: { width:"56px", height:"56px", background:"#f97316", fontSize:"20px" },
  captainTag: { position:"absolute", bottom:"-4px", right:"-4px", background:"#dc2626", color:"white", width:"20px", height:"20px", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"11px", fontWeight:"900", border:"2px solid white" },
  playerInfo: { flex:"1" },
  playerName: { color:"#0f172a", fontSize:"14px", fontWeight:"600", margin:"0 0 6px" },
  captainName: { fontSize:"16px", fontWeight:"700" },
  rolesRow: { display:"flex", gap:"6px", flexWrap:"wrap" },
  captainBadge: { background:"#f97316", color:"white", padding:"4px 10px", borderRadius:"20px", fontSize:"11px", fontWeight:"700", flexShrink:"0" },
};