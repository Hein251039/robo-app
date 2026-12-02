// ===== Robo People — スマホ用 管理アプリ =====
// 人の登録（顔写真＋名前＋権限）、削除、権限変更、リモコン、記録
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, deleteDoc, updateDoc, doc, onSnapshot,
         query, orderBy, limit, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);
const $ = (id) => document.getElementById(id);

// ---------- ログイン ----------
$("loginBtn").onclick = async () => {
  $("loginErr").textContent = "";
  try { await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value); }
  catch (e) { $("loginErr").textContent = "Sign-in failed. Check email / password."; }
};
$("logoutBtn").onclick = () => signOut(auth);

let unsub = [];
onAuthStateChanged(auth, (user) => {
  unsub.forEach((u) => u()); unsub = [];
  $("loginView").classList.toggle("hidden", !!user);
  $("appView").classList.toggle("hidden", !user);
  if (user) startApp();
});

// ---------- 画像を小さくする（Firestore に入れるため 320px・JPEG） ----------
function shrink(file, max = 320) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

// ---------- アプリ本体 ----------
function startApp() {
  // 人の一覧（リアルタイム）
  unsub.push(onSnapshot(query(collection(db, "people"), orderBy("createdAt")), (snap) => {
    const ul = $("peopleList"); ul.innerHTML = "";
    $("emptyPeople").classList.toggle("hidden", !snap.empty);
    snap.forEach((d) => {
      const p = d.data();
      const li = document.createElement("li");
      li.innerHTML = `
        <img class="face" alt="">
        <div class="who"><b></b><small>${p.embeddingReady ? "✅ robot learned" : "⏳ waiting for robot"}</small></div>
        <select>
          <option value="owner">👑 Owner</option>
          <option value="friend">🙂 Friend</option>
        </select>
        <button class="small" title="Delete">🗑</button>`;
      li.querySelector("img").src = p.photo || "";
      li.querySelector("b").textContent = p.name;          // 名前は textContent で（安全）
      const sel = li.querySelector("select"); sel.value = p.role;
      sel.onchange = () => updateDoc(doc(db, "people", d.id), { role: sel.value });
      li.querySelector("button").onclick = async () => {
        if (confirm(`Delete ${p.name}? Their face data will be removed.`)) await deleteDoc(doc(db, "people", d.id));
      };
      ul.appendChild(li);
    });
  }));

  // 記録（最新 30 件）
  unsub.push(onSnapshot(query(collection(db, "logs"), orderBy("time", "desc"), limit(30)), (snap) => {
    const ul = $("logList"); ul.innerHTML = "";
    snap.forEach((d) => {
      const l = d.data(); const li = document.createElement("li");
      const t = l.time?.toDate ? l.time.toDate().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      li.innerHTML = `<time></time><span></span>`;
      li.querySelector("time").textContent = t;
      li.querySelector("span").textContent = `${l.name || "?"} ${l.text || ""}`;
      ul.appendChild(li);
    });
  }));

  // ロボットの状態（PC が 10 秒ごとに書く）
  unsub.push(onSnapshot(doc(db, "robot", "status"), (d) => {
    const s = d.data(); const pill = $("robotStatus");
    const on = s?.lastSeen?.toDate && (Date.now() - s.lastSeen.toDate().getTime() < 30000);
    pill.textContent = on ? "● online" : "● offline";
    pill.className = "pill " + (on ? "on" : "off");
  }));
}

// ---------- 追加フォーム ----------
let photoData = null;
$("openAdd").onclick = () => { $("addCard").classList.remove("hidden"); $("newName").focus(); };
$("cancelAdd").onclick = resetAdd;
$("photo").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  photoData = await shrink(f);
  $("preview").src = photoData; $("preview").classList.remove("hidden");
};
$("saveAdd").onclick = async () => {
  const name = $("newName").value.trim();
  const role = document.querySelector("input[name=role]:checked").value;
  if (!name)          return ($("addErr").textContent = "Enter a name.");
  if (!photoData)     return ($("addErr").textContent = "Take a selfie first.");
  if (!$("consent").checked) return ($("addErr").textContent = "Please confirm the person agreed.");
  $("saveAdd").disabled = true;
  try {
    await addDoc(collection(db, "people"), { name, role, photo: photoData, embeddingReady: false, createdAt: serverTimestamp() });
    resetAdd();
  } catch (e) { $("addErr").textContent = "Could not save: " + e.code; }
  $("saveAdd").disabled = false;
};
function resetAdd() {
  $("addCard").classList.add("hidden"); $("newName").value = ""; $("consent").checked = false;
  $("preview").classList.add("hidden"); $("addErr").textContent = ""; photoData = null; $("photo").value = "";
}

// ---------- リモコン（PC が受け取って Arduino へ） ----------
document.querySelectorAll("[data-cmd]").forEach((b) => {
  b.onclick = () => addDoc(collection(db, "commands"), { cmd: b.dataset.cmd, time: serverTimestamp(), done: false });
});

// オフラインでも開けるように（PWA）
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
