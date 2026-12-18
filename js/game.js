const wrap = document.getElementById("skyWrap");
const playerNameTop = document.getElementById("playerNameTop");
const balVal = document.getElementById("balVal");
const activeStakeVal = document.getElementById("activeStakeVal");
const modeBadge = document.getElementById("modeBadge");

const openSettingsBtn = document.getElementById("openSettingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");
const settingsBackdrop = document.getElementById("settingsBackdrop");
const settingsModal = document.getElementById("settingsModal");

const historyRow = document.getElementById("historyRow");
const logList = document.getElementById("logList");
const chaseViewBtn = document.getElementById("chaseViewBtn");
const sideViewBtn = document.getElementById("sideViewBtn");
const frontViewBtn = document.getElementById("frontViewBtn");
const nightToggleBtn = document.getElementById("nightToggleBtn");
const toggleSoundBtn = document.getElementById("toggleSoundBtn");
const dashNavBtn = document.getElementById("dashNavBtn");
const quickDashLink = document.getElementById("quickDashLink");
const quickHomeLink = document.getElementById("quickHomeLink");

const multDisplay = document.getElementById("multDisplay");
const statusText = document.getElementById("statusText");
const livePayoutPill = document.getElementById("livePayoutPill");
const mainActionBtn = document.getElementById("mainActionBtn");
const stakeChips = document.querySelectorAll(".stake-chip");

function setSettingsOpen(isOpen) {
  settingsModal.classList.toggle("open", isOpen);
  settingsBackdrop.classList.toggle("open", isOpen);
  openSettingsBtn.classList.toggle("open", isOpen);
}

openSettingsBtn.addEventListener("click", () => {
  setSettingsOpen(!settingsModal.classList.contains("open"));
});

closeSettingsBtn.addEventListener("click", () => setSettingsOpen(false));
settingsBackdrop.addEventListener("click", () => setSettingsOpen(false));

// 1. THREE.JS 3D SCENE
const scene = new THREE.Scene();
const fog = new THREE.FogExp2(0x7dd3fc, 0.0085);
scene.background = new THREE.Color(0x7dd3fc);
scene.fog = fog;

function getViewportSize() {
  return {
    w: wrap.clientWidth || 430,
    h: wrap.clientHeight || window.innerHeight
  };
}

const initSize = getViewportSize();
const camera = new THREE.PerspectiveCamera(56, initSize.w / initSize.h, 0.1, 240);

const cameraPresets = {
  chase: {
    pos: new THREE.Vector3(2.4, 2.2, 9.5),
    look: new THREE.Vector3(0, 0.35, -2.2)
  },
  side: {
    pos: new THREE.Vector3(7.4, 2.3, 1.8),
    look: new THREE.Vector3(0, 0.35, 0)
  },
  front: {
    pos: new THREE.Vector3(0, 1.35, -11.5),
    look: new THREE.Vector3(0, 0.8, 0.4)
  }
};

let viewMode = "chase";
const desiredCamPos = cameraPresets.chase.pos.clone();
const currentLookAt = cameraPresets.chase.look.clone();
const desiredLookAt = cameraPresets.chase.look.clone();

camera.position.copy(desiredCamPos);
camera.lookAt(currentLookAt);

function setCameraView(mode) {
  if (!cameraPresets[mode]) return;
  viewMode = mode;
  desiredCamPos.copy(cameraPresets[mode].pos);
  desiredLookAt.copy(cameraPresets[mode].look);

  chaseViewBtn.classList.toggle("active-opt", mode === "chase");
  sideViewBtn.classList.toggle("active-opt", mode === "side");
  frontViewBtn.classList.toggle("active-opt", mode === "front");
}

