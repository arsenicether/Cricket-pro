import { useEffect, useState, useRef } from "react";
import { db } from "../firebase";
import { collection, getDocs, query, orderBy, onSnapshot } from "firebase/firestore";
import { buildCommentaryFeed, buildFinalCommentary, createCommentaryReader } from "../commentaryEngine";

const EMPTY_BALLS = [];

export default function LiveMatch() {
  const [matches, setMatches] = useState([]);
  const [seriesList, setSeriesList] = useState([]);
  const [selectedSeries, setSelectedSeries] = useState(null);
  const [teams, setTeams] = useState({});
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [inningsList, setInningsList] = useState([]);
  const [ballsByInnings, setBallsByInnings] = useState({});
  const [showOverHistory, setShowOverHistory] = useState(false);
  const [showScorecard, setShowScorecard] = useState(false);
  const [commentary, setCommentary] = useState([]);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceIdx, setSelectedVoiceIdx] = useState("");
  const [isReading, setIsReading] = useState(false);
   const [isMuted, setIsMuted] = useState(false);
  const readerRef = useRef(null);
  const spokenCountRef = useRef(0);
  const hasStartedReadingRef = useRef(false);
  const [seriesAwards, setSeriesAwards] = useState(null);
  const [seriesAwardsLoading, setSeriesAwardsLoading] = useState(false);

  useEffect(() => {
    const computeSeriesAwards = async () => {
      if (!selectedSeries) { setSeriesAwards(null); return; }
      const seriesMatches = matches.filter(m => m.seriesId === selectedSeries.id);
      const allDone = seriesMatches.length > 0 && seriesMatches.every(m => m.status === "completed");
      if (!allDone) { setSeriesAwards(null); return; }
      setSeriesAwardsLoading(true);
      const battingTotals = {};
      const bowlingTotals = {};
      const bowlerWicketTypes = ["Bowled", "Caught", "LBW", "Stumped", "Hit Wicket"];
      for (const m of seriesMatches) {
        const inningsSnap = await getDocs(collection(db, "matches", m.id, "innings"));
        for (const inn of inningsSnap.docs) {
          const ballsSnap = await getDocs(collection(db, "matches", m.id, "innings", inn.id, "balls"));
          ballsSnap.docs.forEach(bd => {
            const b = bd.data();
            if (b.batsman) {
              if (!battingTotals[b.batsman]) battingTotals[b.batsman] = { runs: 0, balls: 0 };
              battingTotals[b.batsman].runs += b.batRuns || 0;
              if (!b.extras?.wide && !b.extras?.noBall) battingTotals[b.batsman].balls += 1;
            }
            if (b.bowler) {
              if (!bowlingTotals[b.bowler]) bowlingTotals[b.bowler] = { legalBalls: 0, runsConceded: 0, wickets: 0 };
              const isLegal = !b.extras?.wide && !b.extras?.noBall;
              if (isLegal) bowlingTotals[b.bowler].legalBalls += 1;
              bowlingTotals[b.bowler].runsConceded += (b.totalRuns || 0) - (b.extras?.bye || 0) - (b.extras?.legBye || 0);
              if (b.isWicket && bowlerWicketTypes.includes(b.wicketType)) bowlingTotals[b.bowler].wickets += 1;
            }
          });
        }
      }
      let bestBatsman = null;
      Object.entries(battingTotals).forEach(([uid, t]) => {
        if (!bestBatsman || t.runs > bestBatsman.runs) bestBatsman = { uid, ...t };
      });
      let bestBowler = null;
      Object.entries(bowlingTotals).forEach(([uid, t]) => {
        const economy = t.legalBalls > 0 ? t.runsConceded / (t.legalBalls / 6) : 999;
        if (!bestBowler || t.wickets > bestBowler.wickets || (t.wickets === bestBowler.wickets && economy < bestBowler.economy)) {
          bestBowler = { uid, ...t, economy };
        }
      });
      let playerOfSeries = null;
      const allUids = new Set([...Object.keys(battingTotals), ...Object.keys(bowlingTotals)]);
      allUids.forEach(uid => {
        const runs = battingTotals[uid]?.runs || 0;
        const wickets = bowlingTotals[uid]?.wickets || 0;
        const score = runs + wickets * 20;
        if (!playerOfSeries || score > playerOfSeries.score) playerOfSeries = { uid, runs, wickets, score };
      });
      setSeriesAwards({ bestBatsman, bestBowler, playerOfSeries });
      setSeriesAwardsLoading(false);
    };
    computeSeriesAwards();
  }, [selectedSeries, matches]);

  useEffect(() => {
    readerRef.current = createCommentaryReader();
    const loadVoices = () => setVoices(window.speechSynthesis.getVoices());
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      readerRef.current?.clear();
    };
  }, []);

  

  useEffect(() => {
    const fetchData = async () => {
      try {
        const teamsSnap = await getDocs(collection(db, "teams"));
        const teamsMap = {};
        teamsSnap.docs.forEach(d => { teamsMap[d.id] = { id: d.id, ...d.data() }; });
        setTeams(teamsMap);

        const playersSnap = await getDocs(collection(db, "players")).catch(() => ({ docs: [] }));
        setPlayers(playersSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        const matchSnap = await getDocs(collection(db, "matches"));
        setMatches(matchSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        const seriesSnap = await getDocs(collection(db, "series"));
        setSeriesList(seriesSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Live Matches page failed to load:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!selectedMatch) { setInningsList([]); setBallsByInnings({}); setShowScorecard(false); return; }
    const q = query(collection(db, "matches", selectedMatch.id, "innings"), orderBy("inningsNumber", "asc"));
    const unsub = onSnapshot(q, snap => {
      setInningsList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [selectedMatch]);

  const currentInnings = inningsList.length > 0 ? inningsList[inningsList.length - 1] : null;
  const previousInnings = inningsList.length > 1 ? inningsList[0] : null;
  const currentBalls = currentInnings ? (ballsByInnings[currentInnings.id] || EMPTY_BALLS) : EMPTY_BALLS;

  useEffect(() => {
    readerRef.current?.clear();
    spokenCountRef.current = 0;
    hasStartedReadingRef.current = false;
    setIsReading(false);
  }, [selectedMatch?.id, currentInnings?.id]);

  // Live updates for the innings currently being scored
  useEffect(() => {
    if (!selectedMatch || !currentInnings) return;
    const q = query(collection(db, "matches", selectedMatch.id, "innings", currentInnings.id, "balls"), orderBy("timestamp", "asc"));
    const unsub = onSnapshot(q, snap => {
      setBallsByInnings(prev => ({ ...prev, [currentInnings.id]: snap.docs.map(d => ({ id: d.id, ...d.data() })) }));
    });
    return () => unsub();
  }, [selectedMatch, currentInnings?.id]);

  // One-time fetch for the finished 1st innings (it won't change anymore)
  useEffect(() => {
    const fetchPreviousBalls = async () => {
      if (!selectedMatch || !previousInnings || ballsByInnings[previousInnings.id]) return;
      const q = query(collection(db, "matches", selectedMatch.id, "innings", previousInnings.id, "balls"), orderBy("timestamp", "asc"));
      const snap = await getDocs(q);
      setBallsByInnings(prev => ({ ...prev, [previousInnings.id]: snap.docs.map(d => ({ id: d.id, ...d.data() })) }));
    };
    fetchPreviousBalls();
  }, [selectedMatch, previousInnings?.id]);

  useEffect(() => {
    if (!currentInnings) { setCommentary([]); return; }
    const isMatchDecidingInnings = currentInnings.target && currentInnings.completed && !currentInnings.abandoned;
    let feed = buildCommentaryFeed(currentBalls, { getPlayerName, isMatchDecidingInnings });
    if (currentInnings.completed && !currentInnings.abandoned) {
      const final = buildFinalCommentary({
        inningsNumber: currentInnings.inningsNumber,
        resultText: currentInnings.target ? getMatchResultText() : "",
        startPersonaIndex: feed.length,
      });
      if (final) feed = [...feed, final];
    }
    setCommentary(feed);
  }, [currentBalls, currentInnings?.completed, currentInnings?.abandoned]);

  useEffect(() => {
    if (!isReading || isMuted) return;
    const newOnes = commentary.slice(spokenCountRef.current);
    spokenCountRef.current = commentary.length;
    newOnes.forEach(c => readerRef.current?.enqueue(c.text));
  }, [commentary, isReading, isMuted]);

  const handleTogglePlay = () => {
    if (!isReading) {
      if (!hasStartedReadingRef.current) {
        spokenCountRef.current = commentary.length;
        hasStartedReadingRef.current = true;
      }
      readerRef.current?.play();
      setIsReading(true);
      setIsMuted(false);
    } else {
      readerRef.current?.pause();
      setIsReading(false);
    }
  };

  const handleToggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
    } else {
      readerRef.current?.mute();
      setIsMuted(true);
      setIsReading(false);
    }
  };

  const handleVoiceChange = (idx) => {
    setSelectedVoiceIdx(idx);
    if (voices[idx]) readerRef.current?.setVoice(voices[idx]);
  };

  const getTeamName = (id) => teams[id]?.name || "TBD";
  const getPlayerName = (uid) => players.find(p => p.uid === uid)?.name || "Unknown";
  const getPlayer = (uid) => players.find(p => p.uid === uid);
  const getTeamPlayers = (teamId) => {
    const team = teams[teamId];
    if (!team?.playerUIDs) return [];
    return team.playerUIDs.map(uid => players.find(p => p.uid === uid)).filter(Boolean);
  };
  const getAllOutThreshold = (teamId, isSuperOver) => {
    if (isSuperOver) return 2;
    const squadSize = getTeamPlayers(teamId).length;
    return squadSize > 1 ? squadSize - 1 : 1;
  };

  // ---- Scorecard helpers ----
  const getBattingOrder = (ballsForInnings) => {
    const order = [], seen = new Set();
    ballsForInnings.forEach(b => { if (b.batsman && !seen.has(b.batsman)) { seen.add(b.batsman); order.push(b.batsman); } });
    return order;
  };
  const getBowlerOrder = (ballsForInnings) => {
    const order = [], seen = new Set();
    ballsForInnings.forEach(b => { if (b.bowler && !b.extras?.penalty && !seen.has(b.bowler)) { seen.add(b.bowler); order.push(b.bowler); } });
    return order;
  };
  const formatDismissal = (b) => {
    const bowlerName = getPlayerName(b.bowler);
    const fielderName = b.fielder ? getPlayerName(b.fielder) : "";
    switch (b.wicketType) {
      case "Bowled": return `b ${bowlerName}`;
      case "Caught": return `c ${fielderName} b ${bowlerName}`;
      case "LBW": return `lbw b ${bowlerName}`;
      case "Run Out": return `run out (${fielderName})`;
      case "Stumped": return `st b ${bowlerName}`;
      case "Hit Wicket": return `hit wicket b ${bowlerName}`;
      case "Retired Out": return "retired out";
      case "Retired Hurt": return "retired hurt";
      case "Timed Out": return "timed out";
      case "Obstructing the Field": return "obstructing the field";
      default: return b.wicketType || "out";
    }
  };
  const getBattingRow = (uid, ballsForInnings) => {
    const faced = ballsForInnings.filter(b => b.batsman === uid);
    const legalBalls = faced.filter(b => !b.extras?.wide && !b.extras?.noBall);
    const runs = faced.reduce((sum, b) => sum + b.batRuns, 0);
    const fours = faced.filter(b => b.batRuns === 4).length;
    const sixes = faced.filter(b => b.batRuns === 6).length;
    const strikeRate = legalBalls.length > 0 ? ((runs / legalBalls.length) * 100).toFixed(1) : "0.0";
    const dismissalBalls = ballsForInnings.filter(b => (b.isWicket || b.isRetiredHurt) && b.outPlayerUid === uid);
    const dismissalBall = dismissalBalls[dismissalBalls.length - 1];
    const howOut = dismissalBall ? formatDismissal(dismissalBall) : "not out";
    return { runs, balls: legalBalls.length, fours, sixes, strikeRate, howOut };
  };
  const getBowlingStats = (uid, ballsForInnings) => {
    const bowled = ballsForInnings.filter(b => b.bowler === uid && !b.extras?.penalty);
    const legalBalls = bowled.filter(b => !b.extras?.wide && !b.extras?.noBall);
    const runsConceded = bowled.reduce((sum, b) => sum + b.totalRuns - (b.extras?.bye || 0) - (b.extras?.legBye || 0), 0);
    const bowlerWicketTypes = ["Bowled", "Caught", "LBW", "Stumped", "Hit Wicket"];
    const wickets = bowled.filter(b => b.isWicket && bowlerWicketTypes.includes(b.wicketType)).length;
    const oversBowled = `${Math.floor(legalBalls.length / 6)}.${legalBalls.length % 6}`;
    const economy = legalBalls.length > 0 ? (runsConceded / (legalBalls.length / 6)).toFixed(2) : "0.00";
    return { oversBowled, runsConceded, wickets, economy };
  };
  const getFallOfWickets = (ballsForInnings) => {
    let cumulativeRuns = 0;
    const fow = [];
    const sorted = [...ballsForInnings].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    sorted.forEach(b => {
      cumulativeRuns += b.totalRuns;
      if (b.isWicket) fow.push({ wicketNumber: fow.length + 1, score: cumulativeRuns, over: `${b.over}.${b.ballNumber}`, batsman: b.outPlayerUid });
    });
    return fow;
  };

  const getMatchResultText = () => {
    if (!currentInnings || !currentInnings.target) return "";
    const battingName = getTeamName(currentInnings.battingTeamId);
    const bowlingName = getTeamName(currentInnings.bowlingTeamId);
    if (currentInnings.runs >= currentInnings.target) {
      const wicketsLeft = getAllOutThreshold(currentInnings.battingTeamId, currentInnings.isSuperOver) - currentInnings.wickets;
      return `${battingName} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
    }
    if (currentInnings.runs === currentInnings.target - 1) return "Match Tied";
    const runMargin = (currentInnings.target - 1) - currentInnings.runs;
    return `${bowlingName} won by ${runMargin} run${runMargin === 1 ? "" : "s"}`;
  };
  const getMatchMVPs = () => {
    const allBalls = inningsList.flatMap(inn => ballsByInnings[inn.id] || []);
    const battingUids = new Set();
    const bowlingUids = new Set();
    allBalls.forEach(b => {
      if (b.batsman) battingUids.add(b.batsman);
      if (b.bowler && !b.extras?.penalty) bowlingUids.add(b.bowler);
    });

    let bestBatsman = null;
    battingUids.forEach(uid => {
      const row = getBattingRow(uid, allBalls);
      if (!bestBatsman || row.runs > bestBatsman.runs || (row.runs === bestBatsman.runs && parseFloat(row.strikeRate) > parseFloat(bestBatsman.strikeRate))) {
        bestBatsman = { uid, ...row };
      }
    });

    let bestBowler = null;
    bowlingUids.forEach(uid => {
      const row = getBowlingStats(uid, allBalls);
      if (!bestBowler || row.wickets > bestBowler.wickets || (row.wickets === bestBowler.wickets && parseFloat(row.economy) < parseFloat(bestBowler.economy))) {
        bestBowler = { uid, ...row };
      }
    });

    return { bestBatsman, bestBowler };
  };
  const getBallLabel = (b) => {
    if (b.isRetiredHurt) return "RH";
    if (b.isWicket) return "W";
    if (b.extras?.penalty) return `P${b.totalRuns}`;
    if (b.extras?.wide) return b.totalRuns > 1 ? `wd+${b.totalRuns - 1}` : "wd";
    if (b.extras?.noBall) return b.totalRuns > 1 ? `nb+${b.totalRuns - 1}` : "nb";
    if (b.extras?.bye) return `b${b.totalRuns}`;
    if (b.extras?.legBye) return `lb${b.totalRuns}`;
    if (b.isZoneRun) return `${b.totalRuns}D`;
    if (b.extras?.overthrow) return `${b.totalRuns - b.extras.overthrow}+OT${b.extras.overthrow}`;
    return `${b.totalRuns}`;
  };
  const getOversBreakdown = (ballsForInnings, currentOverNumber) => {
    const grouped = {};
    ballsForInnings.forEach(b => {
      if (!grouped[b.over]) grouped[b.over] = [];
      grouped[b.over].push(b);
    });
    return Object.keys(grouped).map(Number).sort((a, b) => a - b).map(overNum => {
      const overBalls = [...grouped[overNum]].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
      return {
        overNumber: overNum,
        balls: overBalls,
        runs: overBalls.reduce((sum, b) => sum + b.totalRuns, 0),
        wickets: overBalls.filter(b => b.isWicket).length,
        isCurrent: overNum === currentOverNumber,
      };
    });
  };

  if (loading) return <div style={styles.loading}>Loading matches...</div>;

  if (selectedMatch) {
    const currentOverBalls = currentInnings ? currentBalls.filter(b => b.over === currentInnings.overs) : [];

    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <button onClick={() => setSelectedMatch(null)} style={styles.backBtn}>
            {selectedSeries ? `← Back to ${selectedSeries.name}` : "← Back to all matches"}
          </button>

          <div style={styles.card}>
            <h2 style={styles.title}>{getTeamName(selectedMatch.team1Id)} vs {getTeamName(selectedMatch.team2Id)}</h2>
            <p style={styles.subtitle}>{selectedMatch.date} {selectedMatch.time ? `• ${selectedMatch.time}` : ""} {selectedMatch.venue ? `• ${selectedMatch.venue}` : ""}</p>

            {!currentInnings ? (
              <p style={styles.placeholderText}>This match hasn't started yet — check back soon!</p>
            ) : (
              <div>
                {previousInnings && (
                  <p style={styles.prevInningsLine}>
                    {getTeamName(previousInnings.battingTeamId)} 1st innings: {previousInnings.runs}/{previousInnings.wickets} ({previousInnings.overs}.{previousInnings.ballsThisOver} ov)
                  </p>
                )}

                <div style={styles.scoreBox}>
                  <p style={styles.liveTag}>{currentInnings.paused ? "⏸ PAUSED" : "🔴 LIVE"}</p>
                  <p style={styles.scoreNum}>{currentInnings.runs}/{currentInnings.wickets}</p>
                  <p style={styles.oversText}>{currentInnings.overs}.{currentInnings.ballsThisOver} overs — {getTeamName(currentInnings.battingTeamId)} batting</p>
                  {currentInnings.target && (
                    <p style={styles.oversText}>
                      Target: {currentInnings.target} {currentInnings.runs < currentInnings.target ? `— need ${currentInnings.target - currentInnings.runs} more` : "— target reached!"}
                    </p>
                  )}
                </div>

                <div style={styles.commentaryBox}>
                  <div style={styles.commentaryHeader}>
                    <h3 style={styles.commentaryTitle}>🎙 Live Commentary</h3>
                    <div style={styles.commentaryControls}>
                      <button onClick={handleTogglePlay} style={styles.commentaryBtn}>
                        {isReading ? "⏸ Pause" : "▶ Play"}
                      </button>
                      <button onClick={handleToggleMute} style={styles.commentaryBtn}>
                        {isMuted ? "🔇 Unmute" : "🔊 Mute"}
                      </button>
                      {voices.length > 0 && (
                        <select value={selectedVoiceIdx} onChange={e => handleVoiceChange(e.target.value)} style={styles.commentaryVoiceSelect}>
                          <option value="">Default voice</option>
                          {voices.map((v, i) => (
                            <option key={i} value={i}>{v.name} ({v.lang})</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                  <div style={styles.commentaryFeed}>
                    {commentary.length === 0 ? (
                      <p style={styles.placeholderText}>Commentary will appear here as the match happens.</p>
                    ) : (
                      [...commentary].reverse().map(c => (
                        <p key={c.id} style={c.persona === "energetic" ? styles.commentaryLineEnergetic : styles.commentaryLineExpert}>
                          <strong>{c.persona === "energetic" ? "🔥 " : "🧠 "}</strong>{c.text}
                        </p>
                      ))
                    )}
                  </div>
                </div>

                {currentInnings.completed ? (
                  <div style={styles.resultBox}>
                    {currentInnings.abandoned ? (
                      <p style={styles.resultText}>🚫 Match Abandoned</p>
                    ) : !currentInnings.target ? (
                      <p style={styles.resultText}>Innings complete — target for {getTeamName(currentInnings.bowlingTeamId)} is {currentInnings.runs + 1} off {currentInnings.totalOvers} overs.</p>
                    ) : (
                      <p style={styles.resultText}>{getMatchResultText()}</p>
                    )}
                  </div>
                ) : (
                  <>
                    <div style={styles.liveCard}>
                      {[
                        { uid: currentInnings.striker, isStriker: true },
                        { uid: currentInnings.nonStriker, isStriker: false },
                      ].map(({ uid, isStriker }) => {
                        const p = getPlayer(uid);
                        const s = getBattingRow(uid, currentBalls);
                        return (
                          <div key={uid} style={styles.playerRow}>
                            {p?.photoURL ? (
                              <img src={p.photoURL} alt={getPlayerName(uid)} style={{...styles.playerAvatar, borderColor: isStriker ? "#f97316" : "#e2e8f0"}} />
                            ) : (
                              <div style={{...styles.playerAvatarFallback, background: isStriker ? "#f97316" : "#94a3b8"}}>
                                {getPlayerName(uid).charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div style={styles.playerInfo}>
                              <p style={styles.playerName}>{getPlayerName(uid)}{isStriker ? " *" : ""}</p>
                              <p style={styles.playerStat}>{s.runs} ({s.balls}) · {s.fours}x4, {s.sixes}x6</p>
                            </div>
                          </div>
                        );
                      })}

                      <div style={styles.bowlerRow}>
                        {getPlayer(currentInnings.bowler)?.photoURL ? (
                          <img src={getPlayer(currentInnings.bowler).photoURL} alt={getPlayerName(currentInnings.bowler)} style={styles.bowlerAvatar} />
                        ) : (
                          <div style={styles.bowlerAvatarFallback}>{getPlayerName(currentInnings.bowler).charAt(0).toUpperCase()}</div>
                        )}
                        <p style={styles.bowlerName}>Bowling: <strong>{getPlayerName(currentInnings.bowler)}</strong></p>
                      </div>
                    </div>

                    <h3 style={styles.sectionTitle}>This over</h3>
                    <div style={styles.ballsRow}>
                      {currentOverBalls.length === 0 ? (
                        <span style={styles.placeholderText}>No balls bowled yet this over.</span>
                      ) : (
                        currentOverBalls.map(b => (
                          <span key={b.id} style={{...styles.ballPill, ...(b.isWicket ? styles.ballPillWicket : {}), ...(b.isBoundary ? styles.ballPillBoundary : {})}}>
                            {getBallLabel(b)}
                          </span>
                        ))
                      )}
                    </div>
                  </>
                )}

                {currentInnings.completed && currentInnings.target && !currentInnings.abandoned && (() => {
                  const mvps = getMatchMVPs();
                  if (!mvps.bestBatsman && !mvps.bestBowler) return null;
                  return (
                    <div style={styles.mvpBox}>
                      <h3 style={styles.sectionTitle}>🏅 Best of the Match</h3>
                      <div style={styles.mvpRow}>
                        {mvps.bestBatsman && (
                          <div style={styles.mvpCard}>
                            {getPlayer(mvps.bestBatsman.uid)?.photoURL ? (
                              <img src={getPlayer(mvps.bestBatsman.uid).photoURL} alt="" style={styles.mvpAvatar} />
                            ) : (
                              <div style={styles.mvpAvatarFallback}>{getPlayerName(mvps.bestBatsman.uid).charAt(0).toUpperCase()}</div>
                            )}
                            <div>
                              <p style={styles.mvpLabel}>Best Batsman</p>
                              <p style={styles.mvpName}>{getPlayerName(mvps.bestBatsman.uid)}</p>
                              <p style={styles.mvpStat}>{mvps.bestBatsman.runs} runs ({mvps.bestBatsman.balls}b) · SR {mvps.bestBatsman.strikeRate}</p>
                            </div>
                          </div>
                        )}
                        {mvps.bestBowler && (
                          <div style={styles.mvpCard}>
                            {getPlayer(mvps.bestBowler.uid)?.photoURL ? (
                              <img src={getPlayer(mvps.bestBowler.uid).photoURL} alt="" style={styles.mvpAvatar} />
                            ) : (
                              <div style={styles.mvpAvatarFallback}>{getPlayerName(mvps.bestBowler.uid).charAt(0).toUpperCase()}</div>
                            )}
                            <div>
                              <p style={styles.mvpLabel}>Best Bowler</p>
                              <p style={styles.mvpName}>{getPlayerName(mvps.bestBowler.uid)}</p>
                              <p style={styles.mvpStat}>{mvps.bestBowler.wickets}/{mvps.bestBowler.runsConceded} ({mvps.bestBowler.oversBowled} ov) · Econ {mvps.bestBowler.economy}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
                <button onClick={() => setShowScorecard(!showScorecard)} style={styles.scorecardToggleBtn}>
                  {showScorecard ? "Hide Full Scorecard" : "📋 View Full Scorecard"}
                </button>

                <button onClick={() => setShowOverHistory(!showOverHistory)} style={{...styles.scorecardToggleBtn, marginLeft:"10px"}}>
                  {showOverHistory ? "Hide Over-by-Over" : "📖 View Over-by-Over"}
                </button>

                {showOverHistory && (
                  <div style={styles.scorecardWrap}>
                    {inningsList.map(inn => (
                      <div key={inn.id} style={styles.scorecardInnings}>
                        <h3 style={styles.sectionTitle}>{getTeamName(inn.battingTeamId)} — Innings {inn.inningsNumber}</h3>
                        {getOversBreakdown(ballsByInnings[inn.id] || [], inn.overs).map(o => (
                          <div key={o.overNumber} style={{marginBottom:"14px"}}>
                            <p style={styles.playerLine}><strong>Over {o.overNumber + 1}{o.isCurrent ? " (in progress)" : ""}</strong></p>
                            <div style={styles.ballsRow}>
                              {o.balls.map(b => (
                                <span key={b.id} style={{...styles.ballPill, ...(b.isWicket ? styles.ballPillWicket : {}), ...(b.isBoundary ? styles.ballPillBoundary : {})}}>
                                  {getBallLabel(b)}
                                </span>
                              ))}
                            </div>
                            {!o.isCurrent && <p style={styles.statsLine}>Runs: {o.runs} • Wickets: {o.wickets}</p>}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {showScorecard && (
                  <div style={styles.scorecardWrap}>
                    {inningsList.map(inn => {
                      const inningsBalls = ballsByInnings[inn.id] || [];
                      const battingOrder = getBattingOrder(inningsBalls);
                      const bowlerOrder = getBowlerOrder(inningsBalls);
                      const fow = getFallOfWickets(inningsBalls);
                      return (
                        <div key={inn.id} style={styles.scorecardInnings}>
                          <h3 style={styles.sectionTitle}>{getTeamName(inn.battingTeamId)} — {inn.runs}/{inn.wickets} ({inn.overs}.{inn.ballsThisOver} ov)</h3>

                          <div style={{overflowX:"auto"}}>
                            <table style={styles.table}>
                              <thead>
                                <tr>
                                  <th style={styles.th}>Batsman</th>
                                  <th style={styles.th}>How Out</th>
                                  <th style={styles.thNum}>R</th>
                                  <th style={styles.thNum}>B</th>
                                  <th style={styles.thNum}>4s</th>
                                  <th style={styles.thNum}>6s</th>
                                  <th style={styles.thNum}>SR</th>
                                </tr>
                              </thead>
                              <tbody>
                                {battingOrder.length === 0 ? (
                                  <tr><td style={styles.td} colSpan={7}>No batting data yet.</td></tr>
                                ) : battingOrder.map(uid => {
                                  const row = getBattingRow(uid, inningsBalls);
                                  return (
                                    <tr key={uid}>
                                      <td style={styles.td}>{getPlayerName(uid)}</td>
                                      <td style={{...styles.td, color:"#94a3b8", fontSize:"12px"}}>{row.howOut}</td>
                                      <td style={styles.tdNum}>{row.runs}</td>
                                      <td style={styles.tdNum}>{row.balls}</td>
                                      <td style={styles.tdNum}>{row.fours}</td>
                                      <td style={styles.tdNum}>{row.sixes}</td>
                                      <td style={styles.tdNum}>{row.strikeRate}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          <div style={{overflowX:"auto"}}>
                            <table style={{...styles.table, marginTop:"14px"}}>
                              <thead>
                                <tr>
                                  <th style={styles.th}>Bowler</th>
                                  <th style={styles.thNum}>O</th>
                                  <th style={styles.thNum}>R</th>
                                  <th style={styles.thNum}>W</th>
                                  <th style={styles.thNum}>Econ</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bowlerOrder.length === 0 ? (
                                  <tr><td style={styles.td} colSpan={5}>No bowling data yet.</td></tr>
                                ) : bowlerOrder.map(uid => {
                                  const row = getBowlingStats(uid, inningsBalls);
                                  return (
                                    <tr key={uid}>
                                      <td style={styles.td}>{getPlayerName(uid)}</td>
                                      <td style={styles.tdNum}>{row.oversBowled}</td>
                                      <td style={styles.tdNum}>{row.runsConceded}</td>
                                      <td style={styles.tdNum}>{row.wickets}</td>
                                      <td style={styles.tdNum}>{row.economy}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {fow.length > 0 && (
                            <p style={styles.fowLine}>
                              <strong>Fall of wickets:</strong> {fow.map(f => `${f.score}-${f.wicketNumber} (${getPlayerName(f.batsman)}, ${f.over} ov)`).join(", ")}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (selectedSeries) {
    const seriesMatches = matches.filter(m => m.seriesId === selectedSeries.id).sort((a,b) => (a.seriesMatchNumber||0) - (b.seriesMatchNumber||0));
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <button onClick={() => setSelectedSeries(null)} style={styles.backBtn}>← Back to home</button>
          <h2 style={styles.title}>🏆 {selectedSeries.name}</h2>
          <p style={styles.matchDate}>{getTeamName(selectedSeries.team1Id)} vs {getTeamName(selectedSeries.team2Id)} — {selectedSeries.numberOfMatches} matches</p>

          {seriesAwardsLoading && <p style={styles.matchDate}>Working out the series awards...</p>}
          {seriesAwards && (
            <div style={{...styles.matchCard, cursor:"default", flexDirection:"column", alignItems:"flex-start", gap:"6px", marginTop:"12px", marginBottom:"12px"}}>
              <strong>🏅 Series Awards</strong>
              {seriesAwards.playerOfSeries && <span>Player of the Series: {getPlayerName(seriesAwards.playerOfSeries.uid)} ({seriesAwards.playerOfSeries.runs} runs, {seriesAwards.playerOfSeries.wickets} wkts)</span>}
              {seriesAwards.bestBatsman && <span>Best Batsman: {getPlayerName(seriesAwards.bestBatsman.uid)} ({seriesAwards.bestBatsman.runs} runs)</span>}
              {seriesAwards.bestBowler && <span>Best Bowler: {getPlayerName(seriesAwards.bestBowler.uid)} ({seriesAwards.bestBowler.wickets} wkts, econ {seriesAwards.bestBowler.economy.toFixed(2)})</span>}
            </div>
          )}

          {seriesMatches.length === 0 ? (
            <p style={styles.empty}>No matches in this series yet.</p>
          ) : (
            <div style={styles.list}>
              {seriesMatches.map(m => (
                <button key={m.id} onClick={() => setSelectedMatch(m)} style={styles.matchCard}>
                  <span style={styles.matchTeams}>Match {m.seriesMatchNumber} — {getTeamName(m.team1Id)} vs {getTeamName(m.team2Id)}</span>
                  <span style={styles.matchDate}>{m.date}{m.status ? ` • ${m.status}` : ""}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h2 style={styles.title}>🔴 Live Matches</h2>

        {seriesList.length > 0 && (
          <>
            <h3 style={{...styles.title, fontSize:"16px", marginTop:"10px"}}>🏆 Series</h3>
            <div style={styles.list}>
              {seriesList.map(s => {
                const count = matches.filter(m => m.seriesId === s.id).length;
                const doneCount = matches.filter(m => m.seriesId === s.id && m.status === "completed").length;
                return (
                  <button key={s.id} onClick={() => setSelectedSeries(s)} style={styles.matchCard}>
                    <span style={styles.matchTeams}>{s.name} — {getTeamName(s.team1Id)} vs {getTeamName(s.team2Id)}</span>
                    <span style={styles.matchDate}>{doneCount}/{count || s.numberOfMatches} played</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <h3 style={{...styles.title, fontSize:"16px", marginTop:"18px"}}>Single Matches</h3>
        {matches.filter(m => !m.seriesId).length === 0 ? (
          <p style={styles.empty}>No single matches scheduled yet.</p>
        ) : (
          <div style={styles.list}>
            {matches.filter(m => !m.seriesId).map(m => (
              <button key={m.id} onClick={() => setSelectedMatch(m)} style={styles.matchCard}>
                <span style={styles.matchTeams}>{getTeamName(m.team1Id)} vs {getTeamName(m.team2Id)}</span>
                <span style={styles.matchDate}>{m.date}{m.status ? ` • ${m.status}` : ""}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", background:"#f8fafc", padding:"32px 24px" },
  container: { maxWidth:"700px", margin:"0 auto" },
  loading: { minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", color:"#64748b" },
  title: { color:"#0f172a", fontSize:"22px", fontWeight:"700", margin:"0 0 20px" },
  empty: { color:"#94a3b8", textAlign:"center", padding:"40px" },
  list: { display:"flex", flexDirection:"column", gap:"12px" },
  matchCard: { background:"white", border:"1.5px solid #e2e8f0", borderRadius:"12px", padding:"16px 20px", display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer", fontSize:"14px", fontFamily:"inherit", textAlign:"left" },
  matchTeams: { fontWeight:"700", color:"#0f172a" },
  matchDate: { color:"#94a3b8", fontSize:"13px" },
  backBtn: { background:"none", border:"none", color:"#f97316", fontSize:"14px", fontWeight:"600", cursor:"pointer", padding:"0", marginBottom:"16px" },
  card: { background:"white", borderRadius:"16px", padding:"28px", boxShadow:"0 2px 16px rgba(0,0,0,0.06)" },
  subtitle: { color:"#64748b", fontSize:"14px", margin:"0 0 20px" },
  placeholderText: { color:"#94a3b8", fontStyle:"italic" },
  sectionTitle: { color:"#0f172a", fontSize:"16px", fontWeight:"700", margin:"20px 0 12px" },
  prevInningsLine: { color:"#64748b", fontSize:"13px", fontWeight:"600", margin:"0 0 12px" },
  scoreBox: { background:"#0f172a", borderRadius:"12px", padding:"20px", textAlign:"center", marginBottom:"20px" },
  liveTag: { color:"#f87171", fontSize:"12px", fontWeight:"800", letterSpacing:"1px", margin:"0 0 4px" },
  scoreNum: { color:"white", fontSize:"36px", fontWeight:"800", margin:"0" },
  oversText: { color:"#94a3b8", fontSize:"14px", margin:"4px 0 0" },
  resultBox: { background:"#fff7ed", border:"1.5px solid #fdba74", borderRadius:"12px", padding:"16px 20px", marginBottom:"16px" },
  mvpBox: { marginBottom:"20px" },
  mvpRow: { display:"flex", gap:"12px", flexWrap:"wrap" },
  mvpCard: { flex:"1", minWidth:"180px", background:"#f8fafc", border:"1.5px solid #fde68a", borderRadius:"12px", padding:"14px", display:"flex", alignItems:"center", gap:"10px" },
  mvpAvatar: { width:"44px", height:"44px", borderRadius:"50%", objectFit:"cover", border:"2px solid #f97316", flexShrink:"0" },
  mvpAvatarFallback: { width:"44px", height:"44px", borderRadius:"50%", background:"#f97316", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"16px", flexShrink:"0" },
  mvpLabel: { margin:"0", color:"#c2410c", fontSize:"10px", fontWeight:"700", textTransform:"uppercase" },
  mvpName: { margin:"2px 0", color:"#0f172a", fontSize:"14px", fontWeight:"700" },
  mvpStat: { margin:"0", color:"#64748b", fontSize:"12px" },
  resultText: { color:"#c2410c", fontSize:"15px", fontWeight:"700", margin:"0" },
  playersRow: { marginBottom:"12px" },
  playerLine: { color:"#374151", fontSize:"14px", margin:"4px 0" },
  statsBox: { background:"#f8fafc", borderRadius:"10px", padding:"12px 16px", marginBottom:"16px" },
  statsLine: { color:"#374151", fontSize:"13px", margin:"4px 0" },
  liveCard: { background:"#f8fafc", borderRadius:"12px", padding:"14px 16px", marginBottom:"16px" },
  playerRow: { display:"flex", alignItems:"center", gap:"12px", marginBottom:"10px" },
  playerAvatar: { width:"42px", height:"42px", borderRadius:"50%", objectFit:"cover", border:"2.5px solid #e2e8f0", flexShrink:"0" },
  playerAvatarFallback: { width:"42px", height:"42px", borderRadius:"50%", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"16px", flexShrink:"0" },
  playerInfo: { flex:"1" },
  playerName: { margin:"0", fontWeight:"700", color:"#0f172a", fontSize:"14px" },
  playerStat: { margin:"2px 0 0", color:"#64748b", fontSize:"12px" },
  bowlerRow: { display:"flex", alignItems:"center", gap:"12px", marginTop:"8px", paddingTop:"10px", borderTop:"1px solid #e2e8f0" },
  bowlerAvatar: { width:"34px", height:"34px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e2e8f0", flexShrink:"0" },
  bowlerAvatarFallback: { width:"34px", height:"34px", borderRadius:"50%", background:"#64748b", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"14px", flexShrink:"0" },
  bowlerName: { margin:"0", color:"#374151", fontSize:"13px" },
  ballsRow: { display:"flex", flexWrap:"wrap", gap:"8px" },
  ballPill: { display:"inline-flex", alignItems:"center", justifyContent:"center", minWidth:"32px", height:"32px", borderRadius:"50%", background:"#e2e8f0", color:"#0f172a", fontSize:"13px", fontWeight:"700", padding:"0 8px" },
  ballPillBoundary: { background:"#16a34a", color:"white" },
  ballPillWicket: { background:"#dc2626", color:"white" },
  scorecardToggleBtn: { background:"white", color:"#f97316", border:"1.5px solid #f97316", padding:"10px 20px", borderRadius:"8px", fontSize:"13px", fontWeight:"700", cursor:"pointer", marginTop:"20px" },
  scorecardWrap: { marginTop:"16px" },
  scorecardInnings: { marginBottom:"28px", paddingBottom:"20px", borderBottom:"1.5px solid #f1f5f9" },
  table: { width:"100%", borderCollapse:"collapse", fontSize:"13px" },
  th: { textAlign:"left", color:"#64748b", fontWeight:"600", padding:"8px 10px", borderBottom:"2px solid #e2e8f0", fontSize:"11px", textTransform:"uppercase", whiteSpace:"nowrap" },
  thNum: { textAlign:"right", color:"#64748b", fontWeight:"600", padding:"8px 10px", borderBottom:"2px solid #e2e8f0", fontSize:"11px", textTransform:"uppercase", whiteSpace:"nowrap" },
  td: { padding:"8px 10px", borderBottom:"1px solid #f1f5f9", color:"#0f172a", whiteSpace:"nowrap" },
  tdNum: { padding:"8px 10px", borderBottom:"1px solid #f1f5f9", color:"#0f172a", textAlign:"right" },
  fowLine: { color:"#64748b", fontSize:"12px", marginTop:"10px", lineHeight:"1.6" },
  commentaryBox: { background:"#f8fafc", border:"1.5px solid #e2e8f0", borderRadius:"12px", padding:"14px 16px", marginBottom:"20px" },
  commentaryHeader: { display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:"8px", marginBottom:"10px" },
  commentaryTitle: { color:"#0f172a", fontSize:"14px", fontWeight:"700", margin:"0" },
  commentaryControls: { display:"flex", gap:"6px", flexWrap:"wrap", alignItems:"center" },
  commentaryBtn: { background:"white", color:"#374151", border:"1.5px solid #e2e8f0", padding:"6px 12px", borderRadius:"8px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  commentaryVoiceSelect: { border:"1.5px solid #e2e8f0", borderRadius:"8px", padding:"6px 8px", fontSize:"12px", fontFamily:"inherit", maxWidth:"180px" },
  commentaryFeed: { maxHeight:"260px", overflowY:"auto", display:"flex", flexDirection:"column", gap:"8px" },
  commentaryLineEnergetic: { background:"#fff7ed", border:"1px solid #fdba74", borderRadius:"8px", padding:"8px 10px", color:"#9a3412", fontSize:"13px", margin:"0", lineHeight:"1.5" },
  commentaryLineExpert: { background:"#eff6ff", border:"1px solid #bfdbfe", borderRadius:"8px", padding:"8px 10px", color:"#1e3a8a", fontSize:"13px", margin:"0", lineHeight:"1.5" },
};