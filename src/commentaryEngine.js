// commentaryEngine.js
// Free, local, template-based "AI-style" cricket commentary.
// No external API calls, no cost — everything is generated from your own
// match data that's already stored in Firestore.

// ---------- Commentary templates (Hinglish, Roman script) ----------
// Two personas: "energetic" (crowd-hyping) and "expert" (calm, tactical)
const TEMPLATES = {
  four: {
    energetic: [
      "FOUR! {batsman} ne bilkul perfect timing se ball ko boundary ke paar bhej diya!",
      "Kya shot hai! {batsman} ne {bowler} ki ball par chaar rakadke lagaya!",
      "Boundary! Crowd is on its feet for {batsman} right now!",
      "Cracking shot from {batsman} — ball race karke boundary tak chali gayi!",
      "{batsman} in full flow! Ek aur shandaar boundary!",
    ],
    expert: [
      "Excellent placement from {batsman}, found the gap perfectly there.",
      "Good use of the crease by {batsman} — {bowler} will want that one back.",
      "Textbook drive from {batsman}, all timing, no risk involved.",
      "Smart cricket from {batsman}, punishing anything slightly off length.",
      "That's a well-constructed boundary — {batsman} reading the length early.",
    ],
  },
  six: {
    energetic: [
      "SIX! {batsman} ne ball ko stadium ke bahar hi bhej diya!",
      "Maximum! Kya power hai {batsman} ke bat mein!",
      "Out of the park! {bowler} bilkul dekhta reh gaya!",
      "Bahut bada SIX! Poora crowd udd gaya hai!",
      "{batsman} muscles that one away for a huge six!",
    ],
    expert: [
      "Beautifully timed, {batsman} simply used the bowler's pace there.",
      "That's clean hitting from {batsman}, full extension through the shot.",
      "{bowler} drifted onto the pads and {batsman} punished it in style.",
      "Calculated aggression from {batsman} — picked the length very early.",
      "Composed six from {batsman}, no urgency needed in that swing.",
    ],
  },
  wicketBowled: {
    energetic: [
      "BOWLED HIM! {bowler} ne stumps bikhera diye {batsman} ke!",
      "Clean bowled! {batsman} ko kuch samajh hi nahi aaya!",
      "What a delivery by {bowler}! Timber gaya hai!",
      "Gone! {batsman} completely beaten, stumps cartwheeling!",
    ],
    expert: [
      "Perfect line and length from {bowler}, {batsman} left with no answer.",
      "That's a well-set-up dismissal — {bowler} building pressure over overs.",
      "{batsman} misjudged the length there, and it cost him the stumps.",
      "Classic bowling — {bowler} hits the top of off stump.",
    ],
  },
  wicketCaught: {
    energetic: [
      "CAUGHT! {fielder} ne shandaar catch pakda hai!",
      "Out! {batsman} ka mehenga shot, {fielder} ne safely le liya!",
      "Gone! Straight into the hands of {fielder}!",
      "What a moment! {bowler} strikes, {fielder} finishes it off!",
    ],
    expert: [
      "Good take by {fielder}, {batsman} didn't get the elevation he wanted.",
      "{bowler} sets the trap and {batsman} falls right into it.",
      "Soft dismissal really — {batsman} needed to keep that one down.",
      "Smart bowling change paying off, {fielder} completing the catch.",
    ],
  },
  wicketLbw: {
    energetic: [
      "LBW! Umpire ki ungli uthi hai, {batsman} ka kaam tamam!",
      "Plumb in front! {bowler} ne perfect line pe daala!",
      "Out! {batsman} pad ke saamne phas gaya!",
    ],
    expert: [
      "That looked out from the moment it hit the pad — good decision.",
      "{bowler} nailed the line there, {batsman} beaten for pace.",
      "Excellent bowling — hitting the stumps in line, tough to survive that.",
    ],
  },
  wicketStumped: {
    energetic: [
      "STUMPED! Lightning quick work behind the stumps!",
      "Gone! {batsman} out of the crease and it's all over!",
      "What glovework! Bails off in a flash!",
    ],
    expert: [
      "Excellent work by the keeper, {batsman} just a fraction slow to get back.",
      "{bowler} deceived him in flight — a proper stumping.",
      "Quick hands from the keeper, no room for the batsman there.",
    ],
  },
  wicketRunOut: {
    energetic: [
      "RUN OUT! Direct hit and {batsman} is miles short!",
      "What fielding! {fielder} ne bijli jaisi throw maari!",
      "Gone! Mix-up between the batsmen and the stumps are shattered!",
    ],
    expert: [
      "Needless run really, {batsman} ball-watching instead of running hard.",
      "Brilliant fielding effort from {fielder}, that's a match-turning moment.",
      "Communication breakdown there — costly one for the batting side.",
    ],
  },
  wicketOther: {
    energetic: [
      "OUT! {batsman} has to walk back, drama on the field!",
      "Unusual dismissal there, but the scoreboard doesn't care how!",
    ],
    expert: [
      "An uncommon way to go, but a wicket is a wicket in this situation.",
      "That will be a frustrating way for {batsman} to lose his wicket.",
    ],
  },
  fifty: {
    energetic: [
      "FIFTY! {batsman} raises the bat, crowd is roaring!",
      "Shandaar half-century for {batsman}! Kya innings khel rahe hain!",
      "Fifty up for {batsman} — pure class on display today!",
    ],
    expert: [
      "A composed half-century from {batsman}, built on solid fundamentals.",
      "Good tempo throughout that innings from {batsman} to reach fifty.",
      "{batsman} has read the situation well to get to this landmark.",
    ],
  },
  hundred: {
    energetic: [
      "HUNDRED! {batsman} brings up a magnificent century! What an innings!",
      "Century! {batsman} ka bat aaj aag ugal raha hai!",
      "Three figures for {batsman}! The crowd is on its feet!",
    ],
    expert: [
      "A superb hundred from {batsman}, this innings will be remembered for a while.",
      "Complete control from {batsman} throughout — a really mature century.",
      "{batsman} has managed the innings perfectly to reach this milestone.",
    ],
  },
  hatTrick: {
    energetic: [
      "HAT-TRICK! {bowler} ne teeno gend pe wicket le liya! Kya bowling hai!",
      "Unbelievable! {bowler} completes a hat-trick! Stadium mein sannata hai!",
    ],
    expert: [
      "Remarkable spell from {bowler} — a hat-trick to change this match completely.",
      "{bowler} has been outstanding, and now completes a rare hat-trick.",
    ],
  },
  maidenOver: {
    energetic: [
      "Maiden over! {bowler} ne ek bhi run nahi diya, pure pressure!",
      "Dot, dot, dot! {bowler} bowling with real discipline this over!",
    ],
    expert: [
      "Excellent control from {bowler}, a maiden over to build real pressure.",
      "Good over management from {bowler}, restricting all scoring options.",
    ],
  },
  partnershipFifty: {
    energetic: [
      "Fifty partnership up! Dono batsman set ho chuke hain crease pe!",
      "Fifty-run stand! Batting side building real momentum now!",
    ],
    expert: [
      "A valuable fifty partnership here, steadying the innings nicely.",
      "Good rebuilding work — this partnership has settled things down.",
    ],
  },
  partnershipHundred: {
    energetic: [
      "Hundred partnership! Kya zabardast stand banaya hai in dono ne!",
      "Century stand! This pair has taken the game away from the opposition!",
    ],
    expert: [
      "A hundred-run partnership — this has completely shifted the momentum.",
      "Outstanding partnership building, exactly what the innings needed.",
    ],
  },
  overComplete: {
    energetic: [
      "End of the over — {runs} runs off it, over number {over} done!",
      "That's the over! {bowler} ke us over mein {runs} runs bane!",
    ],
    expert: [
      "{runs} runs from that over, over {over} complete — a fair contest there.",
      "A reasonable over from {bowler}, {runs} runs conceded.",
    ],
  },
  inningsComplete: {
    energetic: [
      "That's the innings! What a total put on the board!",
      "Innings complete! Ab bowling side ke saamne bada target hoga!",
    ],
    expert: [
      "A good all-round batting effort to close out that innings.",
      "That total sets up an interesting second innings ahead.",
    ],
  },
  matchWon: {
    energetic: [
      "GAME OVER! {result}! What a match this has been!",
      "That's it! {result}! Crowd is going absolutely wild!",
    ],
    expert: [
      "{result} — a deserved result after a well-contested match.",
      "And that confirms it: {result}. Credit to the winning side today.",
    ],
  },
  matchTied: {
    energetic: [
      "TIED MATCH! Kya rollercoaster ride raha yeh game!",
      "Unbelievable! Scores level — this match ends in a tie!",
    ],
    expert: [
      "A tie — as even a contest as you will see in this format.",
      "Both sides will feel they could have won that — honours shared.",
    ],
  },
  winningBoundary: {
    energetic: [
      "FOUR AND THAT'S THE GAME! {batsman} finishes it off in style!",
      "Boundary and it's all over! {batsman} seals the win right there!",
    ],
    expert: [
      "Calm finish from {batsman}, finds the boundary when it mattered most.",
      "Composed till the very end — {batsman} closes out the chase.",
    ],
  },
  winningSix: {
    energetic: [
      "SIX AND THE GAME IS OVER! {batsman} finishes with a maximum!",
      "What a way to finish! {batsman} sends it out of the park to win it!",
    ],
    expert: [
      "A fitting finish — {batsman} closes out the match in the biggest way.",
      "Bold finish from {batsman}, backing his ability till the last ball.",
    ],
  },
  winningWicket: {
    energetic: [
      "THAT'S THE WINNING WICKET! Bowling side pulls off a stunning finish!",
      "Unbelievable finish! The defending side snatches this one right at the end!",
    ],
    expert: [
      "A composed finish with the ball — the bowling side holds its nerve.",
      "Excellent death bowling to seal an important win right at the end.",
    ],
  },
};