chaseViewBtn.addEventListener("click", () => setCameraView("chase"));
sideViewBtn.addEventListener("click", () => setCameraView("side"));
frontViewBtn.addEventListener("click", () => setCameraView("front"));

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(initSize.w, initSize.h);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
wrap.appendChild(renderer.domElement);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.92);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
keyLight.position.set(6, 18, -10);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
rimLight.position.set(-8, 8, 12);
scene.add(rimLight);

const sunOrb = new THREE.Mesh(
  new THREE.SphereGeometry(3.2, 20, 20),
  new THREE.MeshBasicMaterial({ color: 0xfef08a })
);
sunOrb.position.set(14, 15, 65);
scene.add(sunOrb);

const groundMat = new THREE.MeshStandardMaterial({
  color: 0x1e6b52,
  roughness: 0.92,
  metalness: 0.05
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 280), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -3.5, -35);
scene.add(ground);

const runwayMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
const runwayStrip = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 220), runwayMat);
runwayStrip.position.set(0, -3.44, -30);
scene.add(runwayStrip);

const centerLine = new THREE.Mesh(
  new THREE.BoxGeometry(0.14, 0.1, 220),
  new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75 })
);
centerLine.position.set(0, -3.4, -30);
scene.add(centerLine);

const skyGates = [];
const gateGeo = new THREE.TorusGeometry(4.2, 0.05, 10, 32);
const gateMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.22
});
for (let i = 0; i < 6; i++) {
  const g = new THREE.Mesh(gateGeo, gateMat);
  g.position.set(0, 1.2 + i * 0.6, -16 - i * 18);
  scene.add(g);
  skyGates.push(g);
}

const clouds = [];
const cloudGeo = new THREE.IcosahedronGeometry(1.2, 2);
const cloudMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.85,
  transparent: true,
  opacity: 0.78
});
for (let i = 0; i < 24; i++) {
  const c = new THREE.Mesh(cloudGeo, cloudMat);
  c.position.set(
    (Math.random() - 0.5) * 48,
    -0.4 + Math.random() * 12,
    -Math.random() * 100 + 25
  );
  const s = 0.85 + Math.random() * 1.35;
  c.scale.set(s * 1.75, s * 0.55, s * 1.15);
  scene.add(c);
  clouds.push(c);
}

const speedLines = [];
const lineGeo = new THREE.BoxGeometry(0.03, 0.03, 2.8);
const lineMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.28
});
for (let i = 0; i < 26; i++) {
  const l = new THREE.Mesh(lineGeo, lineMat);
  l.position.set(
    (Math.random() - 0.5) * 22,
    -1.5 + Math.random() * 9,
    -Math.random() * 75 + 20
  );
  scene.add(l);
  speedLines.push(l);
}

// Sleek 3D Jet
const jet = new THREE.Group();

const bodyMat = new THREE.MeshStandardMaterial({
  color: 0xf8fafc,
  metalness: 0.6,
  roughness: 0.22
});
const accentMat = new THREE.MeshStandardMaterial({
  color: 0x0284c7,
  metalness: 0.5,
  roughness: 0.25
});
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xeab308,
  metalness: 0.65,
  roughness: 0.22
});
const darkMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  metalness: 0.5,
  roughness: 0.35
});

const mainBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.24, 0.34, 3.3, 20),
  bodyMat
);
mainBody.rotation.x = Math.PI / 2;
jet.add(mainBody);

const noseCone = new THREE.Mesh(
  new THREE.ConeGeometry(0.24, 1.15, 20),
  goldMat
);
noseCone.rotation.x = -Math.PI / 2;
noseCone.position.z = -2.22;
jet.add(noseCone);

const canopy = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 16, 12),
  darkMat
);
canopy.scale.set(0.85, 0.65, 2.1);
canopy.position.set(0, 0.22, -0.75);
jet.add(canopy);

const sweptWing = new THREE.Mesh(
  new THREE.BoxGeometry(3.8, 0.05, 0.95),
  accentMat
);
sweptWing.position.set(0, 0.0, 0.15);
jet.add(sweptWing);

