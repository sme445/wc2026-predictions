import { useState, useEffect, useCallback, useRef } from "react";
import { ref, onValue, set, get } from "firebase/database";
import { db } from "./firebase";
import {
  TEAMS, ALL_FIXTURES, GROUP_FIXTURES, KNOCKOUT_FIXTURES,
  GROUPS, SCORING, PRIZE_SPLITS, scoreForMatch, calcLeaderboard
} from "./data";
import "./styles.css";

// ── FIREBASE HELPERS ──────────────────────────────────────────────────────────
const ROOT = "wc2026";

function dbRef(path) { return ref(db, `${ROOT}/${path}`); }

async function dbGet(path) {
  const snap = await get(dbRef(path));
  return snap.exists() ? snap.val() : null;
}

async function dbSet(path, val) {
  await set(dbRef(path), val);
}

// ── DEFAULT SETTINGS ──────────────────────────────────────────────────────────
const DEFAULT_SETTINGS = {
  name: "World Cup 2026 Predictions",
  adminCode: "admin2026",
  joinCode: "wc2026",
  pot: 500,
  currency: "£",
  deadline: "2026-06-11",
  locked: false,
  tournamentWinner: "",
  goldenBoot: "",
};

// ── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [screen, setScreen] = useState("loading");
  const [settings, setSettings] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [results, setResults] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [saving, setSaving] = useState(false);

  // ── Bootstrap ──
  useEffect(() => {
    // Load settings (create defaults if first run)
    const unsubSettings = onValue(dbRef("settings"), async snap => {
      if (snap.exists()) {
        setSettings(snap.val());
      } else {
        await dbSet("settings", DEFAULT_SETTINGS);
        setSettings(DEFAULT_SETTINGS);
      }
      setScreen(s => s === "loading" ? "join" : s);
    });

    const unsubParticipants = onValue(dbRef("participants"), snap => {
      setParticipants(snap.exists() ? Object.values(snap.val()) : []);
    });

    const unsubPredictions = onValue(dbRef("predictions"), snap => {
      setPredictions(snap.exists() ? snap.val() : {});
    });

    const unsubResults = onValue(dbRef("results"), snap => {
      setResults(snap.exists() ? snap.val() : {});
    });

    return () => { unsubSettings(); unsubParticipants(); unsubPredictions(); unsubResults(); };
  }, []);

  const isLocked = settings
    ? settings.locked || new Date() >= new Date(settings.deadline + "T00:00:00")
    : false;

  const leaderboard = calcLeaderboard(
    participants, predictions, results,
    settings?.tournamentWinner, settings?.goldenBoot
  );
  const pot = settings?.pot || 0;
  const cur = settings?.currency || "£";
  const prizes = PRIZE_SPLITS.map(s => Math.round(pot * s));

  // ── Nav tabs ──
  const adminTabs = ["leaderboard", "fixtures", "results", "admin"];
  const userTabs  = ["leaderboard", "fixtures", "entry"];
  const tabs = currentUser?.isAdmin ? adminTabs : userTabs;
  const tabLabels = {
    leaderboard: "🏆 Leaderboard",
    fixtures:    "📅 Fixtures",
    entry:       "✏️ Predictions",
    results:     "⚽ Results",
    admin:       "⚙️ Admin",
  };

  if (screen === "loading") return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:18, color:"var(--accent)" }}>
      Loading…
    </div>
  );

  return (
    <div className="app">
      {/* NAV */}
      <nav className="nav">
        <div className="nav-brand">
          <span>⚽</span>
          <span>{settings?.name || "WC 2026"}</span>
          <div className="nav-dot" />
        </div>

        {currentUser && (
          <div className="nav-tabs">
            {tabs.map(t => (
              <button key={t} className={`nav-tab${screen === t ? " active" : ""}`} onClick={() => setScreen(t)}>
                {tabLabels[t]}
              </button>
            ))}
          </div>
        )}

        <div className="nav-right">
          {saving && <span style={{ fontSize:12, color:"var(--muted)" }}>Saving…</span>}
          <span className={`lock-badge ${isLocked ? "locked" : "open"}`}>
            {isLocked ? "🔒 Locked" : "🟢 Open"}
          </span>
          {currentUser && (
            <button className="btn btn-secondary btn-sm" onClick={() => { setCurrentUser(null); setScreen("join"); }}>
              Sign out
            </button>
          )}
        </div>
      </nav>

      {/* MAIN */}
      <main className="main">
        {screen === "join" && (
          <JoinScreen
            settings={settings}
            participants={participants}
            onJoin={async (user, newParticipant) => {
              setCurrentUser(user);
              if (newParticipant) {
                await dbSet(`participants/${newParticipant.id}`, newParticipant);
              }
              setScreen(user.isAdmin ? "leaderboard" : (isLocked ? "leaderboard" : "entry"));
            }}
          />
        )}

        {screen === "leaderboard" && (
          <LeaderboardScreen
            leaderboard={leaderboard} prizes={prizes} cur={cur}
            settings={settings} results={results}
            currentUser={currentUser}
          />
        )}

        {screen === "entry" && currentUser && (
          <EntryScreen
            currentUser={currentUser}
            predictions={predictions}
            settings={settings}
            isLocked={isLocked}
            onSave={async (preds) => {
              setSaving(true);
              await dbSet(`predictions/${currentUser.id}`, preds);
              setSaving(false);
            }}
          />
        )}

        {screen === "fixtures" && (
          <FixturesScreen
            results={results}
            predictions={predictions}
            settings={settings}
            currentUser={currentUser}
            isLocked={isLocked}
          />
        )}

        {screen === "results" && currentUser?.isAdmin && (
          <ResultsScreen
            results={results}
            onSave={async (newResults) => {
              setSaving(true);
              await dbSet("results", newResults);
              setSaving(false);
            }}
          />
        )}

        {screen === "admin" && currentUser?.isAdmin && (
          <AdminScreen
            settings={settings}
            participants={participants}
            predictions={predictions}
            leaderboard={leaderboard}
            prizes={prizes}
            onSave={async (newSettings) => {
              setSaving(true);
              await dbSet("settings", newSettings);
              setSaving(false);
            }}
          />
        )}
      </main>
    </div>
  );
}

