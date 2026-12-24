import { useEffect, useState, useRef } from "react";
import { db } from "../firebase";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy } from "firebase/firestore";
import { buildCommentaryFeed, buildFinalCommentary, createCommentaryReader } from "../commentaryEngine";

const DISMISSAL_TYPES = ["Bowled", "Caught", "LBW", "Run Out", "Stumped", "Hit Wicket", "Retired Out", "Retired Hurt", "Timed Out", "Obstructing the Field"];

const pickerStyles = {
  wrap: { display:"flex", flexDirection:"column", gap:"8px", marginBottom:"12px" },
  row: { display:"flex", alignItems:"center", justifyContent:"space-between", width:"100%", background:"#ffffff", border:"1px solid #e5e7eb", borderRadius:"12px", padding:"12px 14px", fontSize:"14px", fontWeight:"600", color:"#111827", cursor:"pointer", textAlign:"left" },
  rowActive: { border:"1px solid #f97316", background:"#fff7ed" },
  radio: { width:"18px", height:"18px", borderRadius:"50%", border:"2px solid #d1d5db", flexShrink:0 },
  radioActive: { border:"2px solid #f97316", background:"radial-gradient(circle, #f97316 40%, transparent 44%)" },
};

function Picker({ options, value, onSelect }) {
  return (
    <div style={{...pickerStyles.wrap, animation:"ncFadeUp 0.25s ease-out"}}>
      {options.map(opt => (
        <button
          key={opt.value}
          type="button"
          className="ncPickerRow"
          onClick={() => onSelect(opt.value)}
          style={{...pickerStyles.row, ...(value === opt.value ? pickerStyles.rowActive : {})}}
        >
          <span>{opt.label}</span>
          <span
            key={value === opt.value ? `on-${opt.value}` : `off-${opt.value}`}
            style={{...pickerStyles.radio, ...(value === opt.value ? {...pickerStyles.radioActive, animation:"ncRadioPop 0.25s ease"} : {})}}
          />
        </button>
      ))}
    </div>
  );
}