const leftPod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 10), goldMat);
leftPod.rotation.x = Math.PI / 2;
leftPod.position.set(-1.92, 0.0, 0.25);
jet.add(leftPod);

const rightPod = leftPod.clone();
rightPod.position.x = 1.92;
jet.add(rightPod);

const redTip = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 10, 10),
  new THREE.MeshBasicMaterial({ color: 0xef4444 })
);
redTip.position.set(-1.98, 0.02, 0.25);
jet.add(redTip);

const greenTip = new THREE.Mesh(
  new THREE.SphereGeometry(0.08, 10, 10),
  new THREE.MeshBasicMaterial({ color: 0x22c55e })
);
greenTip.position.set(1.98, 0.02, 0.25);
jet.add(greenTip);

const leftTail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.65), goldMat);
leftTail.position.set(-0.26, 0.34, 1.35);
leftTail.rotation.z = 0.22;
leftTail.rotation.x = -0.22;
jet.add(leftTail);

const rightTail = leftTail.clone();
rightTail.position.x = 0.26;
rightTail.rotation.z = -0.22;
jet.add(rightTail);

const nozzle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.21, 0.25, 0.35, 16),
  darkMat
);
nozzle.rotation.x = Math.PI / 2;
nozzle.position.z = 1.75;
jet.add(nozzle);

const flameMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.92
});
const flame = new THREE.Mesh(
  new THREE.ConeGeometry(0.17, 1.1, 14),
  flameMat
);
flame.rotation.x = Math.PI / 2;
flame.position.z = 2.35;
jet.add(flame);

jet.position.set(0, -0.7, 0.5);
scene.add(jet);

let isNight = false;

function setNightMode(enableNight) {
  isNight = Boolean(enableNight);
  document.body.classList.toggle("theme-night", isNight);
  nightToggleBtn.classList.toggle("active-opt", isNight);
  nightToggleBtn.textContent = isNight ? "Day Mode" : "Night Mode";

  if (isNight) {
    scene.background.setHex(0x061024);
    fog.color.setHex(0x061024);
    groundMat.color.setHex(0x0b172e);
    cloudMat.color.setHex(0x93c5fd);
    cloudMat.opacity = 0.42;
    sunOrb.material.color.setHex(0xe2e8f0);
    ambientLight.intensity = 0.72;
  } else {
    scene.background.setHex(0x7dd3fc);
    fog.color.setHex(0x7dd3fc);
    groundMat.color.setHex(0x1e6b52);
    cloudMat.color.setHex(0xffffff);
    cloudMat.opacity = 0.78;
    sunOrb.material.color.setHex(0xfef08a);
    ambientLight.intensity = 0.92;
  }
}

nightToggleBtn.addEventListener("click", () => {
  setNightMode(!isNight);
});

const particles = [];
const partGeo = new THREE.SphereGeometry(0.14, 8, 8);

function spawnBurst(origin, colors, count = 36, speedScale = 0.24) {
  for (let i = 0; i < count; i++) {
    const hex = colors[i % colors.length];
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    const mesh = new THREE.Mesh(partGeo, mat);
    mesh.position.copy(origin);

    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.35) * 2,
      (Math.random() - 0.5) * 2
    )
      .normalize()
      .multiplyScalar((0.35 + Math.random() * 0.85) * speedScale);

    scene.add(mesh);
    particles.push({
      mesh,
      vel,
      life: 1.0,
      decay: 0.018 + Math.random() * 0.015
    });
  }
}

let shakeTime = 0;

// 2. STRICT REAL vs DEMO RESOLUTION & DASHBOARD BALANCE SYNC
const USERS_STORAGE_KEY = "capital_plus_users_v1";
const CURRENT_USER_KEY = "capital_plus_current_user_v1";
const UNIFIED_STORAGE_KEY = "capital_play_state_v1";

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    // Ignore storage errors
  }
}

