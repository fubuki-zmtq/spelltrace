import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBXRq5p2XZViKjA251EfAqYlkMJNaD1pnA",
  authDomain: "zmtq-spelltrace.firebaseapp.com",
  projectId: "zmtq-spelltrace",
  storageBucket: "zmtq-spelltrace.firebasestorage.app",
  messagingSenderId: "162843509072",
  appId: "1:162843509072:web:a018c24d04381f8bb0ec55"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

let currentUid = null;
let currentModeKey = "normal_practice";
let hasSubmittedThisResult = false;

// 起動時に匿名ログイン
signInAnonymously(auth)
  .then((cred) => {
    currentUid = cred.user.uid;
  })
  .catch((err) => {
    console.error("Firebase匿名認証エラー:", err);
  });

// リザルト画面の表示文字列からモードキーを判定
function detectModeKey(labelText) {
  const t = (labelText || "").toUpperCase();
  if (t.includes("PRACTICE")) return "normal_practice";
  if (t.includes("CHALLENGE")) return "normal_challenge";
  if (t.includes("MASTER")) return "normal_master";
  if (t.includes("3 MIN") || t.includes("180")) return "endless_180";
  if (t.includes("1 MIN") || t.includes("60") || t.includes("ENDLESS")) return "endless_60";
  return null;
}

// HTMLエスケープ（XSS対策）
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ランキング一覧を読み込んで表示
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
    snap.forEach((doc) => {
      const d = doc.data();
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
    listEl.innerHTML = '<p class="ranking-empty">読み込みに失敗しました（コンソールを確認してください）</p>';
  }
}

// スコア送信処理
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
  statusEl.textContent = "送信中...";
  statusEl.className = "ranking-status";

  try {
    await addDoc(collection(db, "rankings"), {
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
    statusEl.textContent = "ランキングに登録しました！";
    statusEl.className = "ranking-status";
  } catch (err) {
    console.error("スコア登録エラー:", err);
    sendBtn.disabled = false;
    statusEl.textContent = "登録に失敗しました。";
    statusEl.className = "ranking-status error";
  }
}

// 初期化・イベント設定
document.addEventListener("DOMContentLoaded", () => {
  // 前回のプレイヤー名を復元
  const nameInput = document.getElementById("ranking-player-name");
  const savedName = localStorage.getItem("spelltrace_player_name");
  if (nameInput && savedName) nameInput.value = savedName;

  // 登録ボタン
  document.getElementById("btn-submit-ranking")?.addEventListener("click", submitScore);

  // ランキングタブが開かれたら読み込み
  document.querySelectorAll('.tab-btn[data-tab="ranking"]').forEach((btn) => {
    btn.addEventListener("click", () => loadRanking(currentModeKey));
  });

  // ランキング内のモード切替ボタン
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

  // リザルト画面が表示されたタイミングを自動検知
  const resultScreen = document.getElementById("screen-result");
  if (resultScreen) {
    const observer = new MutationObserver(() => {
      if (!resultScreen.classList.contains("active")) return;

      const box = document.getElementById("ranking-submit-box");
      const titleText = (document.getElementById("result-title")?.textContent || "").toUpperCase();
      const sendBtn = document.getElementById("btn-submit-ranking");
      const statusEl = document.getElementById("ranking-submit-status");

      // GAME OVER（敗北）のときは登録欄を隠す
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