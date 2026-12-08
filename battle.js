import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  set,
  update,
  remove,
  onValue,
  off,
  runTransaction,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBXRq5p2XZViKjA251EfAqYlkMJNaD1pnA",
  authDomain: "zmtq-spelltrace.firebaseapp.com",
  projectId: "zmtq-spelltrace",
  databaseURL: "https://zmtq-spelltrace-default-rtdb.asia-southeast1.firebasedatabase.app",
  storageBucket: "zmtq-spelltrace.firebasestorage.app",
  messagingSenderId: "162843509072",
  appId: "1:162843509072:web:a018c24d04381f8bb0ec55"
};

// ranking.js と干渉しないよう名前付きアプリで初期化
const battleApp = initializeApp(firebaseConfig, "battleApp");
const auth = getAuth(battleApp);
const db = getDatabase(battleApp);

const TOTAL_SPELLS = 15;
const TIME_LIMIT_SEC = 300; // 5分
const READY_WAIT_MS = 10000; // 10秒
const COUNTDOWN_MS = 3000;   // 3秒

const $ = (id) => document.getElementById(id);

let myUid = null;
let serverTimeOffset = 0;

// サーバー時刻とのズレを取得（カウントダウン同期用）
onValue(ref(db, ".info/serverTimeOffset"), (snap) => {
  serverTimeOffset = snap.val() || 0;
});

function serverNow() {
  return Date.now() + serverTimeOffset;
}

const bState = {
  phase: "idle", // idle | queuing | ready_wait | countdown | playing | finished
  myName: "PLAYER",
  oppUid: null,
  oppName: "OPPONENT",
  roomId: null,
  isHost: false,
  roomRef: null,
  roomListener: null,
  queueDisconnect: null,
  roomDisconnect: null,
  readyTimerId: null,
  countdownTimerId: null,
  rafId: null,
  startAtMs: 0,
  elapsedSec: 0,
  spells: [],
  totalTokens: 1,
  completedTokens: 0,
  spellIdx: 0,
  stepIdx: 0,
  engine: null,
  stats: { spellsCompleted: 0, correctChars: 0, totalMisses: 0, unfixedMisses: 0 },
  lastSyncTime: 0,
  latestRoomData: null
};

async function ensureAuth() {
  if (myUid) return myUid;
  const cred = await signInAnonymously(auth);
  myUid = cred.user.uid;
  return myUid;
}