function resolveRealUser() {
  const session = readJson(CURRENT_USER_KEY, null);
  const users = readJson(USERS_STORAGE_KEY, []);
  if (session && Array.isArray(users)) {
    const found =
      users.find(
        (u) =>
          u.id === session.id ||
          String(u.email || "").toLowerCase() === String(session.email || "").toLowerCase()
      ) || null;
    if (found) return found;
  }

  const unified = readJson(UNIFIED_STORAGE_KEY, null);
  if (unified && Array.isArray(unified.users)) {
    if (unified.currentUserId) {
      const byId = unified.users.find((u) => u.id === unified.currentUserId);
      if (byId) return byId;
    }
    if (unified.rememberedCreds && unified.rememberedCreds.email) {
      const byEmail = unified.users.find(
        (u) =>
          String(u.email || "").toLowerCase() ===
          String(unified.rememberedCreds.email || "").toLowerCase()
      );
      if (byEmail) return byEmail;
    }
    if (unified.users.length > 0) {
      return unified.users[unified.users.length - 1];
    }
  }
  return null;
}

const urlParams = new URLSearchParams(window.location.search);
const queryMode = (urlParams.get("mode") || "").toLowerCase();
const queryDemoAmt = Number(urlParams.get("demoAmount"));

const potentialUser = resolveRealUser();
const referrerIsDashboard =
  typeof document.referrer === "string" &&
  document.referrer.toLowerCase().includes("dashboard");

const isRealSession =
  queryMode === "real" ||
  referrerIsDashboard ||
  localStorage.getItem("capital_plus_mode") === "REAL" ||
  Boolean(potentialUser && queryMode !== "demo");

const gameMode = isRealSession ? "REAL" : "DEMO";
let activeUser = gameMode === "REAL" ? potentialUser : null;

function applyDashboardVisibilityByMode() {
  const dashLinks = [dashNavBtn, quickDashLink].filter(Boolean);
  dashLinks.forEach((el) => {
    if (gameMode === "DEMO") {
      el.style.display = "none";
      el.setAttribute("aria-hidden", "true");
      el.tabIndex = -1;
      el.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      });
    } else {
      el.style.display = "";
      el.removeAttribute("aria-hidden");
      el.tabIndex = 0;
    }
  });
}

if (gameMode === "REAL") {
  localStorage.setItem("capital_plus_mode", "REAL");
  modeBadge.textContent = "REAL";
  playerNameTop.textContent = (activeUser && activeUser.name) || "Player";
} else {
  localStorage.setItem("capital_plus_mode", "DEMO");
  modeBadge.textContent = "DEMO";
  playerNameTop.textContent = "Demo Player";
}
applyDashboardVisibilityByMode();

function getLatestRealBalance() {
  const freshUser = resolveRealUser();
  if (freshUser) {
    activeUser = freshUser;
    if (Number.isFinite(Number(freshUser.balance))) {
      return Math.max(0, Number(freshUser.balance));
    }
  }
  const dashBal = Number(localStorage.getItem("capital_plus_dashboard_bal"));
  if (Number.isFinite(dashBal) && dashBal >= 0) {
    return dashBal;
  }
  const skyBal = Number(localStorage.getItem("sky_surge_bal"));
  if (Number.isFinite(skyBal) && skyBal >= 0) {
    return skyBal;
  }
  return 0;
}

let balance = 1000;
if (gameMode === "REAL") {
  balance = getLatestRealBalance();
} else {
  if (Number.isFinite(queryDemoAmt) && queryDemoAmt >= 1) {
    balance = Number(queryDemoAmt.toFixed(2));
    localStorage.setItem("sky_surge_bal", String(balance));
  } else {
    balance = Number(localStorage.getItem("sky_surge_bal") || 1000);
    if (localStorage.getItem("capital_plus_demo_start") === "1") {
      const startAmt = Number(localStorage.getItem("sky_surge_bal"));
      if (Number.isFinite(startAmt) && startAmt >= 20) {
        balance = Math.floor(startAmt);
      }
      localStorage.removeItem("capital_plus_demo_start");
    }
    if (!Number.isFinite(balance) || balance <= 0) balance = 1000;
  }
}