// ── JOIN SCREEN ───────────────────────────────────────────────────────────────
function JoinScreen({ settings, participants, onJoin }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function handle() {
    setErr("");
    const n = name.trim(), c = code.trim();
    if (!n) { setErr("Please enter your name."); return; }
    if (!c) { setErr("Please enter a code."); return; }
    setBusy(true);

    if (c === settings.adminCode) {
      await onJoin({ id: "__admin__", name: n, isAdmin: true }, null);
      setBusy(false); return;
    }
    if (c !== settings.joinCode) {
      setErr("Invalid code. Check with the competition admin.");
      setBusy(false); return;
    }

    const existing = participants.find(p => p.name.toLowerCase() === n.toLowerCase());
    if (existing) {
      await onJoin({ id: existing.id, name: existing.name, isAdmin: false }, null);
    } else {
      const newP = { id: `p_${Date.now()}`, name: n, joinedAt: new Date().toISOString() };
      await onJoin({ id: newP.id, name: newP.name, isAdmin: false }, newP);
    }
    setBusy(false);
  }

  return (
    <div className="join-wrap">
      <div className="join-logo">
        <div className="join-logo-icon">⚽</div>
        <div className="join-logo-title">{settings?.name || "WC 2026 Predictions"}</div>
        <div className="join-logo-sub">FIFA World Cup 2026 · Predictions League</div>
      </div>
      <div className="card">
        <div className="field">
          <label className="label">Your name</label>
          <input className="input" placeholder="First name or nickname" value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && handle()} autoFocus />
        </div>
        <div className="field">
          <label className="label">Join code</label>
          <input className="input" placeholder="Code from your admin" value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === "Enter" && handle()} />
        </div>
        {err && <div className="alert alert-warning">{err}</div>}
        <button className="btn btn-primary btn-full btn-lg" onClick={handle} disabled={busy}>
          {busy ? "Joining…" : "Enter the Competition →"}
        </button>
        <div style={{ marginTop:14, padding:"10px 12px", background:"var(--bg)", borderRadius:8, fontSize:12, color:"var(--muted)", lineHeight:1.6 }}>
          New here? Enter your name + the code your admin shared. Returning? Use the same name to reload your predictions.
        </div>
      </div>
    </div>
  );
}