// ---------- helpers ----------
function hashPick(seed, length) {
  let h = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return length > 0 ? h % length : 0;
}

function fillTemplate(str, vars) {
  return str.replace(/\{(\w+)\}/g, (_, key) => (vars[key] !== undefined && vars[key] !== null ? vars[key] : ""));
}

function pickLine(eventKey, persona, seed, vars) {
  const bank = TEMPLATES[eventKey];
  if (!bank) return null;
  const list = bank[persona] || bank.energetic;
  if (!list || list.length === 0) return null;
  const idx = hashPick(seed, list.length);
  return fillTemplate(list[idx], vars);
}

// ---------- main ball-by-ball feed builder ----------
// balls: array of ball docs already in chronological order, using the same
// fields your app already saves (batsman, bowler, batRuns, totalRuns,
// isBoundary, isWicket, wicketType, fielder, over, overCompleted, consumedBall)
// ctx: { getPlayerName(uid), isMatchDecidingInnings: boolean }
export function buildCommentaryFeed(balls, ctx) {
  const feed = [];
  let personaTurn = 0;
  const battingCum = {};
  const milestoneFired = {};
  let partnershipRuns = 0;
  const partnershipMilestones = new Set();
  const consecutiveWickets = {};
  const overRuns = {};
  let lastOverAnnounced = -1;

  const push = (eventKey, seed, vars) => {
    const persona = personaTurn % 2 === 0 ? "energetic" : "expert";
    personaTurn++;
    const text = pickLine(eventKey, persona, seed, vars);
    if (text) feed.push({ id: String(seed), persona, text });
  };

  balls.forEach((ball, idx) => {
    const seed = ball.id || `${ball.over}-${ball.ballNumber}-${idx}`;
    const batsmanName = ball.batsman ? ctx.getPlayerName(ball.batsman) : "";
    const bowlerName = ball.bowler ? ctx.getPlayerName(ball.bowler) : "";
    const fielderName = ball.fielder ? ctx.getPlayerName(ball.fielder) : "";
    const vars = { batsman: batsmanName, bowler: bowlerName, fielder: fielderName };
    const isLastBall = idx === balls.length - 1;
    const isDecider = !!ctx.isMatchDecidingInnings && isLastBall;

    if (ball.isWicket) {
      partnershipRuns = 0;
    } else {
      partnershipRuns += (ball.totalRuns || 0);
    }

    if (!ball.isWicket && ball.batsman) {
      battingCum[ball.batsman] = (battingCum[ball.batsman] || 0) + (ball.batRuns || 0);
    }

    if (!ball.isWicket && ball.batRuns === 6) {
      push(isDecider ? "winningSix" : "six", seed, vars);
    } else if (!ball.isWicket && (ball.batRuns === 4 || ball.isBoundary)) {
      push(isDecider ? "winningBoundary" : "four", seed, vars);
    }

    if (ball.isWicket) {
      if (isDecider) {
        push("winningWicket", seed, vars);
      } else {
        const type = (ball.wicketType || "").toLowerCase();
        let key = "wicketOther";
        if (type.includes("bowled")) key = "wicketBowled";
        else if (type.includes("caught")) key = "wicketCaught";
        else if (type.includes("lbw")) key = "wicketLbw";
        else if (type.includes("stump")) key = "wicketStumped";
        else if (type.includes("run out")) key = "wicketRunOut";
        push(key, seed, vars);
      }

      if (ball.consumedBall) {
        consecutiveWickets[ball.bowler] = (consecutiveWickets[ball.bowler] || 0) + 1;
        if (consecutiveWickets[ball.bowler] >= 3) {
          push("hatTrick", seed + "-ht", { bowler: bowlerName });
          consecutiveWickets[ball.bowler] = 0;
        }
      }
    } else if (ball.consumedBall) {
      consecutiveWickets[ball.bowler] = 0;
    }

    if (!ball.isWicket && ball.batsman) {
      const runsNow = battingCum[ball.batsman];
      milestoneFired[ball.batsman] = milestoneFired[ball.batsman] || {};
      if (runsNow >= 100 && !milestoneFired[ball.batsman].hundred) {
        push("hundred", seed + "-100", { batsman: batsmanName });
        milestoneFired[ball.batsman].hundred = true;
        milestoneFired[ball.batsman].fifty = true;
      } else if (runsNow >= 50 && !milestoneFired[ball.batsman].fifty) {
        push("fifty", seed + "-50", { batsman: batsmanName });
        milestoneFired[ball.batsman].fifty = true;
      }
    }

    if (partnershipRuns >= 100 && !partnershipMilestones.has(100)) {
      push("partnershipHundred", seed + "-p100", vars);
      partnershipMilestones.add(100);
      partnershipMilestones.add(50);
    } else if (partnershipRuns >= 50 && !partnershipMilestones.has(50)) {
      push("partnershipFifty", seed + "-p50", vars);
      partnershipMilestones.add(50);
    }

    overRuns[ball.over] = (overRuns[ball.over] || 0) + (ball.totalRuns || 0);
    if (ball.overCompleted && ball.over !== lastOverAnnounced && !isDecider) {
      lastOverAnnounced = ball.over;
      if ((overRuns[ball.over] || 0) === 0) {
        push("maidenOver", seed + "-maiden", { bowler: bowlerName });
      } else {
        push("overComplete", seed + "-over", { over: ball.over + 1, runs: overRuns[ball.over], bowler: bowlerName });
      }
    }
  });

  return feed;
}