let selectedStake = 50;
if (balance < selectedStake) {
  const validChip = Array.from(stakeChips).find((c) => Number(c.dataset.stake) <= balance);
  selectedStake = validChip ? Number(validChip.dataset.stake) : Math.max(1, Math.floor(balance));
}

stakeChips.forEach((c) => {
  c.classList.toggle("active", Number(c.dataset.stake) === selectedStake);
});
activeStakeVal.textContent = String(selectedStake);
livePayoutPill.textContent = `Est. Payout: ${selectedStake} Birr`;

let currentRoundStake = selectedStake;
let phase = "IDLE";
let multiplier = 1.0;
let crashPoint = 1.0;
let lastTickStep = 1.0;
let soundEnabled = true;

let roundLogs = JSON.parse(localStorage.getItem("sky_surge_logs") || "[]");
let audioCtx = null;

let syncInFlight = Promise.resolve();

async function syncBalanceToStorage(cleanBal) {
  const numBal = Math.max(0, Number(cleanBal) || 0);
  localStorage.setItem("sky_surge_bal", String(numBal));
  if (gameMode !== "REAL") return;

  localStorage.setItem("capital_plus_dashboard_bal", String(numBal));

  const targetUser = activeUser || resolveRealUser();
  if (targetUser) activeUser = targetUser;

  const users = readJson(USERS_STORAGE_KEY, []);
  if (activeUser && Array.isArray(users)) {
    const idx = users.findIndex(
      (u) =>
        u.id === activeUser.id ||
        String(u.email || "").toLowerCase() === String(activeUser.email || "").toLowerCase()
    );
    if (idx !== -1) {
      users[idx].balance = numBal;
      activeUser = users[idx];
      writeJson(USERS_STORAGE_KEY, users);
    }
  }

  const unified = readJson(UNIFIED_STORAGE_KEY, null);
  if (unified && typeof unified === "object" && Array.isArray(unified.users)) {
    const uIdx = activeUser
      ? unified.users.findIndex(
          (u) =>
            u.id === activeUser.id ||
            String(u.email || "").toLowerCase() === String(activeUser.email || "").toLowerCase()
        )
      : unified.currentUserId
      ? unified.users.findIndex((u) => u.id === unified.currentUserId)
      : unified.users.length - 1;
    if (uIdx !== -1) unified.users[uIdx].balance = numBal;
    writeJson(UNIFIED_STORAGE_KEY, unified);
  }

  syncInFlight = syncInFlight.then(async () => {
    try {
      const res = await fetch("/api/balance/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: activeUser ? activeUser.id : undefined,
          email: activeUser ? activeUser.email : undefined,
          balance: numBal
        })
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json && json.ok && json.data) {
        const latestUnified = readJson(UNIFIED_STORAGE_KEY, null);
        const mergedData = {
          ...json.data,
          currentUserId:
            (latestUnified && latestUnified.currentUserId) || json.data.currentUserId || null,
          rememberedCreds:
            (latestUnified && latestUnified.rememberedCreds) || json.data.rememberedCreds || null
        };
        if (Array.isArray(mergedData.users) && activeUser) {
          const sIdx = mergedData.users.findIndex(
            (u) =>
              u.id === activeUser.id ||
              String(u.email || "").toLowerCase() === String(activeUser.email || "").toLowerCase()
          );
          if (sIdx !== -1) mergedData.users[sIdx].balance = numBal;
        }
        writeJson(UNIFIED_STORAGE_KEY, mergedData);
      }
    } catch {}
  });

  await syncInFlight;
}