// ── LEADERBOARD SCREEN ────────────────────────────────────────────────────────
function LeaderboardScreen({ leaderboard, prizes, cur, settings, results, currentUser }) {
  const total = ALL_FIXTURES.length;
  const done = Object.values(results || {}).filter(r => r?.home !== "" && r?.home != null).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div>
      <div className="hero">
        <div className="hero-label">FIFA World Cup 2026</div>
        <div className="hero-title">🏆 Live Leaderboard</div>
        <div className="hero-sub">Points update automatically as results come in</div>
        <div className="hero-stats">
          {[
            { val: leaderboard.length, label: "Players" },
            { val: `${cur}${settings?.pot || 0}`, label: "Prize Pot" },
            { val: `${done}/${total}`, label: "Matches played" },
            { val: `${pct}%`, label: "Tournament progress" },
          ].map(s => (
            <div key={s.label}>
              <div className="hero-stat-val">{s.val}</div>
              <div className="hero-stat-label">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="hero-progress">
          <div className="hero-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom:20 }}>
        <div className="card card-sm">
          <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.6px", color:"var(--muted)", marginBottom:10 }}>💰 Prizes</div>
          {prizes.map((p, i) => {
            const winner = leaderboard[i];
            return (
              <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"7px 0", borderBottom: i < 2 ? "1px solid var(--border)" : "none", fontSize:13 }}>
                <span>{["🥇 1st","🥈 2nd","🥉 3rd"][i]}{winner ? ` — ${winner.name}` : ""}</span>
                <strong style={{ color: [("var(--gold)"),("var(--silver)"),("var(--bronze)")][i] }}>{cur}{p}</strong>
              </div>
            );
          })}
        </div>
        <div className="card card-sm">
          <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.6px", color:"var(--muted)", marginBottom:10 }}>🎯 Bonus Results</div>
          <div style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", borderBottom:"1px solid var(--border)", fontSize:13 }}>
            <span>🏆 Tournament Winner</span>
            <span>{settings?.tournamentWinner ? <strong style={{color:"var(--green)"}}>{settings.tournamentWinner}</strong> : <span style={{color:"var(--muted)"}}>TBD</span>}</span>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", padding:"7px 0", fontSize:13 }}>
            <span>⚽ Golden Boot</span>
            <span>{settings?.goldenBoot ? <strong style={{color:"var(--green)"}}>{settings.goldenBoot}</strong> : <span style={{color:"var(--muted)"}}>TBD</span>}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-title">Rankings</div>
        {leaderboard.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">🏟️</div>
            <div className="empty-title">No participants yet</div>
            <div className="empty-sub">Share the join code to get people signed up</div>
          </div>
        ) : leaderboard.map((p, i) => (
          <div key={p.id} className={`lb-row${p.id === currentUser?.id ? " me" : ""}`}>
            <div className="lb-rank">
              {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i+1}`}
            </div>
            <div className={`lb-avatar ${i===0?"gold":i===1?"silver":i===2?"bronze":""}`}>
              {p.name.charAt(0).toUpperCase()}
            </div>
            <div className="lb-name">
              {p.name}
              {p.id === currentUser?.id && <span className="pill pill-blue">You</span>}
              {p.twPts > 0 && <span className="pill pill-gold">🏆+{p.twPts}</span>}
              {p.gbPts > 0 && <span className="pill pill-green">⚽+{p.gbPts}</span>}
            </div>
            <div>
              <span className="lb-pts">{p.pts}</span>
              <span className="lb-pts-unit">pts</span>
            </div>
            {i < 3 && (
              <div className="lb-prize" style={{ color:[("var(--gold)"),("var(--silver)"),("var(--bronze)")][i] }}>
                {cur}{prizes[i]}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── ENTRY SCREEN ──────────────────────────────────────────────────────────────
function EntryScreen({ currentUser, predictions, settings, isLocked, onSave }) {
  const existing = predictions?.[currentUser.id] || {};
  const [matches, setMatches] = useState(existing.matches || {});
  const [winner, setWinner] = useState(existing.tournamentWinner || "");
  const [boot, setBoot] = useState(existing.goldenBoot || "");
  const [saved, setSaved] = useState(false);
  const [stage, setStage] = useState("Group");

  // Sync if predictions update from db
  useEffect(() => {
    const e = predictions?.[currentUser.id] || {};
    setMatches(e.matches || {});
    setWinner(e.tournamentWinner || "");
    setBoot(e.goldenBoot || "");
  }, [predictions, currentUser.id]);

  const stages = ["Group","Round of 32","Round of 16","Quarter-Final","Semi-Final","Final"];

  function setScore(id, side, val) {
    setMatches(prev => ({ ...prev, [id]: { ...prev[id], [side]: val } }));
  }

  async function save() {
    await onSave({ matches, tournamentWinner: winner, goldenBoot: boot });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const filled = Object.values(matches).filter(m => m?.home !== "" && m?.home != null && m?.away !== "" && m?.away != null).length;
  const groupCount = GROUP_FIXTURES.length;

  const groupsByKey = GROUP_FIXTURES.reduce((acc, f) => { (acc[f.group] = acc[f.group]||[]).push(f); return acc; }, {});

  return (
    <div>
      <div className="pred-header">
        <h2>✏️ Your Predictions</h2>
        <p>Fill in your score predictions for every match. Bonus predictions below are worth 10pts each.</p>
        <div className="pred-header-meta">
          <span className="pred-meta-chip">Exact score = 3pts</span>
          <span className="pred-meta-chip">Correct result = 1pt</span>
          <span className="pred-meta-chip">{filled}/{groupCount} group matches filled</span>
          {isLocked && <span className="pred-meta-chip" style={{background:"rgba(255,80,80,0.25)"}}>🔒 Locked</span>}
        </div>
      </div>

      {!isLocked && (
        <div className="alert alert-info">
          ⏳ Predictions lock on <strong>{settings?.deadline}</strong>. You can update anytime until then — changes save instantly.
        </div>
      )}

      {/* Bonus */}
      <div className="bonus-section">
        <div className="bonus-title">
          ⭐ Bonus Predictions
          <span className="pill pill-gold">+10 pts each</span>
        </div>
        <div className="grid-2" style={{gap:14}}>
          <div className="field" style={{margin:0}}>
            <label className="label">🏆 Tournament Winner</label>
            <select className="select" value={winner} onChange={e => setWinner(e.target.value)} disabled={isLocked}>
              <option value="">Select a team…</option>
              {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="field" style={{margin:0}}>
            <label className="label">⚽ Golden Boot (Top Scorer)</label>
            <input className="input" placeholder="e.g. Mbappé, Haaland…" value={boot} onChange={e => setBoot(e.target.value)} disabled={isLocked} />
          </div>
        </div>
      </div>

      {/* Stage tabs */}
      <div className="tab-bar">
        {stages.map(s => (
          <button key={s} className={`tab${stage===s?" active":""}`} onClick={() => setStage(s)}>
            {s==="Group"?"Groups":s==="Round of 32"?"R32":s==="Round of 16"?"R16":s==="Quarter-Final"?"QF":s==="Semi-Final"?"SF":"Final"}
          </button>
        ))}
      </div>

      {stage === "Group" ? (
        Object.entries(groupsByKey).map(([g, fixtures]) => (
          <div key={g} style={{marginBottom:20}}>
            <div className="fixture-group-hdr">Group {g}</div>
            {fixtures.map(f => (
              <PredRow key={f.id} fixture={f} value={matches[f.id]||{}} onChange={(s,v) => setScore(f.id,s,v)} locked={isLocked} />
            ))}
          </div>
        ))
      ) : (
        <div>
          {ALL_FIXTURES.filter(f => f.stage === stage).map(f => (
            <PredRow key={f.id} fixture={f} value={matches[f.id]||{}} onChange={(s,v) => setScore(f.id,s,v)} locked={isLocked} />
          ))}
        </div>
      )}

      {!isLocked && (
        <div className="save-bar">
          <button
            className={`btn btn-lg ${saved ? "btn-success" : "btn-primary"}`}
            style={{ boxShadow:"0 4px 20px rgba(0,87,255,0.3)" }}
            onClick={save}
          >
            {saved ? "✅ Saved!" : "Save Predictions"}
          </button>
        </div>
      )}
    </div>
  );
}

function PredRow({ fixture, value, onChange, locked, result }) {
  const pts = result ? scoreForMatch(value, result) : null;
  return (
    <div className="fixture">
      <div className="fixture-teams">
        <span>{fixture.home}</span>
        <span className="fixture-vs">vs</span>
        <span>{fixture.away}</span>
      </div>
      <div className="fixture-score">
        <input className="score-box" type="number" min="0" max="20" value={value?.home??""} onChange={e => onChange("home", e.target.value)} disabled={locked} placeholder="–" />
        <span className="score-sep">–</span>
        <input className="score-box" type="number" min="0" max="20" value={value?.away??""} onChange={e => onChange("away", e.target.value)} disabled={locked} placeholder="–" />
      </div>
      {pts !== null && <span className={`pts-pill pts-${pts}`}>{pts}pt{pts!==1?"s":""}</span>}
      <div className="fixture-date">{fixture.date} {fixture.time}</div>
    </div>
  );
}

// ── FIXTURES SCREEN ───────────────────────────────────────────────────────────
function FixturesScreen({ results, predictions, settings, currentUser, isLocked }) {
  const [stage, setStage] = useState("Group");
  const stages = ["Group","Round of 32","Round of 16","Quarter-Final","Semi-Final","Final"];
  const myPreds = isLocked ? (predictions?.[currentUser?.id]?.matches || {}) : {};
  const groupsByKey = GROUP_FIXTURES.reduce((acc, f) => { (acc[f.group]=acc[f.group]||[]).push(f); return acc; }, {});

  return (
    <div>
      <div style={{marginBottom:20}}>
        <div className="section-title">📅 Fixtures & Results</div>
        <div className="section-meta">{isLocked ? "Your predictions are shown alongside results." : "Predictions are hidden until the deadline passes."}</div>
      </div>

      <div className="tab-bar">
        {stages.map(s => (
          <button key={s} className={`tab${stage===s?" active":""}`} onClick={() => setStage(s)}>
            {s==="Group"?"Groups":s==="Round of 32"?"R32":s==="Round of 16"?"R16":s==="Quarter-Final"?"QF":s==="Semi-Final"?"SF":"Final"}
          </button>
        ))}
      </div>

      {stage === "Group" ? (
        Object.entries(groupsByKey).map(([g, fixtures]) => (
          <div key={g} style={{marginBottom:20}}>
            <div className="fixture-group-hdr">Group {g}</div>
            {fixtures.map(f => <ResultRow key={f.id} fixture={f} result={results?.[f.id]} pred={myPreds[f.id]} />)}
          </div>
        ))
      ) : (
        <div>
          {ALL_FIXTURES.filter(f => f.stage === stage).map(f => (
            <ResultRow key={f.id} fixture={f} result={results?.[f.id]} pred={myPreds[f.id]} />
          ))}
        </div>
      )}
    </div>
  );
}

function ResultRow({ fixture, result, pred }) {
  const hasResult = result?.home != null && result?.home !== "";
  const pts = pred && hasResult ? scoreForMatch(pred, result) : null;
  return (
    <div className="fixture" style={{flexWrap:"wrap", gap:8}}>
      <div className="fixture-teams" style={{minWidth:180}}>
        <span>{fixture.home}</span>
        <span className="fixture-vs">vs</span>
        <span>{fixture.away}</span>
      </div>
      <div style={{display:"flex", gap:16, alignItems:"center", flexWrap:"wrap", marginLeft:"auto"}}>
        {hasResult ? (
          <div style={{display:"flex", alignItems:"center", gap:6}}>
            <span style={{fontSize:11, fontWeight:700, color:"var(--muted)", letterSpacing:"0.5px"}}>RESULT</span>
            <span style={{fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:16}}>{result.home} – {result.away}</span>
          </div>
        ) : (
          <span style={{fontSize:12, color:"var(--muted)"}}>{fixture.date} · {fixture.time}</span>
        )}
        {pred && (
          <div style={{display:"flex", alignItems:"center", gap:6}}>
            <span style={{fontSize:11, fontWeight:700, color:"var(--muted)", letterSpacing:"0.5px"}}>YOUR PICK</span>
            <span style={{fontFamily:"'Syne',sans-serif", fontWeight:600, fontSize:14}}>{pred.home ?? "–"} – {pred.away ?? "–"}</span>
          </div>
        )}
        {pts !== null && <span className={`pts-pill pts-${pts}`}>{pts}pt{pts!==1?"s":""}</span>}
      </div>
    </div>
  );
}

// ── RESULTS SCREEN (admin) ────────────────────────────────────────────────────
function ResultsScreen({ results, onSave }) {
  const [local, setLocal] = useState(results || {});
  const [stage, setStage] = useState("Group");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const stages = ["Group","Round of 32","Round of 16","Quarter-Final","Semi-Final","Final"];

  useEffect(() => { setLocal(results || {}); }, [results]);

  function setScore(id, side, val) {
    setLocal(prev => ({ ...prev, [id]: { ...prev[id], [side]: val } }));
  }

  async function save() {
    setBusy(true);
    await onSave(local);
    setBusy(false);
    setMsg("Saved ✓");
    setTimeout(() => setMsg(""), 2000);
  }

  const groupsByKey = GROUP_FIXTURES.reduce((acc, f) => { (acc[f.group]=acc[f.group]||[]).push(f); return acc; }, {});

  return (
    <div>
      <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:10}}>
        <div>
          <div className="section-title" style={{marginBottom:2}}>⚽ Enter Results</div>
          <div className="section-meta" style={{marginBottom:0}}>Enter the actual score for each match. Leaderboard updates for everyone instantly.</div>
        </div>
        <div style={{display:"flex", alignItems:"center", gap:10}}>
          {msg && <span style={{color:"var(--green)", fontSize:13, fontWeight:600}}>{msg}</span>}
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy?"Saving…":"Save Results"}</button>
        </div>
      </div>

      <div className="tab-bar">
        {stages.map(s => (
          <button key={s} className={`tab${stage===s?" active":""}`} onClick={() => setStage(s)}>
            {s==="Group"?"Groups":s==="Round of 32"?"R32":s==="Round of 16"?"R16":s==="Quarter-Final"?"QF":s==="Semi-Final"?"SF":"Final"}
          </button>
        ))}
      </div>

      {stage === "Group" ? (
        Object.entries(groupsByKey).map(([g, fixtures]) => (
          <div key={g} style={{marginBottom:20}}>
            <div className="fixture-group-hdr">Group {g}</div>
            {fixtures.map(f => (
              <div key={f.id} className="fixture">
                <div className="fixture-teams">
                  <span>{f.home}</span><span className="fixture-vs">vs</span><span>{f.away}</span>
                </div>
                <div className="fixture-score">
                  <input className="score-box" type="number" min="0" max="20" value={local[f.id]?.home??""} onChange={e => setScore(f.id,"home",e.target.value)} placeholder="–" />
                  <span className="score-sep">–</span>
                  <input className="score-box" type="number" min="0" max="20" value={local[f.id]?.away??""} onChange={e => setScore(f.id,"away",e.target.value)} placeholder="–" />
                </div>
                <div className="fixture-date">{f.date} · {f.time}</div>
              </div>
            ))}
          </div>
        ))
      ) : (
        <div>
          {ALL_FIXTURES.filter(f => f.stage === stage).map(f => (
            <div key={f.id} className="fixture">
              <div className="fixture-teams">
                <span>{f.home}</span><span className="fixture-vs">vs</span><span>{f.away}</span>
              </div>
              <div className="fixture-score">
                <input className="score-box" type="number" min="0" max="20" value={local[f.id]?.home??""} onChange={e => setScore(f.id,"home",e.target.value)} placeholder="–" />
                <span className="score-sep">–</span>
                <input className="score-box" type="number" min="0" max="20" value={local[f.id]?.away??""} onChange={e => setScore(f.id,"away",e.target.value)} placeholder="–" />
              </div>
              <div className="fixture-date">{f.date} · {f.time}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── ADMIN SCREEN ──────────────────────────────────────────────────────────────
function AdminScreen({ settings, participants, predictions, leaderboard, prizes, onSave }) {
  const [local, setLocal] = useState({ ...settings });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { setLocal({ ...settings }); }, [settings]);

  function set(k, v) { setLocal(prev => ({ ...prev, [k]: v })); }

  async function save() {
    setBusy(true);
    await onSave(local);
    setBusy(false);
    setMsg("Settings saved ✓");
    setTimeout(() => setMsg(""), 2500);
  }

  const submitted = participants.filter(p => {
    const m = predictions?.[p.id]?.matches;
    return m && Object.keys(m).length > 0;
  }).length;

  return (
    <div>
      <div style={{display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:10}}>
        <div className="section-title" style={{marginBottom:0}}>⚙️ Admin Panel</div>
        <div style={{display:"flex", alignItems:"center", gap:10}}>
          {msg && <span style={{color:"var(--green)", fontWeight:600, fontSize:13}}>{msg}</span>}
          <button className="btn btn-primary" onClick={save} disabled={busy}>{busy?"Saving…":"Save Settings"}</button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-3" style={{marginBottom:20}}>
        {[
          { icon:"👥", val: participants.length, label:"Players" },
          { icon:"✅", val: submitted, label:"Predictions in" },
          { icon:"💰", val: `${local.currency}${local.pot}`, label:"Prize pot" },
        ].map(s => (
          <div key={s.label} className="card card-sm" style={{textAlign:"center"}}>
            <div style={{fontSize:22, marginBottom:4}}>{s.icon}</div>
            <div style={{fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22}}>{s.val}</div>
            <div style={{color:"var(--muted)", fontSize:12, marginTop:2}}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{gap:16, alignItems:"start"}}>
        {/* Settings */}
        <div className="card">
          <div className="settings-hdr">Competition Settings</div>
          <div className="field">
            <label className="label">Competition Name</label>
            <input className="input" value={local.name} onChange={e => set("name", e.target.value)} />
          </div>
          <div className="grid-2" style={{gap:10}}>
            <div className="field">
              <label className="label">Admin Code</label>
              <input className="input" value={local.adminCode} onChange={e => set("adminCode", e.target.value)} />
            </div>
            <div className="field">
              <label className="label">Join Code</label>
              <input className="input" value={local.joinCode} onChange={e => set("joinCode", e.target.value)} />
            </div>
          </div>
          <div className="grid-2" style={{gap:10}}>
            <div className="field">
              <label className="label">Currency</label>
              <select className="select" value={local.currency} onChange={e => set("currency", e.target.value)}>
                {["£","€","$","kr","CHF"].map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label">Prize Pot</label>
              <input className="input" type="number" value={local.pot} onChange={e => set("pot", parseInt(e.target.value)||0)} />
            </div>
          </div>
          <div className="field">
            <label className="label">Prediction Deadline (entries lock at midnight)</label>
            <input className="input" type="date" value={local.deadline} onChange={e => set("deadline", e.target.value)} />
          </div>
          <div className="settings-row">
            <div>
              <div className="settings-row-label">Force Lock Predictions</div>
              <div className="settings-row-sub">Override deadline — lock immediately</div>
            </div>
            <button
              className={`btn btn-sm ${local.locked ? "btn-danger" : "btn-secondary"}`}
              onClick={() => set("locked", !local.locked)}
            >
              {local.locked ? "🔒 Locked" : "🔓 Unlocked"}
            </button>
          </div>
        </div>

        {/* Bonus + prizes */}
        <div>
          <div className="card" style={{marginBottom:16}}>
            <div className="settings-hdr">Bonus Results</div>
            <div className="field">
              <label className="label">🏆 Tournament Winner (actual result)</label>
              <select className="select" value={local.tournamentWinner} onChange={e => set("tournamentWinner", e.target.value)}>
                <option value="">Not decided yet</option>
                {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="field" style={{margin:0}}>
              <label className="label">⚽ Golden Boot Winner (actual)</label>
              <input className="input" placeholder="Player name" value={local.goldenBoot} onChange={e => set("goldenBoot", e.target.value)} />
            </div>
          </div>

          <div className="card" style={{marginBottom:16}}>
            <div className="settings-hdr">Prize Breakdown (60/30/10)</div>
            {leaderboard.length === 0 ? (
              <div style={{color:"var(--muted)", fontSize:13}}>No players yet</div>
            ) : leaderboard.slice(0,3).map((p,i) => (
              <div key={p.id} style={{display:"flex", justifyContent:"space-between", padding:"8px 0", borderBottom: i<2?"1px solid var(--border)":"none", fontSize:13}}>
                <span>{["🥇","🥈","🥉"][i]} {p.name} <span style={{color:"var(--muted)"}}>({p.pts}pts)</span></span>
                <strong style={{color:[("var(--gold)"),("var(--silver)"),("var(--bronze)")][i]}}>{local.currency}{prizes[i]}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Participant list */}
      <div className="card" style={{marginTop:4}}>
        <div className="section-title">Participants ({participants.length})</div>
        {participants.length === 0 ? (
          <div className="empty" style={{padding:24}}>
            <div className="empty-title">Nobody yet</div>
            <div className="empty-sub">Share the join code: <strong>{local.joinCode}</strong></div>
          </div>
        ) : participants.map(p => {
          const hasPreds = !!(predictions?.[p.id]?.matches && Object.keys(predictions[p.id].matches).length > 0);
          const lb = leaderboard.find(l => l.id === p.id);
          return (
            <div key={p.id} className="p-row">
              <div className="lb-avatar">{p.name.charAt(0).toUpperCase()}</div>
              <div style={{flex:1, fontWeight:500, fontSize:13}}>{p.name}</div>
              <span className={`status-chip ${hasPreds?"chip-done":"chip-pending"}`}>
                {hasPreds ? "✅ Submitted" : "⏳ Pending"}
              </span>
              {lb && <span style={{fontSize:13, fontWeight:700, color:"var(--accent)", marginLeft:8}}>{lb.pts}pts</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