// ---------- innings / match completion line ----------
// call this once, right when innings.completed becomes true
// info: { inningsNumber, resultText, startPersonaIndex }
export function buildFinalCommentary(info) {
  const persona = (info.startPersonaIndex || 0) % 2 === 0 ? "energetic" : "expert";
  if (info.inningsNumber === 1) {
    const text = pickLine("inningsComplete", persona, "innings-1-done", {});
    return text ? { id: "innings-1-done", persona, text } : null;
  }
  const isTie = (info.resultText || "").toLowerCase().includes("tied");
  const key = isTie ? "matchTied" : "matchWon";
  const text = pickLine(key, persona, "match-done", { result: info.resultText || "" });
  return text ? { id: "match-done", persona, text } : null;
}

// ---------- free text-to-speech reader (Web Speech API) ----------
export function createCommentaryReader() {
  let queue = [];
  let speaking = false;
  let paused = false;
  let muted = false;
  let voice = null;

  const speakNext = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (muted || paused) { speaking = false; return; }
    if (queue.length === 0) { speaking = false; return; }
    speaking = true;
    const text = queue.shift();
    const utter = new window.SpeechSynthesisUtterance(text);
    if (voice) utter.voice = voice;
    utter.rate = 1;
    utter.onend = speakNext;
    utter.onerror = speakNext;
    window.speechSynthesis.speak(utter);
  };

  return {
    enqueue(text) {
      if (!text) return;
      queue.push(text);
      if (!speaking && !paused && !muted) speakNext();
    },
    play() {
      paused = false;
      if (typeof window !== "undefined" && window.speechSynthesis && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      if (!speaking) speakNext();
    },
    pause() {
      paused = true;
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.pause();
    },
    mute() {
      muted = true;
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
      queue = [];
      speaking = false;
    },
    unmute() {
      muted = false;
    },
    setVoice(v) {
      voice = v;
    },
    clear() {
      queue = [];
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
      speaking = false;
    },
  };
}