function updateBalanceUI() {
  const cleanBal = Math.max(0, Number(balance) || 0);
  balance = cleanBal;
  balVal.textContent = cleanBal.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
  void syncBalanceToStorage(cleanBal);
}
updateBalanceUI();

async function pullExternalBalanceIfIdle() {
  if (phase === "FLYING" || gameMode !== "REAL") return;
  await syncInFlight;
  const latest = getLatestRealBalance();
  if (Number.isFinite(latest) && latest !== balance) {
    balance = latest;
    balVal.textContent = balance.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
    localStorage.setItem("sky_surge_bal", String(balance));
    localStorage.setItem("capital_plus_dashboard_bal", String(balance));
  }
}

window.addEventListener("storage", pullExternalBalanceIfIdle);
window.addEventListener("focus", pullExternalBalanceIfIdle);

function renderHistory() {
  historyRow.innerHTML = "";
  roundLogs.slice(0, 6).forEach((item) => {
    const pill = document.createElement("span");
    pill.className = "hist-pill";
    pill.textContent = `${Number(item.mult).toFixed(2)}x`;
    pill.style.color = item.won ? "#10b981" : "#ef4444";
    historyRow.appendChild(pill);
  });

  logList.innerHTML = "";
  if (roundLogs.length === 0) {
    logList.innerHTML = `<div class="log-item"><span>No rounds recorded yet</span></div>`;
    return;
  }

  roundLogs.slice(0, 20).forEach((item) => {
    const row = document.createElement("div");
    row.className = "log-item";
    const rightText = item.won
      ? `<span class="log-win">Cash Out ${Number(item.mult).toFixed(2)}x (+${item.payout})</span>`
      : `<span class="log-lose">Crash ${Number(item.mult).toFixed(2)}x (-${item.stake})</span>`;
    row.innerHTML = `<span>Stake: <strong>${item.stake}</strong> · ${item.time}</span>${rightText}`;
    logList.appendChild(row);
  });
}
renderHistory();

function recordRound(multVal, stakeVal, payoutVal, won) {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  roundLogs.unshift({
    mult: Number(multVal.toFixed(2)),
    stake: stakeVal,
    payout: payoutVal,
    won,
    time: timeStr
  });
  roundLogs = roundLogs.slice(0, 30);
  localStorage.setItem("sky_surge_logs", JSON.stringify(roundLogs));
  renderHistory();
}

function playTone(freq, dur, type = "sine", vol = 0.11) {
  if (!soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {}
}

function playCashOutFanfare() {
  playTone(660, 0.14, "sine", 0.11);
  setTimeout(() => playTone(880, 0.22, "triangle", 0.12), 75);
}

function generateCrashPoint() {
  const r = Math.random();
  if (r < 0.10) return 1.0;
  const raw = 0.90 / (1 - r * 0.90);
  return Math.max(1.0, Math.min(12.0, Number(raw.toFixed(2))));
}

toggleSoundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  toggleSoundBtn.classList.toggle("active-opt", soundEnabled);
  toggleSoundBtn.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
});

stakeChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    if (phase === "FLYING") return;
    stakeChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    selectedStake = Number(chip.dataset.stake);
    activeStakeVal.textContent = String(selectedStake);
    livePayoutPill.textContent = `Est. Payout: ${selectedStake} Birr`;
    if (phase === "IDLE") {
      mainActionBtn.textContent = `Start Round (${selectedStake})`;
    }
  });
});