function generateRoomId() {
  return `r_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// 15魔法を重複なしランダム選出（魔法総数が15未満ならシャッフル補充）
function pickBattleSpellIds() {
  const all = window.SpellTraceBridge?.getSpells() || [];
  if (all.length === 0) return [];
  const ids = [];
  while (ids.length < TOTAL_SPELLS) {
    const pool = [...all].sort(() => Math.random() - 0.5);
    for (const s of pool) {
      ids.push(s.id);
      if (ids.length >= TOTAL_SPELLS) break;
    }
  }
  return ids;
}

function resolveSpellsByIds(ids) {
  const all = window.SpellTraceBridge?.getSpells() || [];
  const map = new Map(all.map((s) => [s.id, s]));
  return ids.map((id) => map.get(id)).filter(Boolean);
}

function countSpellTokens(spell) {
  const { TypingEngine } = window.SpellTraceBridge;
  return spell.steps.reduce((sum, st) => {
    const eng = new TypingEngine(st.reading, st.inputType || "romaji");
    return sum + eng.tokens.length;
  }, 0);
}

// ---- ルーム入室（先着順マッチング） ----
async function enterBattleLobby() {
  const bridge = window.SpellTraceBridge;
  if (!bridge) return;
  bridge.sound.init();

  const nameInput = $("battle-player-name");
  const rawName = (nameInput?.value || "").trim() || "名無しの魔導士";
  bState.myName = rawName.slice(0, 16);
  localStorage.setItem("spelltrace_player_name", bState.myName);

  await cleanupRoom();
  await ensureAuth();

  bState.phase = "queuing";
  showLobbyUI("マッチング待機中...", "対戦相手が入室するのを待っています", false);

  const waitingRef = ref(db, "matchmaking/waiting");
  const myTicketRoomId = generateRoomId();
  let matchedWaiter = null;

  try {
    const tx = await runTransaction(waitingRef, (curr) => {
      const now = serverNow();
      // 待機者がいて、自分ではなく、3分以内の有効な待機ならマッチング成立（待機席を空にする）
      if (curr && curr.uid !== myUid && now - (curr.createdAt || 0) < 180000) {
        matchedWaiter = curr;
        return null;
      }
      // 空席なら自分が座る
      matchedWaiter = null;
      return {
        uid: myUid,
        name: bState.myName,
        roomId: myTicketRoomId,
        createdAt: now
      };
    });

    if (!tx.committed) {
      throw new Error("マッチングの予約に失敗しました");
    }

    if (matchedWaiter) {
      // 後発（B / D）：相手が用意したroomIdに対戦ルームを作成して入室
      const roomId = matchedWaiter.roomId;
      const spellIds = pickBattleSpellIds();
      const now = serverNow();

      const roomData = {
        status: "ready_wait",
        createdAt: now,
        readyDeadline: now + READY_WAIT_MS,
        startAt: 0,
        spellIds,
        players: {
          [matchedWaiter.uid]: {
            name: matchedWaiter.name,
            ready: false,
            connected: true,
            progress: 0,
            spellsCompleted: 0,
            correctChars: 0,
            score: 0,
            cps: 0,
            finished: false
          },
          [myUid]: {
            name: bState.myName,
            ready: false,
            connected: true,
            progress: 0,
            spellsCompleted: 0,
            correctChars: 0,
            score: 0,
            cps: 0,
            finished: false
          }
        }
      };

      await set(ref(db, `rooms/${roomId}`), roomData);
      joinRoom(roomId, false);
    } else {
      // 先発（A / C）：待機席の切断時自動削除を設定し、自分のroomIdが作られるのを待つ
      bState.queueDisconnect = onDisconnect(waitingRef);
      bState.queueDisconnect.remove();
      joinRoom(myTicketRoomId, true);
    }
  } catch (err) {
    console.error("マッチングエラー:", err);
    await cleanupRoom();
    hideAllOverlays();
  }
}

function joinRoom(roomId, isHost) {
  bState.roomId = roomId;
  bState.isHost = isHost;
  bState.roomRef = ref(db, `rooms/${roomId}`);

  // ルーム内の自分の接続状態を切断時にfalseにする
  const myConnRef = ref(db, `rooms/${roomId}/players/${myUid}/connected`);
  bState.roomDisconnect = onDisconnect(myConnRef);
  bState.roomDisconnect.set(false);

  bState.roomListener = (snap) => {
    const data = snap.val();
    if (!data) return; // 先発が待機中でまだルームが作られていない間
    bState.latestRoomData = data;
    handleRoomUpdate(data);
  };
  onValue(bState.roomRef, bState.roomListener);
}

function handleRoomUpdate(data) {
  const players = data.players || {};
  const oppEntry = Object.entries(players).find(([uid]) => uid !== myUid);
  if (oppEntry) {
    bState.oppUid = oppEntry[0];
    bState.oppName = oppEntry[1].name || "OPPONENT";
  }

  const me = players[myUid];
  const opp = bState.oppUid ? players[bState.oppUid] : null;

  // マッチング成立 → 対戦待機（準備OK / 10秒）
  if (data.status === "ready_wait") {
    if (bState.phase === "queuing") {
      // 待機席の自動削除を解除
      bState.queueDisconnect?.cancel?.();
      bState.queueDisconnect = null;
      bState.phase = "ready_wait";
      window.SpellTraceBridge.sound.playStepComplete();
      startReadyCountdownTimer(data.readyDeadline);
    }

    // 待機中に相手が切断した場合
    if (opp && opp.connected === false) {
      showLobbyUI("相手が退室しました", "もう一度入室してください", false);
      clearInterval(bState.readyTimerId);
      return;
    }

    updateReadyLobbyUI(me, opp);

    // 両者準備OKになったら即カウントダウンへ移行
    if (me?.ready && opp?.ready) {
      triggerStartCountdown();
    }
    return;
  }

  // カウントダウン〜対戦開始
  if (data.status === "playing") {
    if (bState.phase === "ready_wait" || bState.phase === "queuing") {
      clearInterval(bState.readyTimerId);
      beginBattleMatch(data);
    }
    // 相手の進捗をレースバーに反映
    if (opp) {
      updateOpponentRaceBar(opp);
      // 対戦中に相手が切断したら不戦勝
      if (opp.connected === false && (bState.phase === "countdown" || bState.phase === "playing")) {
        claimBattleResult(myUid, "opponent_left");
      }
    }
  }

  // 決着
  if (data.result && bState.phase !== "finished" && bState.phase !== "idle") {
    finishBattle(data);
  }
}

function startReadyCountdownTimer(deadlineMs) {
  clearInterval(bState.readyTimerId);
  const tick = () => {
    if (bState.phase !== "ready_wait") {
      clearInterval(bState.readyTimerId);
      return;
    }
    const remSec = Math.max(0, Math.ceil((deadlineMs - serverNow()) / 1000));
    const el = $("battle-ready-timer");
    if (el) el.textContent = `開始まで最大 ${remSec} 秒`;
    if (remSec <= 0) {
      clearInterval(bState.readyTimerId);
      triggerStartCountdown();
    }
  };
  tick();
  bState.readyTimerId = setInterval(tick, 250);
}

async function triggerStartCountdown() {
  if (!bState.roomId) return;
  const startAt = serverNow() + COUNTDOWN_MS;
  await runTransaction(ref(db, `rooms/${bState.roomId}`), (room) => {
    if (!room || room.status !== "ready_wait") return room;
    room.status = "playing";
    room.startAt = startAt;
    return room;
  });
}

// ---- 対戦画面への遷移＆カウントダウン ----
function beginBattleMatch(roomData) {
  const bridge = window.SpellTraceBridge;
  bState.phase = "countdown";
  bState.startAtMs = roomData.startAt || serverNow() + COUNTDOWN_MS;
  bState.elapsedSec = 0;
  bState.spells = resolveSpellsByIds(roomData.spellIds || []);
  bState.totalTokens = Math.max(1, bState.spells.reduce((s, sp) => s + countSpellTokens(sp), 0));
  bState.completedTokens = 0;
  bState.spellIdx = 0;
  bState.stepIdx = 0;
  bState.engine = null;
  bState.stats = { spellsCompleted: 0, correctChars: 0, totalMisses: 0, unfixedMisses: 0 };

  $("battle-lobby-overlay").classList.add("hidden");

  bridge.switchScreen("game", () => {
    // 通常・無限のHUDを隠し、レースバーを表示
    $("battle-stage").classList.add("hidden");
    $("endless-hud").classList.add("hidden");
    $("battle-race-hud").classList.remove("hidden");
    $("category-panel").classList.add("hidden");
    $("spell-panel").classList.add("hidden");

    $("game-mode-badge").textContent = "ONLINE // 1 vs 1";
    $("game-timer").textContent = `${TIME_LIMIT_SEC.toFixed(1)}s`;

    $("race-me-name").textContent = `${bState.myName} (YOU)`;
    $("race-opp-name").textContent = bState.oppName;
    updateMyRaceBar(0);
    updateOpponentRaceBar(roomData.players?.[bState.oppUid] || { progress: 0, spellsCompleted: 0 });

    runSynchronizedCountdown();
  });
}

function runSynchronizedCountdown() {
  const overlay = $("countdown-overlay");
  const numEl = $("countdown-num");
  overlay.classList.remove("hidden");

  let lastShown = null;
  clearInterval(bState.countdownTimerId);

  bState.countdownTimerId = setInterval(() => {
    if (bState.phase !== "countdown") {
      clearInterval(bState.countdownTimerId);
      overlay.classList.add("hidden");
      return;
    }

    const remMs = bState.startAtMs - serverNow();
    if (remMs > 0) {
      const sec = Math.min(3, Math.ceil(remMs / 1000));
      if (sec !== lastShown) {
        lastShown = sec;
        numEl.textContent = sec;
        window.SpellTraceBridge.sound.playCountdown(false);
      }
    } else {
      clearInterval(bState.countdownTimerId);
      numEl.textContent = "CAST";
      window.SpellTraceBridge.sound.playCountdown(true);
      setTimeout(() => {
        overlay.classList.add("hidden");
        if (bState.phase === "countdown") startBattlePlaying();
      }, 320);
    }
  }, 50);
}

function startBattlePlaying() {
  bState.phase = "playing";
  bState.startAtMs = serverNow();
  $("spell-panel").classList.remove("hidden");
  loadBattleSpellStep();
  bState.rafId = requestAnimationFrame(battleLoop);
}

function loadBattleSpellStep() {
  const bridge = window.SpellTraceBridge;
  const spell = bState.spells[bState.spellIdx];
  if (!spell) return;

  const step = spell.steps[bState.stepIdx];
  bState.engine = new bridge.TypingEngine(step.reading, step.inputType || "romaji");

  const catInfo = bridge.CATEGORY_CONFIG[spell.category] || bridge.CATEGORY_CONFIG.attack;
  const badge = $("spell-cat-badge");
  badge.textContent = catInfo.badge;
  badge.className = `spell-cat-badge ${spell.category}`;

  const roleName = step.role === "chant" ? "詠唱" : "魔法名";
  $("spell-step-badge").textContent = `SPELL ${bState.spellIdx + 1}/${bState.spells.length} ・ STEP ${bState.stepIdx + 1}/${spell.steps.length} (${roleName})`;
  $("spell-effect-hint").textContent = spell.effect?.description || "";
  $("spell-display-text").textContent = step.display;
  $("spell-reading-text").textContent = step.reading;

  renderBattleTyping();
}

function renderBattleTyping() {
  if (!bState.engine) return;
  $("spell-romaji-box").innerHTML = bState.engine.renderHTML();
  $("typing-progress-bar").style.width = `${bState.engine.getProgressRatio() * 100}%`;
  window.SpellTraceBridge.setKeyGuideChar(bState.engine.getNextExpectedChar());
}

function getCurrentProgressPercent() {
  const curTokens = bState.completedTokens + (bState.engine ? bState.engine.tokenIndex : 0);
  return Math.min(100, Math.round((curTokens / bState.totalTokens) * 100));
}

function getLiveCorrectChars() {
  return bState.stats.correctChars + (bState.engine ? bState.engine.correctCount : 0);
}

function handleBattleKey(rawKey) {
  if (bState.phase !== "playing" || !bState.engine) return;
  const bridge = window.SpellTraceBridge;

  if (rawKey === "Backspace") {
    bridge.flashVirtualKey("Backspace");
    if (bState.engine.backspace()) {
      bridge.sound.playBackspace();
      renderBattleTyping();
      updateMyRaceBar(getCurrentProgressPercent());
    }
    return;
  }

  if (rawKey.length !== 1) return;
  const key = rawKey.toLowerCase();
  if (!/^[a-z0-9,./\- '!?]$/.test(key)) return;

  const res = bState.engine.inputChar(key);
  if (res.status === "correct") {
    bridge.sound.playKey();
    bridge.flashVirtualKey(key, false);
  } else if (res.status === "miss") {
    bridge.sound.playMiss();
    bridge.flashVirtualKey(key, true);
  }

  renderBattleTyping();
  const pct = getCurrentProgressPercent();
  updateMyRaceBar(pct);
  syncProgressToServer(false);

  if (res.completed) {
    completeBattleStep();
  }
}

function completeBattleStep() {
  const bridge = window.SpellTraceBridge;
  const eng = bState.engine;

  bState.completedTokens += eng.tokens.length;
  bState.stats.correctChars += eng.correctCount;
  bState.stats.totalMisses += eng.totalMisses;
  bState.stats.unfixedMisses += eng.unfixedMisses;

  const spell = bState.spells[bState.spellIdx];
  bState.stepIdx++;

  if (bState.stepIdx < spell.steps.length) {
    bridge.sound.playStepComplete();
    loadBattleSpellStep();
    syncProgressToServer(true);
    return;
  }

  // 1魔法完成
  bState.stats.spellsCompleted++;
  bState.spellIdx++;
  bState.stepIdx = 0;
  bridge.sound.playSpellCast();
  updateMyRaceBar(getCurrentProgressPercent());

  // 最後の魔法を打ち切った瞬間に勝敗確定！
  if (bState.spellIdx >= bState.spells.length) {
    bState.engine = null;
    updateMyRaceBar(100);
    syncProgressToServer(true, true);
    claimBattleResult(myUid, "finish");
    return;
  }

  loadBattleSpellStep();
  syncProgressToServer(true);
}

function battleLoop() {
  if (bState.phase !== "playing") return;
  bState.elapsedSec = Math.max(0, (serverNow() - bState.startAtMs) / 1000);
  const rem = Math.max(0, TIME_LIMIT_SEC - bState.elapsedSec);
  $("game-timer").textContent = `${rem.toFixed(1)}s`;

  if (rem <= 0) {
    // 5分経過：進捗が多い方が勝利
    syncProgressToServer(true);
    resolveTimeoutWinner();
    return;
  }

  bState.rafId = requestAnimationFrame(battleLoop);
}

function syncProgressToServer(force = false, finished = false) {
  if (!bState.roomId || !myUid) return;
  const now = Date.now();
  if (!force && now - bState.lastSyncTime < 220) return;
  bState.lastSyncTime = now;

  const elapsed = Math.max(1, bState.elapsedSec);
  const correctChars = getLiveCorrectChars();
  const cps = correctChars / elapsed;
  const score = window.SpellTraceBridge.calculateScore({
    mode: "endless",
    spellsCompleted: bState.stats.spellsCompleted,
    correctChars,
    elapsedSec: elapsed,
    unfixedMisses: bState.stats.unfixedMisses + (bState.engine ? bState.engine.unfixedMisses : 0)
  });

  update(ref(db, `rooms/${bState.roomId}/players/${myUid}`), {
    progress: finished ? 100 : getCurrentProgressPercent(),
    spellsCompleted: bState.stats.spellsCompleted,
    correctChars,
    cps: Number(cps.toFixed(2)),
    score,
    finished
  });
}

async function claimBattleResult(winnerUid, reason) {
  if (!bState.roomId) return;
  await runTransaction(ref(db, `rooms/${bState.roomId}/result`), (curr) => {
    if (curr) return curr; // すでに決着済みなら先着を優先
    return {
      winnerUid,
      reason,
      decidedAt: serverNow()
    };
  });
}

function resolveTimeoutWinner() {
  const players = bState.latestRoomData?.players || {};
  const opp = bState.oppUid ? players[bState.oppUid] : null;
  const myPct = getCurrentProgressPercent();
  const oppPct = opp?.progress || 0;
  const myChars = getLiveCorrectChars();
  const oppChars = opp?.correctChars || 0;

  let winnerUid = "draw";
  if (myPct > oppPct || (myPct === oppPct && myChars > oppChars)) {
    winnerUid = myUid;
  } else if (oppPct > myPct || (oppPct === myPct && oppChars > myChars)) {
    winnerUid = bState.oppUid;
  }
  claimBattleResult(winnerUid, "timeout");
}

function finishBattle(roomData) {
  if (bState.rafId) cancelAnimationFrame(bState.rafId);
  clearInterval(bState.countdownTimerId);
  clearInterval(bState.readyTimerId);
  bState.phase = "finished";

  $("countdown-overlay").classList.add("hidden");
  window.SpellTraceBridge.setKeyGuideChar(null);

  // 最終スコアを念のため送信
  syncProgressToServer(true, bState.spellIdx >= bState.spells.length);

  const res = roomData.result;
  const isWin = res.winnerUid === myUid;
  const isDraw = res.winnerUid === "draw";

  window.SpellTraceBridge.sound.playFinish(isWin || isDraw);

  const titleEl = $("battle-res-title");
  titleEl.textContent = isDraw ? "DRAW" : (isWin ? "VICTORY" : "DEFEAT");
  titleEl.className = `battle-res-title ${isDraw ? "draw" : (isWin ? "win" : "lose")}`;

  const reasonMap = {
    finish: isWin ? "全15魔法を相手より早く詠唱完了！" : "相手が先に全15魔法を詠唱完了しました",
    timeout: isDraw ? "制限時間（5分）終了・進捗が完全に同点でした" : "制限時間（5分）終了・進捗差で決着しました",
    opponent_left: "対戦相手が退室・切断したため不戦勝となりました"
  };
  $("battle-res-reason").textContent = reasonMap[res.reason] || "";

  const myCorrect = getLiveCorrectChars();
  const myElapsed = Math.max(1, bState.elapsedSec);
  const myCps = (myCorrect / myElapsed).toFixed(2);
  const myUnfixed = bState.stats.unfixedMisses + (bState.engine ? bState.engine.unfixedMisses : 0);
  const myTotalMiss = bState.stats.totalMisses + (bState.engine ? bState.engine.totalMisses : 0);
  const myScore = window.SpellTraceBridge.calculateScore({
    mode: "endless",
    spellsCompleted: bState.stats.spellsCompleted,
    correctChars: myCorrect,
    elapsedSec: myElapsed,
    unfixedMisses: myUnfixed
  });

  const opp = (roomData.players && bState.oppUid) ? roomData.players[bState.oppUid] : {};

  $("bres-me-name").textContent = bState.myName;
  $("bres-me-score").textContent = myScore.toLocaleString();
  $("bres-me-detail").textContent = `${bState.stats.spellsCompleted}/${bState.spells.length} ・ ${myCps} /s`;

  $("bres-opp-name").textContent = opp.name || bState.oppName;
  $("bres-opp-score").textContent = Number(opp.score || 0).toLocaleString();
  $("bres-opp-detail").textContent = `${opp.spellsCompleted || 0}/${bState.spells.length} ・ ${Number(opp.cps || 0).toFixed(2)} /s`;

  $("bres-my-chars").textContent = myCorrect;
  $("bres-my-misses").textContent = `${myUnfixed} / ${myTotalMiss}`;

  $("battle-result-overlay").classList.remove("hidden");
}

// ---- UI更新ヘルパー ----
function showLobbyUI(title, sub, showMatchBox) {
  $("battle-lobby-title").textContent = title;
  $("battle-lobby-sub").textContent = sub;
  $("battle-match-box").classList.toggle("hidden", !showMatchBox);
  $("battle-lobby-overlay").classList.remove("hidden");
}

function updateReadyLobbyUI(me, opp) {
  showLobbyUI("対戦相手が見つかりました！", "お互いが「準備OK」を押すか10秒経過で開始します", true);
  $("lobby-me-name").textContent = me?.name || bState.myName;
  $("lobby-opp-name").textContent = opp?.name || bState.oppName;

  const meReadyEl = $("lobby-me-ready");
  meReadyEl.textContent = me?.ready ? "準備OK!" : "待機中";
  meReadyEl.classList.toggle("ok", !!me?.ready);

  const oppReadyEl = $("lobby-opp-ready");
  oppReadyEl.textContent = opp?.ready ? "準備OK!" : "待機中";
  oppReadyEl.classList.toggle("ok", !!opp?.ready);

  const readyBtn = $("btn-battle-ready");
  readyBtn.disabled = !!me?.ready;
  readyBtn.textContent = me?.ready ? "相手を待っています..." : "準備 OK";
}

function updateMyRaceBar(pct) {
  $("race-me-bar").style.width = `${pct}%`;
  $("race-me-stat").textContent = `${bState.stats.spellsCompleted} / ${bState.spells.length || TOTAL_SPELLS} (${pct}%)`;
}

function updateOpponentRaceBar(opp) {
  const pct = Math.min(100, Math.max(0, Number(opp.progress || 0)));
  $("race-opp-bar").style.width = `${pct}%`;
  $("race-opp-stat").textContent = `${opp.spellsCompleted || 0} / ${bState.spells.length || TOTAL_SPELLS} (${pct}%)`;
}

function hideAllOverlays() {
  $("battle-lobby-overlay").classList.add("hidden");
  $("battle-result-overlay").classList.add("hidden");
  $("battle-race-hud").classList.add("hidden");
}

async function cleanupRoom() {
  if (bState.rafId) cancelAnimationFrame(bState.rafId);
  clearInterval(bState.readyTimerId);
  clearInterval(bState.countdownTimerId);

  // 自分が待機席に残っていれば消す
  if (bState.phase === "queuing" && myUid) {
    try {
      await runTransaction(ref(db, "matchmaking/waiting"), (curr) => {
        return curr && curr.uid === myUid ? null : curr;
      });
    } catch {}
  }

  // ルームに居た場合は切断フラグを立てる
  if (bState.roomId && myUid && bState.phase !== "finished") {
    try {
      await update(ref(db, `rooms/${bState.roomId}/players/${myUid}`), { connected: false });
    } catch {}
  }

  if (bState.roomRef && bState.roomListener) {
    off(bState.roomRef, "value", bState.roomListener);
  }
  bState.queueDisconnect?.cancel?.();
  bState.roomDisconnect?.cancel?.();

  bState.phase = "idle";
  bState.roomId = null;
  bState.roomRef = null;
  bState.roomListener = null;
  bState.oppUid = null;
  bState.engine = null;
  bState.latestRoomData = null;
}

// ---- グローバルフック公開＆イベント登録 ----
window.SpellTraceBattle = {
  isPlaying: () => bState.phase === "playing",
  handleKey: handleBattleKey
};

document.addEventListener("DOMContentLoaded", () => {
  // プレイヤー名をランキングと共有して復元
  const nameInput = $("battle-player-name");
  const saved = localStorage.getItem("spelltrace_player_name");
  if (nameInput && saved) nameInput.value = saved;

  $("btn-enter-battle")?.addEventListener("click", enterBattleLobby);

  $("btn-battle-ready")?.addEventListener("click", async () => {
    if (!bState.roomId || !myUid) return;
    await update(ref(db, `rooms/${bState.roomId}/players/${myUid}`), { ready: true });
  });

  $("btn-battle-cancel")?.addEventListener("click", async () => {
    await cleanupRoom();
    hideAllOverlays();
  });

  $("btn-battle-rematch")?.addEventListener("click", async () => {
    hideAllOverlays();
    await enterBattleLobby();
  });

  $("btn-battle-exit")?.addEventListener("click", async () => {
    await cleanupRoom();
    hideAllOverlays();
    window.SpellTraceBridge?.switchScreen("home");
  });

  // ゲーム画面の中断ボタンが押されたとき、対戦中なら退室処理を実行
  $("btn-abort")?.addEventListener("click", async () => {
    if (bState.phase !== "idle") {
      await cleanupRoom();
      hideAllOverlays();
    }
  });
});