export default function LiveScoring() {
  const [matches, setMatches] = useState([]);
  const [teams, setTeams] = useState({});
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [innings, setInnings] = useState(null);
  const [checkingInnings, setCheckingInnings] = useState(false);
  const [balls, setBalls] = useState([]);
  const [commentary, setCommentary] = useState([]);
  const [showCommentary, setShowCommentary] = useState(false);
  const [voices, setVoices] = useState([]);
  const [selectedVoiceIdx, setSelectedVoiceIdx] = useState("");
  const [isReading, setIsReading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const [battingTeamId, setBattingTeamId] = useState("");
  const [striker, setStriker] = useState("");
  const [nonStriker, setNonStriker] = useState("");
  const [bowler, setBowler] = useState("");
  const [starting, setStarting] = useState(false);
  const [totalOvers, setTotalOvers] = useState("");
  const [showSecondInningsForm, setShowSecondInningsForm] = useState(false);
  const [showSuperOverForm, setShowSuperOverForm] = useState(false);

  const [recordingBall, setRecordingBall] = useState(false);
  const [needNewBowler, setNeedNewBowler] = useState(false);
  const [newBowlerChoice, setNewBowlerChoice] = useState("");
  const [bowlerInjuryActive, setBowlerInjuryActive] = useState(false);
  const [injuryBowlerChoice, setInjuryBowlerChoice] = useState("");
  const [outShaking, setOutShaking] = useState(false);
  const [scoreAnimKey, setScoreAnimKey] = useState(0);
  const prevScoreSigRef = useRef(null);
  const [extraType, setExtraType] = useState(null);
  const [overthrowActive, setOverthrowActive] = useState(false);
  const [overthrowRuns, setOverthrowRuns] = useState(0);
  const [penaltyRuns, setPenaltyRuns] = useState(5);
  const [awardingPenalty, setAwardingPenalty] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [showOverHistory, setShowOverHistory] = useState(false);
  const [showScorecard, setShowScorecard] = useState(false);

  const [wicketActive, setWicketActive] = useState(false);
  const [wicketType, setWicketType] = useState("");
  const [outBatsman, setOutBatsman] = useState("striker");
  const [runOutRuns, setRunOutRuns] = useState(0);
  const [wicketFielder, setWicketFielder] = useState("");
  
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [newBatsman, setNewBatsman] = useState("");
  
  const readerRef = useRef(null);
  const spokenCountRef = useRef(0);
  const hasStartedReadingRef = useRef(false);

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
    readerRef.current?.clear();
    spokenCountRef.current = 0;
    hasStartedReadingRef.current = false;
    setIsReading(false);
  }, [selectedMatch?.id, innings?.id]);

  useEffect(() => {
    const fetchData = async () => {
      const teamsSnap = await getDocs(collection(db, "teams"));
      const teamsMap = {};
      teamsSnap.docs.forEach(d => { teamsMap[d.id] = { id: d.id, ...d.data() }; });
      setTeams(teamsMap);

      const playersSnap = await getDocs(collection(db, "players"));
      setPlayers(playersSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      const matchSnap = await getDocs(collection(db, "matches"));
      const list = matchSnap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .filter(m => m.status !== "completed");
      setMatches(list);
      setLoading(false);
    };
    fetchData();
  }, []);

  useEffect(() => {
    const checkInnings = async () => {
      if (!selectedMatch) return;
      setCheckingInnings(true);
      const q = query(collection(db, "matches", selectedMatch.id, "innings"), orderBy("inningsNumber", "asc"));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const last = snap.docs[snap.docs.length - 1];
        setInnings({ id: last.id, ...last.data() });
        const ballsQuery = query(collection(db, "matches", selectedMatch.id, "innings", last.id, "balls"), orderBy("timestamp", "asc"));
        const ballsSnap = await getDocs(ballsQuery);
        setBalls(ballsSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } else {
        setInnings(null);
        setBalls([]);
      }
      setCheckingInnings(false);
    };
    checkInnings();
  }, [selectedMatch]);

  const getTeamName = (id) => teams[id]?.name || "TBD";
  const getPlayerName = (uid) => players.find(p => p.uid === uid)?.name || "Unknown";
  const getPlayer = (uid) => players.find(p => p.uid === uid);
  const getTeamAbbr = (id) => {
    const name = teams[id]?.name || "TBD";
    const words = name.trim().split(/\s+/);
    if (words.length > 1) return words.map(w => w[0]).join("").slice(0, 4).toUpperCase();
    return name.slice(0, 4).toUpperCase();
  };
  const getOrdinal = (n) => {
    if (n % 10 === 1 && n % 100 !== 11) return `${n}st`;
    if (n % 10 === 2 && n % 100 !== 12) return `${n}nd`;
    if (n % 10 === 3 && n % 100 !== 13) return `${n}rd`;
    return `${n}th`;
  };
  const getTeamPlayers = (teamId) => {
    const team = teams[teamId];
    if (!team?.playerUIDs) return [];
    return team.playerUIDs.map(uid => players.find(p => p.uid === uid)).filter(Boolean);
  };
  const getBattingStats = (uid) => {
    const faced = balls.filter(b => b.batsman === uid);
    const legalBalls = faced.filter(b => !b.extras?.wide && !b.extras?.noBall);
    const runs = faced.reduce((sum, b) => sum + b.batRuns, 0);
    const fours = faced.filter(b => b.batRuns === 4).length;
    const sixes = faced.filter(b => b.batRuns === 6).length;
    const strikeRate = legalBalls.length > 0 ? ((runs / legalBalls.length) * 100).toFixed(1) : "0.0";
    return { runs, balls: legalBalls.length, fours, sixes, strikeRate };
  };
  const getAvailableBatsmen = () => {
    if (!innings) return [];
    const teamPlayers = getTeamPlayers(innings.battingTeamId);
    const dismissedUids = balls.filter(b => b.isWicket).map(b => b.outPlayerUid);
    return teamPlayers.filter(p => p.uid !== innings.striker && p.uid !== innings.nonStriker && !dismissedUids.includes(p.uid));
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
  const getBattingOrder = () => {
    const order = [], seen = new Set();
    balls.forEach(b => { if (b.batsman && !seen.has(b.batsman)) { seen.add(b.batsman); order.push(b.batsman); } });
    return order;
  };
  const getBowlerOrder = () => {
    const order = [], seen = new Set();
    balls.forEach(b => { if (b.bowler && !b.extras?.penalty && !seen.has(b.bowler)) { seen.add(b.bowler); order.push(b.bowler); } });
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
  const getBattingRow = (uid) => {
    const faced = balls.filter(b => b.batsman === uid);
    const legalBalls = faced.filter(b => !b.extras?.wide && !b.extras?.noBall);
    const runs = faced.reduce((sum, b) => sum + b.batRuns, 0);
    const fours = faced.filter(b => b.batRuns === 4).length;
    const sixes = faced.filter(b => b.batRuns === 6).length;
    const strikeRate = legalBalls.length > 0 ? ((runs / legalBalls.length) * 100).toFixed(1) : "0.0";
    const dismissalBalls = balls.filter(b => (b.isWicket || b.isRetiredHurt) && b.outPlayerUid === uid);
    const dismissalBall = dismissalBalls[dismissalBalls.length - 1];
    const howOut = dismissalBall ? formatDismissal(dismissalBall) : "not out";
    return { runs, balls: legalBalls.length, fours, sixes, strikeRate, howOut };
  };
  const getBowlingRow = (uid) => {
    const bowled = balls.filter(b => b.bowler === uid && !b.extras?.penalty);
    const legalBalls = bowled.filter(b => !b.extras?.wide && !b.extras?.noBall);
    const runsConceded = bowled.reduce((sum, b) => sum + b.totalRuns - (b.extras?.bye || 0) - (b.extras?.legBye || 0), 0);
    const bowlerWicketTypes = ["Bowled", "Caught", "LBW", "Stumped", "Hit Wicket"];
    const wickets = bowled.filter(b => b.isWicket && bowlerWicketTypes.includes(b.wicketType)).length;
    const oversBowled = `${Math.floor(legalBalls.length / 6)}.${legalBalls.length % 6}`;
    const economy = legalBalls.length > 0 ? (runsConceded / (legalBalls.length / 6)).toFixed(2) : "0.00";
    return { oversBowled, runsConceded, wickets, economy };
  };
  const getExtrasTotal = () => balls.reduce((sum, b) => sum + (b.totalRuns - b.batRuns), 0);
  const getFallOfWickets = () => {
    let cumulativeRuns = 0;
    const fow = [];
    const sorted = [...balls].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    sorted.forEach(b => {
      cumulativeRuns += b.totalRuns;
      if (b.isWicket) fow.push({ wicketNumber: fow.length + 1, score: cumulativeRuns, over: `${b.over}.${b.ballNumber}`, batsman: b.outPlayerUid });
    });
    return fow;
  };
  const getAllOutThreshold = (teamId, isSuperOver) => {
    if (isSuperOver) return 2;
    const squadSize = getTeamPlayers(teamId).length;
    return squadSize > 1 ? squadSize - 1 : 1;
  };
  const getMatchResultText = () => {
    if (!innings || !innings.target) return "";
    const battingName = getTeamName(innings.battingTeamId);
    const bowlingName = getTeamName(innings.bowlingTeamId);
    if (innings.runs >= innings.target) {
      const wicketsLeft = getAllOutThreshold(innings.battingTeamId, innings.isSuperOver) - innings.wickets;
      return `${battingName} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
    }
    if (innings.runs === innings.target - 1) return "Match Tied";
    const runMargin = (innings.target - 1) - innings.runs;
    return `${bowlingName} won by ${runMargin} run${runMargin === 1 ? "" : "s"}`;
  };
  

  useEffect(() => {
    if (!innings) { setCommentary([]); return; }
    const isMatchDecidingInnings = innings.target && innings.completed && !innings.abandoned;
    let feed = buildCommentaryFeed(balls, { getPlayerName, isMatchDecidingInnings });
    if (innings.completed && !innings.abandoned) {
      const final = buildFinalCommentary({
        inningsNumber: innings.inningsNumber,
        resultText: innings.target ? getMatchResultText() : "",
        startPersonaIndex: feed.length,
      });
      if (final) feed = [...feed, final];
    }
    setCommentary(feed);
  }, [balls, innings?.completed, innings?.abandoned]);

  useEffect(() => {
    if (!isReading || isMuted) return;
    const newOnes = commentary.slice(spokenCountRef.current);
    spokenCountRef.current = commentary.length;
    newOnes.forEach(c => readerRef.current?.enqueue(c.text));
  }, [commentary, isReading, isMuted]);

  useEffect(() => {
    if (!innings) return;
    const sig = `${innings.runs}-${innings.wickets}-${innings.overs}-${innings.ballsThisOver}`;
    if (prevScoreSigRef.current !== null && prevScoreSigRef.current !== sig) {
      setScoreAnimKey(k => k + 1);
    }
    prevScoreSigRef.current = sig;
  }, [innings?.runs, innings?.wickets, innings?.overs, innings?.ballsThisOver]);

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

  const handleStartInnings = async () => {
    if (!battingTeamId || !striker || !nonStriker || !bowler || !totalOvers) {
      alert("Please select the batting team, both openers, the bowler, and the total overs.");
      return;
    }
    setStarting(true);
    const bowlingTeamId = battingTeamId === selectedMatch.team1Id ? selectedMatch.team2Id : selectedMatch.team1Id;
    const oversLimit = Number(totalOvers);
    const inningsRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings"), {
      inningsNumber: 1,
      battingTeamId,
      bowlingTeamId,
      striker,
      nonStriker,
      bowler,
      runs: 0,
      wickets: 0,
      overs: 0,
      ballsThisOver: 0,
      totalOvers: oversLimit,
      paused: false,
      abandoned: false,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setInnings({ id: inningsRef.id, inningsNumber: 1, battingTeamId, bowlingTeamId, striker, nonStriker, bowler, runs: 0, wickets: 0, overs: 0, ballsThisOver: 0, totalOvers: oversLimit, paused: false, abandoned: false, completed: false });
    setStarting(false);
  };

  const [boundaryFx, setBoundaryFx] = useState(null);
  const triggerBoundaryFx = (runs) => {
    setBoundaryFx({ value: runs, id: Date.now() });
    setTimeout(() => setBoundaryFx(null), 900);
  };

  const handleRecordBall = async (runs, isZoneRun = false) => {
    if (!innings || recordingBall) return;
    if (innings.paused) { alert("Match is paused — resume it first to keep scoring."); return; }
    setRecordingBall(true);

    const isWideOrNoBall = extraType === "wide" || extraType === "noball";
    const penaltyRun = isWideOrNoBall ? 1 : 0;
    const overthrow = (!extraType && overthrowActive) ? (Number(overthrowRuns) || 0) : 0;
    const totalRuns = runs + penaltyRun + overthrow;
    const batRunsForBatsman = (extraType && extraType !== "noball") ? 0 : runs;

    let newBallsThisOver = innings.ballsThisOver + (isWideOrNoBall ? 0 : 1);
    const overJustEnded = !isWideOrNoBall && newBallsThisOver === 6;

    const ballData = {
      over: innings.overs,
      ballNumber: innings.ballsThisOver + (isWideOrNoBall ? 0 : 1),
      batsman: innings.striker,
      bowler: innings.bowler,
      batRuns: batRunsForBatsman,
      runsForStrikeSwap: runs,
      extras: {
        wide: extraType === "wide" ? 1 : 0,
        noBall: extraType === "noball" ? 1 : 0,
        bye: extraType === "bye" ? runs : 0,
        legBye: extraType === "legbye" ? runs : 0,
        overthrow: overthrow,
        penalty: 0,
      },
      totalRuns,
      isBoundary: !extraType && (runs === 4 || runs === 6 || overthrow > 0),
      isZoneRun: isZoneRun,
      isWicket: false,
      wicketType: null,
      dismissedEnd: null,
      outPlayerUid: null,
      fielder: null,
      consumedBall: !isWideOrNoBall,
      overCompleted: overJustEnded,
      commentary: extraType
        ? `${extraType === "noball" ? "No ball" : extraType === "wide" ? "Wide" : extraType === "bye" ? "Bye" : "Leg bye"}${runs ? ` + ${runs}` : ""}`
        : (isZoneRun ? `${runs}D — zone boundary, no strike change` : (overthrow ? `${runs} + OT${overthrow}` : "")),
      timestamp: new Date().toISOString(),
    };

    const ballRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings", innings.id, "balls"), ballData);
    setBalls(prev => [...prev, { ...ballData, id: ballRef.id }]);

    let newStriker = innings.striker;
    let newNonStriker = innings.nonStriker;
    let newOvers = innings.overs;

    if (!isZoneRun && runs % 2 === 1) {
      [newStriker, newNonStriker] = [newNonStriker, newStriker];
    }

    if (overJustEnded) {
      newOvers = innings.overs + 1;
      newBallsThisOver = 0;
      [newStriker, newNonStriker] = [newNonStriker, newStriker];
    }

    const newRunsTotal = innings.runs + totalRuns;
    const targetReached = innings.target && newRunsTotal >= innings.target;
    const inningsOver = targetReached || (overJustEnded && newOvers >= Number(innings.totalOvers));

    const updates = {
      runs: newRunsTotal,
      ballsThisOver: newBallsThisOver,
      overs: newOvers,
      striker: newStriker,
      nonStriker: newNonStriker,
      completed: inningsOver,
    };

    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
    setRecordingBall(false);
    setExtraType(null);
    setOverthrowActive(false);
    setOverthrowRuns(0);
    if (overJustEnded && !inningsOver) setNeedNewBowler(true);
  };

  const handleAwardPenalty = async () => {
    if (!innings || awardingPenalty) return;
    if (innings.paused) { alert("Match is paused — resume it first to keep scoring."); return; }
    const amount = Number(penaltyRuns) || 0;
    if (amount <= 0) { alert("Enter a penalty run amount greater than 0."); return; }
    setAwardingPenalty(true);

    const ballData = {
      over: innings.overs,
      ballNumber: innings.ballsThisOver,
      batsman: null,
      bowler: innings.bowler,
      batRuns: 0,
      runsForStrikeSwap: 0,
      extras: { wide: 0, noBall: 0, bye: 0, legBye: 0, overthrow: 0, penalty: amount },
      totalRuns: amount,
      isBoundary: false,
      isZoneRun: false,
      isWicket: false,
      wicketType: null,
      dismissedEnd: null,
      outPlayerUid: null,
      fielder: null,
      consumedBall: false,
      overCompleted: false,
      commentary: `${amount} penalty runs awarded`,
      timestamp: new Date().toISOString(),
    };

    const ballRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings", innings.id, "balls"), ballData);
    setBalls(prev => [...prev, { ...ballData, id: ballRef.id }]);

    const newRunsTotal = innings.runs + amount;
    const targetReached = innings.target && newRunsTotal >= innings.target;
    const updates = { runs: newRunsTotal, completed: targetReached || innings.completed };
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
    setAwardingPenalty(false);
  };

  const handleRecordWicket = async () => {
    if (!innings || recordingBall) return;
    if (innings.paused) { alert("Match is paused — resume it first to record a wicket."); return; }
    if (!wicketType) { alert("Please select how the batsman got out."); return; }
    if (wicketType === "Caught" && !wicketFielder) { alert("Please select the fielder."); return; }
    if (wicketType === "Run Out" && !wicketFielder) { alert("Please select the fielder who ran them out."); return; }
    if (getAvailableBatsmen().length > 0 && !newBatsman) { alert("Please select the new batsman coming in."); return; }

    setRecordingBall(true);

    const isWideOrNoBall = extraType === "wide" || extraType === "noball";
    const isRunOut = wicketType === "Run Out";
    const isRetiredHurt = wicketType === "Retired Hurt";
    const runs = isRunOut ? (Number(runOutRuns) || 0) : 0;
    const penaltyRun = isWideOrNoBall ? 1 : 0;
    const totalRuns = runs + penaltyRun;
    const outUid = outBatsman === "striker" ? innings.striker : innings.nonStriker;

    let newBallsThisOver = innings.ballsThisOver + (isWideOrNoBall ? 0 : 1);
    const overJustEnded = !isWideOrNoBall && newBallsThisOver === 6;

    const ballData = {
      over: innings.overs,
      ballNumber: innings.ballsThisOver + (isWideOrNoBall ? 0 : 1),
      batsman: innings.striker,
      bowler: innings.bowler,
      batRuns: (extraType && extraType !== "noball") ? 0 : runs,
      runsForStrikeSwap: 0,
      extras: {
        wide: extraType === "wide" ? 1 : 0,
        noBall: extraType === "noball" ? 1 : 0,
        bye: extraType === "bye" ? runs : 0,
        legBye: extraType === "legbye" ? runs : 0,
        overthrow: 0,
        penalty: 0,
      },
      totalRuns,
      isBoundary: false,
      isZoneRun: false,
      isWicket: !isRetiredHurt,
      isRetiredHurt,
      wicketType,
      dismissedEnd: outBatsman,
      outPlayerUid: outUid,
      fielder: wicketFielder || null,
      consumedBall: !isWideOrNoBall,
      overCompleted: overJustEnded,
      commentary: isRetiredHurt
        ? `${getPlayerName(outUid)} retires hurt`
        : `${wicketType}${wicketFielder ? ` (${getPlayerName(wicketFielder)})` : ""} — ${getPlayerName(outUid)} out`,
      timestamp: new Date().toISOString(),
    };

    const ballRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings", innings.id, "balls"), ballData);
    setBalls(prev => [...prev, { ...ballData, id: ballRef.id }]);

    let newStriker = outBatsman === "striker" ? (newBatsman || "") : innings.striker;
    let newNonStriker = outBatsman === "nonStriker" ? (newBatsman || "") : innings.nonStriker;
    let newOvers = innings.overs;

    if (overJustEnded) {
      newOvers = innings.overs + 1;
      newBallsThisOver = 0;
      [newStriker, newNonStriker] = [newNonStriker, newStriker];
    }

    const newWickets = innings.wickets + (isRetiredHurt ? 0 : 1);
    const newRunsTotal = innings.runs + totalRuns;
    const allOutAt = getAllOutThreshold(innings.battingTeamId, innings.isSuperOver);
    const targetReached = innings.target && newRunsTotal >= innings.target;
    const inningsOver = targetReached || newWickets >= allOutAt || (overJustEnded && newOvers >= Number(innings.totalOvers));

    const updates = {
      runs: newRunsTotal,
      wickets: newWickets,
      ballsThisOver: newBallsThisOver,
      overs: newOvers,
      striker: newStriker,
      nonStriker: newNonStriker,
      completed: inningsOver,
    };

    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
    setRecordingBall(false);
    setExtraType(null);
    setWicketActive(false);
    setWicketType("");
    setOutBatsman("striker");
    setRunOutRuns(0);
    setWicketFielder("");
    setNewBatsman("");
    if (overJustEnded && !inningsOver) setNeedNewBowler(true);
  };

  const handleUndoLastBall = async () => {
    if (!innings || balls.length === 0 || undoing) return;
    if (innings.paused) { alert("Match is paused — resume it first to undo a ball."); return; }
    const sorted = [...balls].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const lastBall = sorted[sorted.length - 1];
    if (!lastBall.id) {
      alert("This ball was recorded before the Undo feature was added, so it can't be undone automatically.");
      return;
    }
    setUndoing(true);

    await deleteDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id, "balls", lastBall.id));

    let curStriker = innings.striker;
    let curNonStriker = innings.nonStriker;
    let newOvers = innings.overs;
    let newBallsThisOver = innings.ballsThisOver;

    if (lastBall.consumedBall) {
      if (lastBall.overCompleted) {
        [curStriker, curNonStriker] = [curNonStriker, curStriker];
        newOvers = innings.overs - 1;
        newBallsThisOver = 5;
      } else {
        newBallsThisOver = innings.ballsThisOver - 1;
      }
    }

    if (lastBall.isWicket) {
      if (lastBall.dismissedEnd === "striker") {
        curStriker = lastBall.outPlayerUid;
      } else if (lastBall.dismissedEnd === "nonStriker") {
        curNonStriker = lastBall.outPlayerUid;
      }
    } else if (!lastBall.isZoneRun && Number(lastBall.runsForStrikeSwap) % 2 === 1) {
      [curStriker, curNonStriker] = [curNonStriker, curStriker];
    }

    const updates = {
      runs: innings.runs - lastBall.totalRuns,
      wickets: innings.wickets - (lastBall.isWicket ? 1 : 0),
      overs: newOvers,
      ballsThisOver: newBallsThisOver,
      striker: curStriker,
      nonStriker: curNonStriker,
      bowler: lastBall.bowler,
      completed: false,
    };

    setBalls(sorted.slice(0, -1));
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
    setNeedNewBowler(false);
    setUndoing(false);
  };

  const handleSelectNewBowler = async () => {
    if (innings?.paused) { alert("Match is paused — resume it first to select the new bowler."); return; }
    if (!newBowlerChoice) { alert("Please select a bowler."); return; }
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), { bowler: newBowlerChoice });
    setInnings(prev => ({ ...prev, bowler: newBowlerChoice }));
    setNeedNewBowler(false);
    setNewBowlerChoice("");
  };

  const handleBowlerInjured = async () => {
    if (!innings || recordingBall) return;
    if (innings.paused) { alert("Match is paused — resume it first to change the bowler."); return; }
    if (!injuryBowlerChoice) { alert("Please select who is coming in to bowl the rest of the over."); return; }
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), { bowler: injuryBowlerChoice });
    setInnings(prev => ({ ...prev, bowler: injuryBowlerChoice }));
    setBowlerInjuryActive(false);
    setInjuryBowlerChoice("");
  };

  const handleOutClick = () => {
    if (!wicketActive) {
      setOutShaking(true);
      if (navigator.vibrate) navigator.vibrate(40);
      setTimeout(() => setOutShaking(false), 400);
    }
    setWicketActive(!wicketActive);
  };

  const handleStartSecondInnings = async () => {
    if (!striker || !nonStriker || !bowler) {
      alert("Please select both openers and the bowler.");
      return;
    }
    setStarting(true);
    const newBattingTeamId = innings.bowlingTeamId;
    const newBowlingTeamId = innings.battingTeamId;
    const target = innings.runs + 1;
    const inningsData = {
      inningsNumber: innings.inningsNumber + 1,
      battingTeamId: newBattingTeamId,
      bowlingTeamId: newBowlingTeamId,
      striker,
      nonStriker,
      bowler,
      runs: 0,
      wickets: 0,
      overs: 0,
      ballsThisOver: 0,
      totalOvers: innings.isSuperOver ? 1 : innings.totalOvers,
      isSuperOver: innings.isSuperOver || false,
      target,
      paused: false,
      abandoned: false,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    const inningsRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings"), inningsData);
    setInnings({ id: inningsRef.id, ...inningsData });
    setBalls([]);
    setStriker("");
    setNonStriker("");
    setBowler("");
    setShowSecondInningsForm(false);
    setStarting(false);
  };

  const handleDeclareInnings = async () => {
    if (!innings || innings.completed) return;
    if (innings.paused) { alert("Match is paused — resume it first to declare."); return; }
    if (!window.confirm(`Declare the innings now at ${innings.runs}/${innings.wickets}? This ends the innings immediately.`)) return;
    const updates = { completed: true, declared: true };
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
  };

  const handleStartSuperOver = async () => {
    if (!battingTeamId || !striker || !nonStriker || !bowler) {
      alert("Please select the batting team, both openers, and the bowler.");
      return;
    }
    setStarting(true);
    const bowlingTeamId = battingTeamId === selectedMatch.team1Id ? selectedMatch.team2Id : selectedMatch.team1Id;
    const inningsData = {
      inningsNumber: innings.inningsNumber + 1,
      battingTeamId,
      bowlingTeamId,
      striker,
      nonStriker,
      bowler,
      runs: 0,
      wickets: 0,
      overs: 0,
      ballsThisOver: 0,
      totalOvers: 1,
      isSuperOver: true,
      paused: false,
      abandoned: false,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    const inningsRef = await addDoc(collection(db, "matches", selectedMatch.id, "innings"), inningsData);
    setInnings({ id: inningsRef.id, ...inningsData });
    setBalls([]);
    setBattingTeamId("");
    setStriker("");
    setNonStriker("");
    setBowler("");
    setShowSuperOverForm(false);
    setStarting(false);
  };

  const handlePauseToggle = async () => {
    if (!innings) return;
    const updates = { paused: !innings.paused };
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
  };

  const handleAbandonMatch = async () => {
    if (!innings) return;
    if (!window.confirm("Are you sure you want to abandon this match? This cannot be undone.")) return;
    const updates = { abandoned: true, completed: true, paused: false };
    await updateDoc(doc(db, "matches", selectedMatch.id, "innings", innings.id), updates);
    setInnings(prev => ({ ...prev, ...updates }));
  };

  if (loading) return <div style={styles.loading}>Loading matches...</div>;

  if (selectedMatch) {
    if (selectedMatch.locked) {
      return (
        <div style={styles.page}>
          <div style={styles.container}>
            <button onClick={() => setSelectedMatch(null)} style={styles.backBtn}>← Back to match list</button>
            <div style={styles.card}>
              <h2 style={styles.title}>{getTeamName(selectedMatch.team1Id)} vs {getTeamName(selectedMatch.team2Id)}</h2>
              <p style={styles.subtitle}>{selectedMatch.date} {selectedMatch.time ? `• ${selectedMatch.time}` : ""} {selectedMatch.venue ? `• ${selectedMatch.venue}` : ""}</p>
              <p style={styles.placeholderText}>🔒 This match is locked. Ask the admin to open it before you can start scoring.</p>
            </div>
          </div>
        </div>
      );
    }

    const battingTeamPlayers = battingTeamId ? getTeamPlayers(battingTeamId) : [];
    const bowlingTeamId = battingTeamId ? (battingTeamId === selectedMatch.team1Id ? selectedMatch.team2Id : selectedMatch.team1Id) : "";
    const bowlingTeamPlayers = bowlingTeamId ? getTeamPlayers(bowlingTeamId) : [];

    const runLabel = extraType === "wide" ? "Additional runs (while wide)" :
                      extraType === "noball" ? "Bat runs off this no ball" :
                      extraType === "bye" ? "Bye runs" :
                      extraType === "legbye" ? "Leg bye runs" :
                      "Runs off this ball";

    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <button onClick={() => { setSelectedMatch(null); setInnings(null); setBattingTeamId(""); setStriker(""); setNonStriker(""); setBowler(""); setShowSecondInningsForm(false); }} style={styles.backBtn}>← Back to match list</button>

          <div style={styles.card}>
            <h2 style={styles.title}>{getTeamName(selectedMatch.team1Id)} vs {getTeamName(selectedMatch.team2Id)}</h2>
            <p style={styles.subtitle}>{selectedMatch.date} {selectedMatch.time ? `• ${selectedMatch.time}` : ""} {selectedMatch.venue ? `• ${selectedMatch.venue}` : ""}</p>

            {innings && (
              <div style={styles.commentaryBox}>
                <button onClick={() => setShowCommentary(!showCommentary)} style={styles.commentaryToggleBtn}>
                  {showCommentary ? "🎙 Hide Commentary ▴" : "🎙 Show Commentary ▾"}
                </button>
                {showCommentary && (
                  <>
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
                    <div style={styles.commentaryFeed}>
                      {commentary.length === 0 ? (
                        <p style={styles.placeholderText}>Commentary will appear here as you score.</p>
                      ) : (
                        [...commentary].reverse().map(c => (
                          <p key={c.id} style={c.persona === "energetic" ? styles.commentaryLineEnergetic : styles.commentaryLineExpert}>
                            <strong>{c.persona === "energetic" ? "🔥 " : "🧠 "}</strong>{c.text}
                          </p>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {innings && !innings.completed && (
              <div style={styles.matchControlsRow}>
                <button onClick={handlePauseToggle} style={innings.paused ? styles.resumeBtn : styles.pauseBtn}>
                  {innings.paused ? "▶ Resume Match" : "⏸ Pause Match"}
                </button>
                {!innings.target && !innings.isSuperOver && (
                  <button onClick={handleDeclareInnings} style={styles.declareBtn}>🏳 Declare Innings</button>
                )}
                <button onClick={handleAbandonMatch} style={styles.abandonBtn}>🚫 Abandon Match</button>
              </div>
            )}

            {innings?.paused && (
              <p style={styles.pausedNote}>⏸ Match is paused. Scoring is locked until you resume.</p>
            )}

            {checkingInnings ? (
              <p style={styles.placeholderText}>Checking match status...</p>
            ) : innings && innings.completed && innings.abandoned ? (
              <div>
                <div style={styles.scoreBox}>
                  <p style={styles.scoreNum}>{innings.runs}/{innings.wickets}</p>
                  <p style={styles.oversText}>{innings.overs}.{innings.ballsThisOver} overs</p>
                </div>
                <h3 style={styles.sectionTitle}>🚫 Match Abandoned</h3>
                <p style={styles.placeholderText}>This match was abandoned before it finished. Scoring is locked.</p>
              </div>
            ) : innings && innings.completed && !showSecondInningsForm ? (
              <div>
                <div style={styles.scoreBox}>
                  <p style={styles.scoreNum}>{innings.runs}/{innings.wickets}</p>
                  <p style={styles.oversText}>{innings.overs}.{innings.ballsThisOver} overs</p>
                </div>
                <h3 style={styles.sectionTitle}>
                  {!innings.target
                    ? (innings.isSuperOver ? "🏁 Super Over Complete!" : "🏁 1st Innings Complete!") + (innings.declared ? " (Declared)" : "")
                    : (innings.isSuperOver ? "🏁 Super Over Chase Complete!" : "🏁 2nd Innings Complete!")}
                </h3>
                <p style={styles.placeholderText}>{getTeamName(innings.battingTeamId)} scored {innings.runs}/{innings.wickets} off {innings.overs}.{innings.ballsThisOver} overs.</p>
                {!innings.target ? (
                  <>
                    <p style={styles.playerLine}>Target for {getTeamName(innings.bowlingTeamId)}: <strong>{innings.runs + 1}</strong> runs off {innings.totalOvers} over{innings.totalOvers === 1 ? "" : "s"}.</p>
                    <button onClick={() => setShowSecondInningsForm(true)} style={styles.startBtn}>
                      {innings.isSuperOver ? "Start the Super Over Chase" : "Start 2nd Innings"}
                    </button>
                  </>
                ) : innings.runs === innings.target - 1 ? (
                  <>
                    <p style={styles.playerLine}><strong>Scores are level!</strong> {getTeamName(innings.battingTeamId)} needed {innings.target} to win, they finished on {innings.runs}.</p>
                    <button onClick={() => { setBattingTeamId(""); setStriker(""); setNonStriker(""); setBowler(""); setShowSuperOverForm(true); }} style={styles.startBtn}>⚡ Start Super Over</button>
                  </>
                ) : (
                  <p style={styles.playerLine}><strong>{getMatchResultText()}</strong> — they were chasing a target of {innings.target}.</p>
                )}
                <button onClick={handleUndoLastBall} disabled={undoing || balls.length === 0} style={styles.undoBtn}>
                  {undoing ? "Undoing..." : "↩ Undo Last Ball"}
                </button>

                <button onClick={() => setShowOverHistory(!showOverHistory)} style={styles.undoBtn}>
                  {showOverHistory ? "Hide Over-by-Over" : "📖 View Over-by-Over"}
                </button>

                {showOverHistory && (
                  <div style={styles.overHistoryWrap}>
                    {getOversBreakdown(balls, innings.overs).map(o => (
                      <div key={o.overNumber} style={styles.overBlock}>
                        <p style={styles.overHeader}>Over {o.overNumber + 1}{o.isCurrent ? " (in progress)" : ""}</p>
                        <div style={styles.ballsRow}>
                          {o.balls.map(b => (
                            <span key={b.id} style={{...styles.ballPill, ...(b.isWicket ? styles.ballPillWicket : {}), ...(b.isBoundary ? styles.ballPillBoundary : {})}}>
                              {getBallLabel(b)}
                            </span>
                          ))}
                        </div>
                        {!o.isCurrent && <p style={styles.overSummary}>Runs: {o.runs} • Wickets: {o.wickets}</p>}
                      </div>
                    ))}
                  </div>
                )}

                <h3 style={styles.sectionTitle}>Extra (tap to select, tap again to remove)</h3>
              </div>
            ) : showSecondInningsForm ? (
              <div>
                <h3 style={styles.sectionTitle}>{innings.isSuperOver ? "Start the Super Over Chase" : "Start the 2nd Innings"}</h3>
                <p style={styles.placeholderText}>Now batting: <strong>{getTeamName(innings.bowlingTeamId)}</strong> — chasing {innings.runs + 1}</p>

                <label style={styles.label}>Striker (on strike)</label>
                <select style={styles.input} value={striker} onChange={e => { const val = e.target.value; setStriker(val); if (val && val === nonStriker) setNonStriker(""); }}>
                  <option value="">Select player...</option>
                  {getTeamPlayers(innings.bowlingTeamId).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                </select>

                <label style={styles.label}>Non-striker</label>
                <select style={styles.input} value={nonStriker} onChange={e => { const val = e.target.value; setNonStriker(val); if (val && val === striker) setStriker(""); }}>
                  <option value="">Select player...</option>
                  {getTeamPlayers(innings.bowlingTeamId).filter(p => p.uid !== striker).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                </select>

                <label style={styles.label}>Opening bowler</label>
                <select style={styles.input} value={bowler} onChange={e => setBowler(e.target.value)}>
                  <option value="">Select player...</option>
                  {getTeamPlayers(innings.battingTeamId).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                </select>

                <button onClick={handleStartSecondInnings} style={styles.startBtn} disabled={starting}>
                  {starting ? "Starting..." : (innings.isSuperOver ? "Start" : "Start 2nd Innings")}
                </button>
              </div>
            ) : showSuperOverForm ? (
              <div>
                <h3 style={styles.sectionTitle}>⚡ Start the Super Over</h3>
                <p style={styles.placeholderText}>1 over per side, innings ends if 2 wickets fall. Pick who's batting first:</p>

                <label style={styles.label}>Which team bats first?</label>
                <select style={styles.input} value={battingTeamId} onChange={e => { setBattingTeamId(e.target.value); setStriker(""); setNonStriker(""); setBowler(""); }}>
                  <option value="">Select batting team...</option>
                  <option value={selectedMatch.team1Id}>{getTeamName(selectedMatch.team1Id)}</option>
                  <option value={selectedMatch.team2Id}>{getTeamName(selectedMatch.team2Id)}</option>
                </select>

                {battingTeamId && (
                  <>
                    <label style={styles.label}>Striker (on strike)</label>
                    <select style={styles.input} value={striker} onChange={e => { const val = e.target.value; setStriker(val); if (val && val === nonStriker) setNonStriker(""); }}>
                      <option value="">Select player...</option>
                      {battingTeamPlayers.map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <label style={styles.label}>Non-striker</label>
                    <select style={styles.input} value={nonStriker} onChange={e => { const val = e.target.value; setNonStriker(val); if (val && val === striker) setStriker(""); }}>
                      <option value="">Select player...</option>
                      {battingTeamPlayers.filter(p => p.uid !== striker).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <label style={styles.label}>Opening bowler</label>
                    <select style={styles.input} value={bowler} onChange={e => setBowler(e.target.value)}>
                      <option value="">Select player...</option>
                      {bowlingTeamPlayers.map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <button onClick={handleStartSuperOver} style={styles.startBtn} disabled={starting}>
                      {starting ? "Starting..." : "Start"}
                    </button>
                  </>
                )}
              </div>
            ) : innings && !needNewBowler ? (
              <div style={styles.ncPage}>
                <style>{`
                  @keyframes ncShake { 0%,100% { transform: translateX(0); } 20% { transform: translateX(-6px); } 40% { transform: translateX(6px); } 60% { transform: translateX(-4px); } 80% { transform: translateX(4px); } }
                  @keyframes ncFadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
                  @keyframes ncRadioPop { 0% { transform: scale(0.4); } 60% { transform: scale(1.25); } 100% { transform: scale(1); } }
                  .ncPickerRow { transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease; }
                  .ncPickerRow:active { transform: scale(0.96); }
                  @keyframes ncFloatUp { 0% { opacity: 0; transform: translate(-50%, 0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -26px); } }
                  @keyframes ncBtnPop { 0% { transform: scale(1); } 40% { transform: scale(1.12); } 100% { transform: scale(1); } }
                  @keyframes ncScoreFlash { 0% { color: #f97316; transform: scale(1.08); } 100% { color: #111827; transform: scale(1); } }
                `}</style>

                <div style={styles.ncTopBar}>
                  <span style={styles.ncInningsLabel}>{getOrdinal(innings.inningsNumber)} Innings{innings.isSuperOver ? " • Super Over" : ""}</span>
                  <span style={styles.ncLiveBadge}>● LIVE</span>
                </div>

                <div style={styles.ncScoreCard}>
                  <span style={styles.ncTeamAbbr}>{getTeamAbbr(innings.battingTeamId)}</span>
                  <div key={scoreAnimKey} style={styles.ncScoreMid}>
                    <span key={`${innings.runs}-${innings.wickets}`} style={{...styles.ncScoreDigits, animation:"ncScoreFlash 0.5s ease"}}>{innings.runs}/{innings.wickets}</span>
                    <span style={styles.ncOversLine}>Overs {innings.overs}.{innings.ballsThisOver}{innings.totalOvers ? ` / ${innings.totalOvers}` : ""}</span>
                  </div>
                  <span style={styles.ncTeamAbbrDim}>{getTeamAbbr(innings.bowlingTeamId)}</span>
                </div>

                <p style={styles.ncStatsLine}>
                  CRR: {((innings.overs + innings.ballsThisOver / 6) > 0 ? (innings.runs / (innings.overs + innings.ballsThisOver / 6)) : 0).toFixed(2)}
                  {innings.totalOvers ? ` • Projected: ${Math.round((innings.overs + innings.ballsThisOver / 6) > 0 ? (innings.runs / (innings.overs + innings.ballsThisOver / 6)) * innings.totalOvers : 0)}` : ""}
                </p>
                {innings.isSuperOver && <p style={styles.superOverBadge}>⚡ Super Over — 2 wickets max</p>}
                {innings.target && (
                  <p style={styles.ncTargetLine}>
                    Target {innings.target} {innings.runs < innings.target ? `— need ${innings.target - innings.runs} more` : "— reached!"}
                  </p>
                )}
                <p style={styles.ncExtrasLine}>Extras: {getExtrasTotal()}</p>

                <p style={styles.ncSectionLabel}>BATTING</p>
                {[innings.striker, innings.nonStriker].map((uid, i) => {
                  const s = getBattingStats(uid);
                  const p = getPlayer(uid);
                  return (
                    <div key={uid} style={{...styles.ncPlayerCard, ...(i === 0 ? styles.ncPlayerCardActive : {})}}>
                      {p?.photoURL ? (
                        <img src={p.photoURL} alt={getPlayerName(uid)} style={{...styles.ncPlayerAvatar, borderColor: i === 0 ? "#f97316" : "#e5e7eb"}} />
                      ) : (
                        <div style={{...styles.ncPlayerAvatarFallback, background: i === 0 ? "#f97316" : "#94a3b8"}}>
                          {getPlayerName(uid).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div style={styles.ncPlayerInfo}>
                        <span style={styles.ncPlayerName}>{getPlayerName(uid)}{i === 0 ? "*" : ""}</span>
                        <span style={styles.ncPlayerSub}>4s: {s.fours} • 6s: {s.sixes} • SR: {s.strikeRate}</span>
                      </div>
                      <span style={styles.ncPlayerRuns}>{s.runs} <span style={styles.ncPlayerBalls}>({s.balls})</span></span>
                    </div>
                  );
                })}

                <p style={styles.ncSectionLabel}>BOWLING</p>
                <div style={styles.ncPlayerCard}>
                  {getPlayer(innings.bowler)?.photoURL ? (
                    <img src={getPlayer(innings.bowler).photoURL} alt={getPlayerName(innings.bowler)} style={styles.ncBowlerAvatar} />
                  ) : (
                    <div style={styles.ncBowlerAvatarFallback}>{getPlayerName(innings.bowler).charAt(0).toUpperCase()}</div>
                  )}
                  <div style={styles.ncPlayerInfo}>
                    <span style={styles.ncPlayerName}>{getPlayerName(innings.bowler)}</span>
                  </div>
                  {(() => { const bs = getBowlingRow(innings.bowler); return (
                    <div style={styles.ncBowlerStats}>
                      <div style={styles.ncStatCol}><span style={styles.ncStatNum}>{bs.oversBowled}</span><span style={styles.ncStatLabel}>Overs</span></div>
                      <div style={styles.ncStatCol}><span style={styles.ncStatNum}>{bs.runsConceded}</span><span style={styles.ncStatLabel}>Runs</span></div>
                      <div style={styles.ncStatCol}><span style={{...styles.ncStatNum, color:"#f97316"}}>{bs.wickets}</span><span style={styles.ncStatLabel}>Wickets</span></div>
                    </div>
                  ); })()}
                </div>
                {!bowlerInjuryActive && (
                  <button onClick={() => setBowlerInjuryActive(true)} style={styles.ncInjuredBtn}>Bowler injured?</button>
                )}

                {bowlerInjuryActive && (
                  <div style={styles.injuryBox}>
                    <p style={styles.placeholderText}>Who's coming in to bowl the rest of this over?</p>
                    <select style={styles.input} value={injuryBowlerChoice} onChange={e => setInjuryBowlerChoice(e.target.value)}>
                      <option value="">Select player...</option>
                      {getTeamPlayers(innings.bowlingTeamId).filter(p => p.uid !== innings.bowler).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>
                    <div style={styles.injuryBtnRow}>
                      <button onClick={handleBowlerInjured} disabled={!injuryBowlerChoice} style={styles.startBtn}>Confirm</button>
                      <button onClick={() => { setBowlerInjuryActive(false); setInjuryBowlerChoice(""); }} style={{...styles.undoBtn, background:"#ffffff", color:"#6b7280", border:"1px solid #e5e7eb"}}>Cancel</button>
                    </div>
                  </div>
                )}

                <p style={styles.ncSectionLabel}>THIS OVER</p>
                <div style={styles.ncBallsRow}>
                  {balls.filter(b => b.over === innings.overs).length === 0 ? (
                    <span style={styles.ncPlaceholder}>No balls bowled yet this over.</span>
                  ) : (
                    balls.filter(b => b.over === innings.overs).map(b => (
                      <span key={b.id} style={{...styles.ncBallPill, ...(b.isWicket ? styles.ncBallPillWicket : {}), ...(b.isBoundary ? styles.ncBallPillBoundary : {})}}>
                        {getBallLabel(b)}
                      </span>
                    ))
                  )}
                </div>

                <div style={styles.ncViewBtnRow}>
                  <button onClick={() => setShowScorecard(!showScorecard)} style={styles.ncViewBtn}>
                    {showScorecard ? "Hide Scorecard" : "📋 View Scorecard"}
                  </button>
                  <button onClick={() => setShowOverHistory(!showOverHistory)} style={styles.ncViewBtn}>
                    {showOverHistory ? "Hide Over-by-Over" : "📖 View Over-by-Over"}
                  </button>
                </div>

                {showScorecard && (
                  <div style={styles.scorecardWrap}>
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
                          {getBattingOrder().map(uid => {
                            const row = getBattingRow(uid);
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
                          {getBowlerOrder().map(uid => {
                            const row = getBowlingRow(uid);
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
                    {getFallOfWickets().length > 0 && (
                      <p style={styles.fowLine}>
                        <strong>Fall of wickets:</strong> {getFallOfWickets().map(f => `${f.score}-${f.wicketNumber} (${getPlayerName(f.batsman)}, ${f.over} ov)`).join(", ")}
                      </p>
                    )}
                  </div>
                )}

                {showOverHistory && (
                  <div style={styles.overHistoryWrap}>
                    {getOversBreakdown(balls, innings.overs).map(o => (
                      <div key={o.overNumber} style={styles.overBlock}>
                        <p style={styles.overHeader}>Over {o.overNumber + 1}{o.isCurrent ? " (in progress)" : ""}</p>
                        <div style={styles.ballsRow}>
                          {o.balls.map(b => (
                            <span key={b.id} style={{...styles.ballPill, ...(b.isWicket ? styles.ballPillWicket : {}), ...(b.isBoundary ? styles.ballPillBoundary : {})}}>
                              {getBallLabel(b)}
                            </span>
                          ))}
                        </div>
                        {!o.isCurrent && <p style={styles.overSummary}>Runs: {o.runs} • Wickets: {o.wickets}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {!wicketActive && (
                  <>
                    <p style={styles.ncRunLabel}>{runLabel}</p>
                    <div style={styles.ncRunGrid}>
                      {[0, 1, 2, 3, 4, 5, 6].map(r => (
                        <div key={r} style={{ position:"relative" }}>
                          {boundaryFx && boundaryFx.value === r && (
                            <span key={boundaryFx.id} style={styles.ncBoundaryFx}>+{r}</span>
                          )}
                          <button
                            onClick={() => { handleRecordBall(r); if (r === 4 || r === 6) triggerBoundaryFx(r); }}
                            disabled={recordingBall}
                            style={{
                              ...styles.ncRunBtn,
                              ...(r === 4 ? styles.ncRunBtnFour : {}),
                              ...(r === 6 ? styles.ncRunBtnSix : {}),
                              ...(boundaryFx && boundaryFx.value === r ? { animation:"ncBtnPop 0.35s ease" } : {}),
                            }}
                          >
                            {r}
                          </button>
                        </div>
                      ))}
                    </div>
                    <div style={styles.ncActionGrid}>
                      {!extraType && (
                        <>
                          <button onClick={() => handleRecordBall(1, true)} disabled={recordingBall} style={styles.ncActionBtn}>1D</button>
                          <button onClick={() => handleRecordBall(2, true)} disabled={recordingBall} style={styles.ncActionBtn}>2D</button>
                        </>
                      )}
                      {[["wide", "Wide"], ["noball", "No Ball"], ["bye", "Bye"], ["legbye", "Leg Bye"]].map(([key, label]) => (
                        <button
                          key={key}
                          onClick={() => setExtraType(extraType === key ? null : key)}
                          style={{...styles.ncActionBtn, ...(extraType === key ? styles.ncActionBtnActive : {})}}
                        >
                          {label}
                        </button>
                      ))}
                      <button onClick={handleUndoLastBall} disabled={undoing || balls.length === 0} style={styles.ncActionBtn}>
                        {undoing ? "..." : "↩ Undo"}
                      </button>
                    </div>
                  </>
                )}

                <button
                  onClick={handleOutClick}
                  style={{...styles.ncOutBtn, animation: outShaking ? "ncShake 0.4s" : "none"}}
                >
                  {wicketActive ? "Cancel" : "OUT 🔴"}
                </button>

                {wicketActive && (
                  <div style={styles.wicketBox}>
                    <label style={{...styles.label, color:"#374151"}}>How out?</label>
                    <Picker
                      options={DISMISSAL_TYPES.map(t => ({ value: t, label: t }))}
                      value={wicketType}
                      onSelect={setWicketType}
                    />

                    {(wicketType === "Run Out" || wicketType === "Retired Hurt" || wicketType === "Retired Out") && (
                      <>
                        <label style={{...styles.label, color:"#374151"}}>Who got out?</label>
                        <Picker
                          options={[
                            { value: "striker", label: `${getPlayerName(innings.striker)} (striker)` },
                            { value: "nonStriker", label: `${getPlayerName(innings.nonStriker)} (non-striker)` },
                          ]}
                          value={outBatsman}
                          onSelect={setOutBatsman}
                        />

                        {wicketType === "Run Out" && (
                          <>
                            <label style={{...styles.label, color:"#374151"}}>Runs completed before the run out</label>
                            <input type="number" min="0" value={runOutRuns} onChange={e => setRunOutRuns(e.target.value)} style={{...styles.input, background:"#ffffff", color:"#111827", border:"1px solid #e5e7eb"}} />
                          </>
                        )}
                      </>
                    )}
                    {(wicketType === "Caught" || wicketType === "Run Out") && (
                      <>
                        <label style={{...styles.label, color:"#374151"}}>Fielder</label>
                        <Picker
                          options={getTeamPlayers(innings.bowlingTeamId).map(p => ({ value: p.uid, label: p.name }))}
                          value={wicketFielder}
                          onSelect={setWicketFielder}
                        />
                      </>
                    )}

                    {wicketType && (
                      <>
                        {getAvailableBatsmen().length > 0 ? (
                          <>
                            <label style={{...styles.label, color:"#374151"}}>New batsman coming in</label>
                            <Picker
                              options={getAvailableBatsmen().map(p => ({ value: p.uid, label: p.name }))}
                              value={newBatsman}
                              onSelect={setNewBatsman}
                            />
                          </>
                        ) : (
                          <p style={{...styles.placeholderText, color:"#6b7280"}}>
                            {wicketType === "Retired Hurt"
                              ? "No other batsmen currently available to bat."
                              : "No batsmen left — confirming this will end the innings (all out)."}
                          </p>
                        )}

                        <button onClick={handleRecordWicket} disabled={recordingBall} style={styles.confirmWicketBtn}>
                          {recordingBall ? "Recording..." : "Confirm Wicket"}
                        </button>
                      </>
                    )}
                  </div>
                )}

                <button onClick={() => setShowMoreOptions(!showMoreOptions)} style={styles.moreToggleBtn}>
                  {showMoreOptions ? "▲ Fewer options" : "▼ More — overthrow, penalty runs"}
                </button>

                {showMoreOptions && (
                  <div style={styles.moreOptionsBox}>
                    {!extraType && !wicketActive && (
                      <div style={styles.overthrowRow}>
                        <button
                          onClick={() => { setOverthrowActive(!overthrowActive); setOverthrowRuns(0); }}
                          style={{...styles.extraBtnCompact, ...(overthrowActive ? styles.extraBtnActive : {})}}
                        >
                          Overthrow
                        </button>
                        {overthrowActive && (
                          <input
                            type="number"
                            min="0"
                            value={overthrowRuns}
                            onChange={e => setOverthrowRuns(e.target.value)}
                            placeholder="Extra runs"
                            style={styles.overthrowInput}
                          />
                        )}
                      </div>
                    )}

                    <div style={styles.penaltyBox}>
                      <h3 style={styles.sectionTitle}>Award Penalty Runs</h3>
                      <div style={styles.penaltyRow}>
                        <input
                          type="number"
                          min="1"
                          value={penaltyRuns}
                          onChange={e => setPenaltyRuns(e.target.value)}
                          style={styles.overthrowInput}
                        />
                        <button onClick={handleAwardPenalty} disabled={awardingPenalty} style={styles.penaltyBtn}>
                          {awardingPenalty ? "Awarding..." : "Award"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : innings && needNewBowler ? (
              <div style={styles.ncPage}>
                <p style={{...styles.placeholderText, color:"#374151", marginBottom:"14px"}}>Over complete! Select the new bowler to continue:</p>
                <Picker
                  options={getTeamPlayers(innings.bowlingTeamId).map(p => ({ value: p.uid, label: p.name }))}
                  value={newBowlerChoice}
                  onSelect={setNewBowlerChoice}
                />
                <button onClick={handleSelectNewBowler} style={styles.startBtn}>Continue</button>
                <button onClick={handleUndoLastBall} disabled={undoing || balls.length === 0} style={{...styles.undoBtn, background:"#ffffff", color:"#6b7280", border:"1px solid #e5e7eb", marginTop:"12px"}}>
                  {undoing ? "Undoing..." : "↩ Undo Last Ball (that ended the over)"}
                </button>
              </div>
            ) : (
              <div>
                <h3 style={styles.sectionTitle}>Start the 1st Innings</h3>

                <label style={styles.label}>Which team is batting first?</label>
                <select style={styles.input} value={battingTeamId} onChange={e => { setBattingTeamId(e.target.value); setStriker(""); setNonStriker(""); setBowler(""); }}>
                  <option value="">Select batting team...</option>
                  <option value={selectedMatch.team1Id}>{getTeamName(selectedMatch.team1Id)}</option>
                  <option value={selectedMatch.team2Id}>{getTeamName(selectedMatch.team2Id)}</option>
                </select>

                {battingTeamId && (
                  <>
                    <label style={styles.label}>Striker (on strike)</label>
                    <select style={styles.input} value={striker} onChange={e => { const val = e.target.value; setStriker(val); if (val && val === nonStriker) setNonStriker(""); }}>
                      <option value="">Select player...</option>
                      {battingTeamPlayers.map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <label style={styles.label}>Non-striker</label>
                    <select style={styles.input} value={nonStriker} onChange={e => { const val = e.target.value; setNonStriker(val); if (val && val === striker) setStriker(""); }}>
                      <option value="">Select player...</option>
                      {battingTeamPlayers.filter(p => p.uid !== striker).map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <label style={styles.label}>Opening bowler</label>
                    <select style={styles.input} value={bowler} onChange={e => setBowler(e.target.value)}>
                      <option value="">Select player...</option>
                      {bowlingTeamPlayers.map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}
                    </select>

                    <label style={styles.label}>Total overs for this match (e.g. 20)</label>
                    <input type="number" min="1" style={styles.input} value={totalOvers} onChange={e => setTotalOvers(e.target.value)} placeholder="e.g. 20" />

                    <button onClick={handleStartInnings} style={styles.startBtn} disabled={starting}>
                      {starting ? "Starting..." : "Start"}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h2 style={styles.title}>🏏 Select a match to score</h2>
        {matches.length === 0 ? (
          <p style={styles.empty}>No matches available. Add one from the Admin Dashboard's Schedule tab first.</p>
        ) : (
          <div style={styles.list}>
            {matches.map(m => (
              <button key={m.id} onClick={() => setSelectedMatch(m)} style={styles.matchCard}>
                <span style={styles.matchTeams}>{getTeamName(m.team1Id)} vs {getTeamName(m.team2Id)}</span>
                <span style={{display:"flex", alignItems:"center", gap:"10px"}}>
                  <span style={m.locked ? styles.lockedBadge : styles.openBadge}>{m.locked ? "🔒 Locked" : "🔓 Open"}</span>
                  <span style={styles.matchDate}>{m.date}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight:"100vh", width:"100vw", marginLeft:"calc(50% - 50vw)", boxSizing:"border-box", background:"linear-gradient(180deg, #0b1220 0%, #111827 100%)", padding:"16px 12px", fontFamily:"'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  container: { maxWidth:"700px", margin:"0 auto" },
  loading: { minHeight:"100vh", width:"100vw", marginLeft:"calc(50% - 50vw)", boxSizing:"border-box", display:"flex", alignItems:"center", justifyContent:"center", color:"#94a3b8", background:"linear-gradient(180deg, #0b1220 0%, #111827 100%)" },
  title: { color:"white", fontSize:"22px", fontWeight:"700", margin:"0 0 20px" },
  empty: { color:"#94a3b8", textAlign:"center", padding:"40px" },
  list: { display:"flex", flexDirection:"column", gap:"12px" },
  matchCard: { background:"#161f30", border:"1px solid #243046", borderRadius:"16px", padding:"16px 20px", display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer", fontSize:"14px", fontFamily:"inherit", textAlign:"left" },
  matchTeams: { fontWeight:"700", color:"white" },
  matchDate: { color:"#94a3b8", fontSize:"13px" },
  lockedBadge: { color:"#f87171", fontSize:"12px", fontWeight:"700" },
  openBadge: { color:"#4ade80", fontSize:"12px", fontWeight:"700" },
  backBtn: { background:"none", border:"none", color:"#f97316", fontSize:"14px", fontWeight:"600", cursor:"pointer", padding:"0", marginBottom:"16px" },
  card: { background:"#161f30", border:"1px solid #243046", borderRadius:"20px", padding:"20px", boxShadow:"0 8px 30px rgba(0,0,0,0.35)" },
  subtitle: { color:"#94a3b8", fontSize:"14px", margin:"0 0 20px" },
  placeholderText: { color:"#64748b", fontStyle:"italic" },
  sectionTitle: { color:"white", fontSize:"16px", fontWeight:"700", margin:"20px 0 12px" },
  label: { display:"block", color:"#94a3b8", fontSize:"13px", fontWeight:"600", margin:"10px 0 5px" },
  input: { width:"100%", padding:"10px 14px", borderRadius:"10px", border:"1px solid #334155", background:"#0f172a", color:"white", fontSize:"14px", boxSizing:"border-box", outline:"none" },
  startBtn: { background:"#f97316", color:"white", border:"none", padding:"12px 28px", borderRadius:"12px", fontSize:"14px", fontWeight:"700", cursor:"pointer", marginTop:"20px" },
  scoreBox: { background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"16px", padding:"20px", textAlign:"center", marginBottom:"20px" },
  scoreNum: { color:"#111827", fontSize:"36px", fontWeight:"800", margin:"0" },
  oversText: { color:"#6b7280", fontSize:"14px", margin:"4px 0 0" },
  playersRow: { marginBottom:"12px" },
  playerLine: { color:"#cbd5e1", fontSize:"14px", margin:"4px 0" },
  statsBox: { background:"#161f30", borderRadius:"10px", padding:"12px 16px", marginBottom:"16px" },
  statsLine: { color:"#cbd5e1", fontSize:"13px", margin:"4px 0" },
  runButtons: { display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:"10px" },
  runBtn: { background:"#f97316", color:"white", border:"none", padding:"16px", borderRadius:"12px", fontSize:"20px", fontWeight:"800", cursor:"pointer" },
  zoneBtn: { background:"#16a34a", color:"white", border:"none", padding:"16px", borderRadius:"12px", fontSize:"20px", fontWeight:"800", cursor:"pointer" },
  extraButtons: { display:"flex", gap:"8px", flexWrap:"wrap" },
  extraBtn: { background:"#161f30", color:"#cbd5e1", border:"1px solid #334155", padding:"10px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"600", cursor:"pointer" },
  extraBtnActive: { background:"#f97316", color:"white", borderColor:"#f97316" },
  overthrowRow: { display:"flex", gap:"10px", alignItems:"center", marginTop:"12px" },
  overthrowInput: { width:"100px", padding:"9px 12px", borderRadius:"10px", border:"1px solid #334155", background:"#0f172a", color:"white", fontSize:"14px", boxSizing:"border-box", outline:"none" },
  penaltyBox: { marginTop:"12px", paddingTop:"16px", borderTop:"1px solid #243046" },
  penaltyRow: { display:"flex", gap:"10px", alignItems:"center" },
  penaltyBtn: { background:"#dc2626", color:"white", border:"none", padding:"10px 20px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  wicketToggleRow: { marginTop:"16px" },
  wicketToggleBtn: { background:"#161f30", color:"#f87171", border:"1px solid #dc2626", padding:"10px 20px", borderRadius:"10px", fontSize:"14px", fontWeight:"700", cursor:"pointer" },
  wicketToggleBtnActive: { background:"#dc2626", color:"white" },
  wicketBox: { background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"14px", padding:"16px", marginTop:"12px" },
  confirmWicketBtn: { background:"#dc2626", color:"white", border:"none", padding:"12px 28px", borderRadius:"12px", fontSize:"14px", fontWeight:"700", cursor:"pointer", marginTop:"12px" },
  undoBtn: { background:"#161f30", color:"#94a3b8", border:"1px solid #334155", padding:"9px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"600", cursor:"pointer", marginBottom:"16px" },
  scorecardToggleBtn: { background:"#161f30", color:"#f97316", border:"1px solid #f97316", padding:"10px 20px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer", marginTop:"12px", marginBottom:"16px" },
  scorecardWrap: { marginTop:"12px", marginBottom:"16px" },
  table: { width:"100%", borderCollapse:"collapse", fontSize:"13px" },
  th: { textAlign:"left", color:"#94a3b8", fontWeight:"600", padding:"8px 10px", borderBottom:"2px solid #243046", fontSize:"11px", textTransform:"uppercase", whiteSpace:"nowrap" },
  thNum: { textAlign:"right", color:"#94a3b8", fontWeight:"600", padding:"8px 10px", borderBottom:"2px solid #243046", fontSize:"11px", textTransform:"uppercase", whiteSpace:"nowrap" },
  td: { padding:"8px 10px", borderBottom:"1px solid #1e293b", color:"#e2e8f0", whiteSpace:"nowrap" },
  tdNum: { padding:"8px 10px", borderBottom:"1px solid #1e293b", color:"#e2e8f0", textAlign:"right" },
  fowLine: { color:"#94a3b8", fontSize:"12px", marginTop:"10px", lineHeight:"1.6" },
  overHistoryWrap: { maxHeight:"400px", overflowY:"auto", marginBottom:"16px", background:"#0f172a", border:"1px solid #243046", borderRadius:"12px", padding:"12px" },
  overBlock: { marginBottom:"14px", paddingBottom:"12px", borderBottom:"1px solid #243046" },
  overHeader: { color:"white", fontSize:"13px", fontWeight:"700", margin:"0 0 8px" },
  overSummary: { color:"#94a3b8", fontSize:"12px", margin:"6px 0 0" },
  ballsRow: { display:"flex", flexWrap:"wrap", gap:"8px" },
  ballPill: { display:"inline-flex", alignItems:"center", justifyContent:"center", minWidth:"32px", height:"32px", borderRadius:"50%", background:"#1e293b", color:"#e2e8f0", fontSize:"13px", fontWeight:"700", padding:"0 8px" },
  ballPillBoundary: { background:"#16a34a", color:"white" },
  ballPillWicket: { background:"#dc2626", color:"white" },
  matchControlsRow: { display:"flex", gap:"10px", marginBottom:"12px", flexWrap:"wrap" },
  pauseBtn: { background:"#ffffff", color:"#b45309", border:"1px solid #fbbf24", padding:"9px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  resumeBtn: { background:"#16a34a", color:"white", border:"none", padding:"9px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  abandonBtn: { background:"#ffffff", color:"#dc2626", border:"1px solid #dc2626", padding:"9px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  declareBtn: { background:"#ffffff", color:"#4338ca", border:"1px solid #818cf8", padding:"9px 18px", borderRadius:"10px", fontSize:"13px", fontWeight:"700", cursor:"pointer" },
  pausedNote: { background:"#fff7ed", border:"1px solid #fdba74", color:"#c2410c", padding:"10px 14px", borderRadius:"10px", fontSize:"13px", fontWeight:"600", marginBottom:"16px" },
  commentaryBox: { background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"14px", padding:"10px 12px", marginBottom:"12px" },
  commentaryToggleBtn: { background:"#ffffff", color:"#374151", border:"1px solid #e5e7eb", padding:"8px 14px", borderRadius:"10px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  commentaryControls: { display:"flex", gap:"6px", flexWrap:"wrap", alignItems:"center", marginTop:"10px" },
  commentaryBtn: { background:"#ffffff", color:"#374151", border:"1px solid #e5e7eb", padding:"6px 12px", borderRadius:"10px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  commentaryVoiceSelect: { border:"1px solid #e5e7eb", background:"#ffffff", color:"#111827", borderRadius:"10px", padding:"6px 8px", fontSize:"12px", fontFamily:"inherit", maxWidth:"180px" },
  commentaryFeed: { maxHeight:"220px", overflowY:"auto", display:"flex", flexDirection:"column", gap:"8px", marginTop:"10px" },
  commentaryLineEnergetic: { background:"#fff7ed", border:"1px solid #fdba74", borderRadius:"10px", padding:"8px 10px", color:"#c2410c", fontSize:"13px", margin:"0", lineHeight:"1.5" },
  commentaryLineExpert: { background:"#eff6ff", border:"1px solid #93c5fd", borderRadius:"10px", padding:"8px 10px", color:"#1d4ed8", fontSize:"13px", margin:"0", lineHeight:"1.5" },

  scoreBoxCompact: { background:"#0b1220", borderRadius:"10px", padding:"12px 16px", marginBottom:"10px" },
  scoreTopRow: { display:"flex", justifyContent:"center", alignItems:"baseline", gap:"10px", flexWrap:"wrap" },
  scoreNumCompact: { color:"white", fontSize:"26px", fontWeight:"800" },
  oversTextCompact: { color:"#94a3b8", fontSize:"13px" },
  targetLineCompact: { color:"#fbbf24", fontSize:"12px", fontWeight:"600", textAlign:"center", margin:"4px 0 0" },
  superOverBadge: { color:"#a78bfa", fontSize:"12px", fontWeight:"700", textAlign:"center", margin:"4px 0 0" },
  playersLineCompact: { display:"flex", flexWrap:"wrap", gap:"6px", marginBottom:"10px" },
  batsmanChip: { background:"#161f30", color:"white", fontSize:"12px", padding:"5px 10px", borderRadius:"14px" },
  bowlerChip: { background:"#161f30", color:"#94a3b8", fontSize:"12px", padding:"5px 10px", borderRadius:"14px" },
  extrasTextCompact: { color:"#94a3b8", fontSize:"12px", textAlign:"center", margin:"4px 0 0" },
  injuredBtn: { background:"#1e1308", color:"#fbbf24", border:"none", fontSize:"11px", padding:"5px 10px", borderRadius:"14px", fontWeight:"600", cursor:"pointer" },
  injuryBox: { background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"10px", padding:"12px", marginBottom:"12px" },
  injuryBtnRow: { display:"flex", gap:"10px", marginTop:"10px" },
  extraBtnCompact: { background:"#161f30", color:"#cbd5e1", border:"1px solid #334155", padding:"8px 12px", borderRadius:"10px", fontSize:"12px", fontWeight:"600", cursor:"pointer" },
  wicketToggleBtnCompact: { background:"#161f30", color:"#f87171", border:"1px solid #dc2626", padding:"8px 12px", borderRadius:"10px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  runLabelCompact: { color:"#94a3b8", fontSize:"11px", fontWeight:"700", textTransform:"uppercase", textAlign:"center", margin:"12px 0 6px" },
  runGrid3: { display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:"8px" },
  runBtnCompact: { background:"#f97316", color:"white", border:"none", padding:"14px 6px", borderRadius:"12px", fontSize:"18px", fontWeight:"800", cursor:"pointer" },
  zoneBtnCompact: { background:"#16a34a", color:"white", border:"none", padding:"14px 6px", borderRadius:"12px", fontSize:"14px", fontWeight:"800", cursor:"pointer" },
  moreToggleBtn: { width:"100%", background:"#161f30", color:"#94a3b8", border:"1px dashed #334155", padding:"10px", borderRadius:"10px", fontSize:"12px", fontWeight:"600", cursor:"pointer", marginTop:"12px" },
  moreOptionsBox: { marginTop:"10px", padding:"12px", background:"#161f30", border:"1px solid #243046", borderRadius:"12px" },

  // Natural Cool redesign — main live scoring screen
  ncPage: { fontFamily:"'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", background:"#f7f8fa" },
  ncTopBar: { display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:"14px" },
  ncInningsLabel: { color:"#6b7280", fontSize:"13px", fontWeight:"600" },
  ncLiveBadge: { color:"#f97316", fontSize:"12px", fontWeight:"800", letterSpacing:"0.5px" },
  ncScoreCard: { display:"flex", alignItems:"center", justifyContent:"space-between", background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"16px", padding:"18px 16px", marginBottom:"10px" },
  ncTeamAbbr: { color:"#111827", fontSize:"15px", fontWeight:"800", letterSpacing:"0.5px" },
  ncTeamAbbrDim: { color:"#9ca3af", fontSize:"15px", fontWeight:"800", letterSpacing:"0.5px" },
  ncScoreMid: { display:"flex", flexDirection:"column", alignItems:"center", gap:"4px", animation:"ncFadeUp 0.35s ease-out" },
  ncScoreDigits: { color:"#111827", fontSize:"32px", fontWeight:"800", letterSpacing:"0.5px" },
  ncBoundaryFx: { position:"absolute", top:"-22px", left:"50%", transform:"translateX(-50%)", color:"#16a34a", fontWeight:"800", fontSize:"14px", animation:"ncFloatUp 0.9s ease-out forwards", pointerEvents:"none" },
  ncOversLine: { color:"#6b7280", fontSize:"12px", fontWeight:"600" },
  ncStatsLine: { color:"#6b7280", fontSize:"12px", textAlign:"center", margin:"0 0 2px", lineHeight:"1.3" },
  ncTargetLine: { color:"#d97706", fontSize:"12px", fontWeight:"700", textAlign:"center", margin:"2px 0", lineHeight:"1.3" },
  ncExtrasLine: { color:"#9ca3af", fontSize:"11px", textAlign:"center", margin:"2px 0 8px", lineHeight:"1.3" },
  ncSectionLabel: { color:"#9ca3af", fontSize:"11px", fontWeight:"800", letterSpacing:"1px", margin:"8px 0 8px" },
  ncPlayerCard: { display:"flex", alignItems:"center", gap:"12px", background:"#ffffff", border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", borderRadius:"14px", padding:"12px 14px", marginBottom:"8px", borderLeft:"4px solid #e5e7eb" },
  ncPlayerCardActive: { borderLeft:"4px solid #f97316" },
  ncPlayerIcon: { fontSize:"16px" },
  ncPlayerAvatar: { width:"38px", height:"38px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e5e7eb", flexShrink:"0" },
  ncPlayerAvatarFallback: { width:"38px", height:"38px", borderRadius:"50%", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"14px", flexShrink:"0" },
  ncBowlerAvatar: { width:"34px", height:"34px", borderRadius:"50%", objectFit:"cover", border:"2px solid #e5e7eb", flexShrink:"0" },
  ncBowlerAvatarFallback: { width:"34px", height:"34px", borderRadius:"50%", background:"#94a3b8", color:"white", display:"flex", alignItems:"center", justifyContent:"center", fontWeight:"700", fontSize:"13px", flexShrink:"0" },
  ncPlayerInfo: { flex:"1", display:"flex", flexDirection:"column", gap:"2px" },
  ncPlayerName: { color:"#111827", fontSize:"14px", fontWeight:"700" },
  ncPlayerSub: { color:"#9ca3af", fontSize:"11px" },
  ncPlayerRuns: { color:"#111827", fontSize:"17px", fontWeight:"800" },
  ncPlayerBalls: { color:"#9ca3af", fontSize:"12px", fontWeight:"600" },
  ncBowlerStats: { display:"flex", gap:"18px" },
  ncStatCol: { display:"flex", flexDirection:"column", alignItems:"center", gap:"2px" },
  ncStatNum: { color:"#111827", fontSize:"14px", fontWeight:"800" },
  ncStatLabel: { color:"#9ca3af", fontSize:"10px" },
  ncInjuredBtn: { width:"100%", background:"#fff7ed", color:"#c2410c", border:"1px solid #fdba74", padding:"8px", borderRadius:"10px", fontSize:"11px", fontWeight:"700", cursor:"pointer", marginBottom:"14px" },
  ncBallsRow: { display:"flex", gap:"8px", flexWrap:"wrap", marginBottom:"12px" },
  ncPlaceholder: { color:"#9ca3af", fontSize:"12px" },
  ncBallPill: { display:"inline-flex", alignItems:"center", justifyContent:"center", minWidth:"30px", height:"30px", borderRadius:"50%", background:"#f3f4f6", border:"1px solid #e5e7eb", color:"#374151", fontSize:"12px", fontWeight:"700", padding:"0 6px" },
  ncBallPillBoundary: { background:"#16a34a", color:"white", border:"none" },
  ncBallPillWicket: { background:"#dc2626", color:"white", border:"none" },
  ncViewBtnRow: { display:"flex", gap:"10px", marginBottom:"18px" },
  ncViewBtn: { flex:"1", background:"#ffffff", color:"#6b7280", border:"1px solid #e5e7eb", padding:"9px", borderRadius:"12px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  ncRunLabel: { color:"#9ca3af", fontSize:"11px", fontWeight:"700", textTransform:"uppercase", textAlign:"center", margin:"4px 0 8px" },
  ncRunGrid: { display:"grid", gridTemplateColumns:"repeat(7, 1fr)", gap:"6px", marginBottom:"10px" },
  ncActionGrid: { display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:"8px", marginBottom:"12px" },
  ncRunBtn: { background:"#ffffff", color:"#111827", border:"1px solid #e5e7eb", padding:"12px 4px", borderRadius:"12px", fontSize:"16px", fontWeight:"800", cursor:"pointer" },
  ncRunBtnFour: { background:"#bbf7d0", color:"#166534", border:"none" },
  ncRunBtnSix: { background:"#16a34a", color:"white", border:"none" },
  ncActionBtn: { background:"#ffffff", color:"#374151", border:"1px solid #e5e7eb", padding:"11px 6px", borderRadius:"12px", fontSize:"12px", fontWeight:"700", cursor:"pointer" },
  ncActionBtnActive: { background:"#f97316", color:"white", border:"none" },
  ncOutBtn: { width:"100%", background:"#dc2626", color:"white", border:"none", padding:"16px", borderRadius:"14px", fontSize:"16px", fontWeight:"800", cursor:"pointer", marginBottom:"14px" },
};