function startRound() {
  if (balance < selectedStake) {
    if (gameMode === "REAL") {
      statusText.textContent = "Insufficient balance — return to Dashboard to Deposit.";
      mainActionBtn.textContent = "Go to Dashboard";
      mainActionBtn.onclick = () => {
        window.location.href = "dashboard.html";
      };
      return;
    }
    statusText.textContent = "Balance low — reset to 1,000 Demo Birr";
    balance = 1000;
    updateBalanceUI();
    return;
  }

  mainActionBtn.onclick = null;
  currentRoundStake = selectedStake;
  balance -= currentRoundStake;
  updateBalanceUI();
  activeStakeVal.textContent = String(currentRoundStake);

  multiplier = 1.0;
  lastTickStep = 1.0;
  crashPoint = generateCrashPoint();
  phase = "FLYING";

  jet.visible = true;
  jet.position.set(0, -0.7, 0.5);
  jet.rotation.set(-0.1, 0, 0);

  multDisplay.className = "mult-num";
  multDisplay.textContent = "1.00x";
  statusText.textContent = "In Flight! Cash Out before round ends!";
  livePayoutPill.textContent = `Est. Payout: ${currentRoundStake} Birr (+0)`;

  mainActionBtn.className = "action-btn cash-btn";
  mainActionBtn.textContent = `Cash Out (${currentRoundStake})`;
  playTone(440, 0.14, "triangle", 0.12);
  setTimeout(() => playTone(660, 0.12, "sine", 0.08), 65);
}

function cashOut() {
  if (phase !== "FLYING") return;
  phase = "ENDED";

  const payout = Math.floor(currentRoundStake * multiplier);
  const netProfit = payout - currentRoundStake;
  balance += payout;
  updateBalanceUI();

  spawnBurst(jet.position, [0x10b981, 0xfacc15, 0x38bdf8], 28, 0.16);

  multDisplay.className = "mult-num cashed";
  const profitLabel = netProfit >= 0 ? `+${netProfit}` : `${netProfit}`;
  statusText.textContent = `Cashed Out! +${payout} Birr (${profitLabel} at ${multiplier.toFixed(2)}x)`;
  livePayoutPill.textContent = `New Amount: ${balance.toLocaleString()} Birr`;
  recordRound(multiplier, currentRoundStake, payout, true);
  playCashOutFanfare();

  mainActionBtn.className = "action-btn start-btn";
  mainActionBtn.textContent = `New Round (${selectedStake})`;
}

function triggerCrash() {
  if (phase !== "FLYING") return;
  phase = "ENDED";

  const burstPos = jet.position.clone();
  jet.visible = false;
  spawnBurst(burstPos, [0xef4444, 0xf97316, 0xfacc15], 44, 0.26);
  shakeTime = 18;

  multDisplay.className = "mult-num crashed";
  multDisplay.textContent = `${crashPoint.toFixed(2)}x`;
  statusText.textContent = `Ended at ${crashPoint.toFixed(2)}x! Lost ${currentRoundStake} Birr`;
  livePayoutPill.textContent = `New Amount: ${balance.toLocaleString()} Birr`;
  recordRound(crashPoint, currentRoundStake, 0, false);
  playTone(130, 0.42, "sawtooth", 0.14);

  mainActionBtn.className = "action-btn start-btn";
  mainActionBtn.textContent = `New Round (${selectedStake})`;
}

mainActionBtn.addEventListener("click", () => {
  if (phase === "FLYING") cashOut();
  else startRound();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    if (phase === "FLYING") cashOut();
    else startRound();
  } else if (e.code === "Escape") {
    setSettingsOpen(false);
  }
});

function handleResize() {
  const sz = getViewportSize();
  camera.aspect = sz.w / sz.h;
  camera.updateProjectionMatrix();
  renderer.setSize(sz.w, sz.h);
}

window.addEventListener("resize", handleResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", handleResize);
}

