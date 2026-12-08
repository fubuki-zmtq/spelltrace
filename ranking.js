import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBXRq5p2XZViKjA251EfAqYlkMJNaD1pnA",
  authDomain: "zmtq-spelltrace.firebaseapp.com",
  projectId: "zmtq-spelltrace",
  storageBucket: "zmtq-spelltrace.firebasestorage.app",
  messagingSenderId: "162843509072",
  appId: "1:162843509072:web:a018c24d04381f8bb0ec55"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUid = null;
let currentModeKey = "normal_practice";
let hasSubmittedThisResult = false;

signInAnonymously(auth)
  .then((cred) => {
    currentUid = cred.user.uid;
  })
  .catch((err) => {
    console.error("Firebase匿名認証エラー:", err);
  });

function detectModeKey(labelText) {
  const t = (labelText || "").toUpperCase();
  if (t.includes("PRACTICE")) return "normal_practice";
  if (t.includes("CHALLENGE")) return "normal_challenge";
  if (t.includes("MASTER")) return "normal_master";
  if (t.includes("3 MIN") || t.includes("180")) return "endless_180";
  if (t.includes("1 MIN") || t.includes("60") || t.includes("ENDLESS")) return "endless_60";
  return null;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function loadRanking(modeKey) {
  const listEl = document.getElementById("ranking-list");
  if (!listEl) return;
  listEl.innerHTML = '<p class="ranking-empty">読み込み中...</p>';

  try {
    const q = query(
      collection(db, "rankings"),
      where("mode", "==", modeKey),
      orderBy("score", "desc"),
      limit(10)
    );
    const snap = await getDocs(q);

    if (snap.empty) {
      listEl.innerHTML = '<p class="ranking-empty">まだ記録がありません</p>';
      return;
    }

    let html = "";
    let rank = 1;
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const rankClass = rank <= 3 ? `rank-${rank}` : "";
      html += `
        <div class="ranking-row ${rankClass}">
          <div class="ranking-rank">#${rank}</div>
          <div>
            <div class="ranking-name">${escapeHtml(d.name)}</div>
            <div class="ranking-sub">${Number(d.speed).toFixed(2)} /s ・ ${d.spells} spells</div>
          </div>
          <div class="ranking-score">${Number(d.score).toLocaleString()}</div>
        </div>
      `;
      rank++;
    });
    listEl.innerHTML = html;
  } catch (err) {
    console.error("ランキング取得エラー:", err);
    listEl.innerHTML = '<p class="ranking-empty">読み込みに失敗しました</p>';
  }
}

async function submitScore() {
  const nameInput = document.getElementById("ranking-player-name");
  const sendBtn = document.getElementById("btn-submit-ranking");
  const statusEl = document.getElementById("ranking-submit-status");

  if (hasSubmittedThisResult) return;

  const name = nameInput.value.trim();
  if (!name) {
    statusEl.textContent = "プレイヤー名を入力してください。";
    statusEl.className = "ranking-status error";
    return;
  }

  if (!currentUid) {
    try {
      const cred = await signInAnonymously(auth);
      currentUid = cred.user.uid;
    } catch {
      statusEl.textContent = "通信エラーが発生しました。";
      statusEl.className = "ranking-status error";
      return;
    }
  }

  const modeLabel = document.getElementById("result-mode-label")?.textContent || "";
  const mode = detectModeKey(modeLabel);
  const score = parseInt((document.getElementById("result-score")?.textContent || "0").replace(/,/g, ""), 10);
  const spells = parseInt(document.getElementById("res-spells")?.textContent || "0", 10);
  const speed = parseFloat(document.getElementById("res-speed")?.textContent || "0");

  if (!mode || Number.isNaN(score)) {
    statusEl.textContent = "スコアの読み取りに失敗しました。";
    statusEl.className = "ranking-status error";
    return;
  }

  sendBtn.disabled = true;
  statusEl.textContent = "確認中...";
  statusEl.className = "ranking-status";

  try {
    const docId = `${mode}_${currentUid}`;
    const docRef = doc(db, "rankings", docId);
    const existing = await getDoc(docRef);

    // すでに登録済みで、今回のスコアが自己ベスト以下なら上書きしない
    if (existing.exists() && existing.data().score >= score) {
      hasSubmittedThisResult = true;
      statusEl.textContent = `登録済みの自己ベスト（${Number(existing.data().score).toLocaleString()}点）の方が高いため維持しました。`;
      statusEl.className = "ranking-status";
      return;
    }

    await setDoc(docRef, {
      mode,
      name,
      score,
      speed,
      spells,
      uid: currentUid,
      createdAt: serverTimestamp()
    });

    localStorage.setItem("spelltrace_player_name", name);
    hasSubmittedThisResult = true;
    statusEl.textContent = existing.exists()
      ? "自己ベストを更新しました！"
      : "ランキングに登録しました！";
    statusEl.className = "ranking-status";

    // 裏でランキング表示も最新化
    loadRanking(currentModeKey);
  } catch (err) {
    console.error("スコア登録エラー:", err);
    sendBtn.disabled = false;
    statusEl.textContent = "登録に失敗しました。";
    statusEl.className = "ranking-status error";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const nameInput = document.getElementById("ranking-player-name");
  const savedName = localStorage.getItem("spelltrace_player_name");
  if (nameInput && savedName) nameInput.value = savedName;

  document.getElementById("btn-submit-ranking")?.addEventListener("click", submitScore);

  // ランキングタブを開いたときに最新を取得
  document.querySelectorAll('.tab-btn[data-tab="ranking"]').forEach((btn) => {
    btn.addEventListener("click", () => loadRanking(currentModeKey));
  });

  // MENUボタンを押したとき、すでにランキングタブが開いていれば最新を取得
  document.getElementById("btn-menu-open")?.addEventListener("click", () => {
    const rankingPane = document.getElementById("tab-ranking");
    if (rankingPane && rankingPane.classList.contains("active")) {
      loadRanking(currentModeKey);
    }
  });

  // モード切替時に最新を取得
  const modeTabs = document.getElementById("ranking-mode-tabs");
  if (modeTabs) {
    modeTabs.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        modeTabs.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        currentModeKey = chip.dataset.mode;
        loadRanking(currentModeKey);
      });
    });
  }

  const resultScreen = document.getElementById("screen-result");
  if (resultScreen) {
    const observer = new MutationObserver(() => {
      if (!resultScreen.classList.contains("active")) return;

      const box = document.getElementById("ranking-submit-box");
      const titleText = (document.getElementById("result-title")?.textContent || "").toUpperCase();
      const sendBtn = document.getElementById("btn-submit-ranking");
      const statusEl = document.getElementById("ranking-submit-status");

      if (titleText.includes("OVER") || titleText.includes("DEFEAT")) {
        box?.classList.add("hidden");
      } else {
        hasSubmittedThisResult = false;
        if (sendBtn) sendBtn.disabled = false;
        if (statusEl) statusEl.textContent = "";
        box?.classList.remove("hidden");
      }
    });
    observer.observe(resultScreen, { attributes: true, attributeFilter: ["class"] });
  }
});