// 3. ANIMATION LOOP
function animate() {
  requestAnimationFrame(animate);

  const t = performance.now() * 0.001;
  const climbFactor = phase === "FLYING" ? Math.min(3.5, multiplier - 1) : 0;
  const speed = phase === "FLYING" ? 0.65 + climbFactor * 0.35 : 0.18;

  const targetGroundY = -3.5 - climbFactor * 0.75;
  ground.position.y += (targetGroundY - ground.position.y) * 0.05;
  runwayStrip.position.y = ground.position.y + 0.06;
  centerLine.position.y = ground.position.y + 0.1;

  clouds.forEach((c) => {
    c.position.z -= speed * 0.7;
    if (c.position.z < -95) {
      c.position.z = 25;
      c.position.x = (Math.random() - 0.5) * 48;
      c.position.y = -0.4 + Math.random() * 12;
    }
  });

  skyGates.forEach((g, idx) => {
    g.position.z += speed * 0.95;
    g.rotation.z = t * 0.25 + idx * 0.4;
    if (g.position.z > 12) {
      g.position.z = -115;
      g.position.y = 0.8 + Math.random() * 3.5;
    }
  });

  speedLines.forEach((l) => {
    l.position.z -= speed * 2.2;
    if (l.position.z < -75) {
      l.position.z = 20;
      l.position.x = (Math.random() - 0.5) * 22;
      l.position.y = -1.5 + Math.random() * 9;
    }
  });

  if (phase === "FLYING") {
    multiplier += 0.0065 + (multiplier - 1) * 0.0028;
    multDisplay.textContent = `${multiplier.toFixed(2)}x`;

    const estPayout = Math.floor(currentRoundStake * multiplier);
    const estProfit = estPayout - currentRoundStake;
    mainActionBtn.textContent = `Cash Out (${estPayout})`;
    livePayoutPill.textContent = `Est. Payout: ${estPayout} Birr (${estProfit >= 0 ? "+" + estProfit : estProfit})`;

    if (multiplier - lastTickStep >= 0.25) {
      lastTickStep += 0.25;
      playTone(460 + Math.min(450, multiplier * 65), 0.045, "sine", 0.04);
    }

    const targetY = Math.min(2.6, -0.7 + (multiplier - 1) * 1.25);
    jet.position.y += (targetY - jet.position.y) * 0.06;
    jet.position.x = Math.sin(t * 1.7) * 0.42;
    jet.position.z = 0.5 - Math.min(1.6, (multiplier - 1) * 0.45);
    jet.rotation.z = -Math.cos(t * 1.7) * 0.14;
    jet.rotation.x = -0.1 - Math.min(0.18, (multiplier - 1) * 0.04) + Math.sin(t * 3.1) * 0.025;

    flame.scale.set(1, 0.85 + Math.sin(t * 28) * 0.25 + Math.min(1.5, (multiplier - 1) * 0.25), 1);
    flameMat.color.setHex(multiplier >= 2.0 ? 0xfacc15 : 0x38bdf8);

    if (multiplier >= crashPoint) {
      triggerCrash();
    }
  } else {
    flame.scale.set(0.75, 0.5 + Math.sin(t * 16) * 0.1, 0.75);
    flameMat.color.setHex(0x38bdf8);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.mesh.position.add(p.vel);
    p.vel.y -= 0.004;
    p.life -= p.decay;
    p.mesh.scale.setScalar(Math.max(0.01, p.life));
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.geometry && p.mesh.material.dispose();
      particles.splice(i, 1);
    }
  }

  const activeDesiredPos = desiredCamPos.clone();
  const activeDesiredLook = desiredLookAt.clone();
  if (viewMode === "chase") {
    activeDesiredPos.y += (jet.position.y + 0.7) * 0.35;
    activeDesiredPos.z -= Math.min(1.4, climbFactor * 0.35);
    activeDesiredLook.y += (jet.position.y + 0.7) * 0.45;
  }

  camera.position.lerp(activeDesiredPos, 0.08);
  currentLookAt.lerp(activeDesiredLook, 0.08);

  if (shakeTime > 0) {
    shakeTime--;
    camera.position.x += (Math.random() - 0.5) * 0.35;
    camera.position.y += (Math.random() - 0.5) * 0.35;
  }

  camera.lookAt(currentLookAt);
  renderer.render(scene, camera);
}

animate();