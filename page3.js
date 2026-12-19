const STORAGE_KEY = "capital_play_state_v1";
const TOKEN_KEY = "capital_play_session_token_v1";

const signInTabBtn = document.getElementById("signInTabBtn");
const createTabBtn = document.getElementById("createTabBtn");
const signInForm = document.getElementById("signInForm");
const createAccountForm = document.getElementById("createAccountForm");

const authErrorBox = document.getElementById("authErrorBox");
const authSuccessBox = document.getElementById("authSuccessBox");
const savedAccountBox = document.getElementById("savedAccountBox");
const savedAccountText = document.getElementById("savedAccountText");
const continueDashboardBtn = document.getElementById("continueDashboardBtn");

const signInEmail = document.getElementById("signInEmail");
const signInPassword = document.getElementById("signInPassword");
const toggleSignInPassBtn = document.getElementById("toggleSignInPassBtn");
const signInPassStatus = document.getElementById("signInPassStatus");
const rememberCredentials = document.getElementById("rememberCredentials");

const createName = document.getElementById("createName");
const createEmail = document.getElementById("createEmail");
const createPassword = document.getElementById("createPassword");
const toggleCreatePassBtn = document.getElementById("toggleCreatePassBtn");
const createPassStatus = document.getElementById("createPassStatus");

function getSessionToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function setSessionToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

function authHeaders() {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function normalizeState(parsed) {
  const src = parsed && typeof parsed === "object" ? parsed : {};
  return {
    users: Array.isArray(src.users) ? src.users : [],
    currentUserId: src.currentUserId || null,
    rememberedCreds: null,
    deposits: Array.isArray(src.deposits) ? src.deposits : [],
    withdrawals: Array.isArray(src.withdrawals) ? src.withdrawals : [],
    lastNotice: typeof src.lastNotice === "string" ? src.lastNotice : ""
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return normalizeState(null);
    return normalizeState(JSON.parse(raw));
  } catch {
    return normalizeState(null);
  }
}

function saveState(stateObj) {
  const clean = normalizeState(stateObj);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {}
  return clean;
}

async function syncUserToServer(userPayload) {
  try {
    const res = await fetch("/api/users/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userPayload)
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.ok || !json.user) return null;
    if (json.sessionToken) setSessionToken(json.sessionToken);
    return json;
  } catch {
    return null;
  }
}

async function fetchServerSession() {
  const token = getSessionToken();
  if (!token) return null;
  try {
    const res = await fetch("/api/session", {
      cache: "no-store",
      headers: { ...authHeaders() }
    });
    if (res.status === 401) {
      setSessionToken("");
      return null;
    }
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.ok || !json.authenticated || !json.user) return null;

    const clean = normalizeState({
      users: [json.user],
      currentUserId: json.user.id,
      deposits: json.deposits || [],
      withdrawals: json.withdrawals || [],
      lastNotice: ""
    });
    return saveState(clean);
  } catch {
    return null;
  }
}

function clearMessages() {
  authErrorBox.textContent = "";
  authErrorBox.classList.add("hidden");
  authSuccessBox.textContent = "";
  authSuccessBox.classList.add("hidden");
}

function showError(msg) {
  authSuccessBox.classList.add("hidden");
  authErrorBox.textContent = msg;
  authErrorBox.classList.remove("hidden");
}

function showSuccess(msg) {
  authErrorBox.classList.add("hidden");
  authSuccessBox.textContent = msg;
  authSuccessBox.classList.remove("hidden");
}

function setMode(mode) {
  clearMessages();
  if (mode === "signup") {
    createAccountForm.classList.remove("hidden");
    signInForm.classList.add("hidden");
    createTabBtn.className = "tab-btn active-create";
    signInTabBtn.className = "tab-btn";
  } else {
    signInForm.classList.remove("hidden");
    createAccountForm.classList.add("hidden");
    signInTabBtn.className = "tab-btn active-signin";
    createTabBtn.className = "tab-btn";
  }
}

function updateSignInStatus() {
  const len = signInPassword.value.length;
  signInPassStatus.classList.remove("valid", "invalid");
  if (len === 0) {
    signInPassStatus.textContent = "Status: waiting for password input";
  } else if (len < 6) {
    signInPassStatus.textContent = `Status: ${len} characters entered (minimum 6)`;
    signInPassStatus.classList.add("invalid");
  } else {
    signInPassStatus.textContent = `Status: ready (${len} characters)`;
    signInPassStatus.classList.add("valid");
  }
}

function updateCreateStatus() {
  const len = createPassword.value.length;
  createPassStatus.classList.remove("valid", "invalid");
  if (len === 0) {
    createPassStatus.textContent = "Status: enter at least 6 characters";
  } else if (len < 6) {
    createPassStatus.textContent = `Status: too short (${len}/6 characters)`;
    createPassStatus.classList.add("invalid");
  } else {
    createPassStatus.textContent = `Status: valid password length (${len} characters)`;
    createPassStatus.classList.add("valid");
  }
}

function applySavedAccountState(verifiedState) {
  const state = verifiedState || loadState();
  const activeUser =
    getSessionToken() && state.currentUserId
      ? state.users.find((u) => u.id === state.currentUserId) || null
      : null;

  if (activeUser) {
    savedAccountText.textContent = `Signed in as ${activeUser.name} (${activeUser.email}). You can continue straight to your dashboard.`;
    savedAccountBox.classList.remove("hidden");
  } else {
    savedAccountBox.classList.add("hidden");
  }
}

continueDashboardBtn.addEventListener("click", async () => {
  const verified = await fetchServerSession();
  if (!verified || !verified.currentUserId) {
    savedAccountBox.classList.add("hidden");
    showError("No active verified player session found. Please sign in or create an account.");
    return;
  }
  window.location.href = "dashboard.html";
});

toggleSignInPassBtn.addEventListener("click", () => {
  const isPass = signInPassword.type === "password";
  signInPassword.type = isPass ? "text" : "password";
  toggleSignInPassBtn.textContent = isPass ? "Hide" : "Show";
});

toggleCreatePassBtn.addEventListener("click", () => {
  const isPass = createPassword.type === "password";
  createPassword.type = isPass ? "text" : "password";
  toggleCreatePassBtn.textContent = isPass ? "Hide" : "Show";
});

signInPassword.addEventListener("input", updateSignInStatus);
createPassword.addEventListener("input", updateCreateStatus);

signInTabBtn.addEventListener("click", () => setMode("signin"));
createTabBtn.addEventListener("click", () => setMode("signup"));

signInForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const email = signInEmail.value.trim().toLowerCase();
  const password = signInPassword.value;

  if (!email) return showError("Please enter your email address.");
  if (!password) return showError("Please enter your password.");

  const serverRes = await syncUserToServer({ email });
  if (!serverRes || !serverRes.user) {
    return showError("Cannot sign in right now. Please check your connection and try again.");
  }

  const nextState = normalizeState({
    users: [serverRes.user],
    currentUserId: serverRes.user.id,
    deposits: serverRes.data?.deposits || [],
    withdrawals: serverRes.data?.withdrawals || [],
    lastNotice: serverRes.data?.lastNotice || ""
  });
  saveState(nextState);

  showSuccess("Signed in successfully. Opening your dashboard...");
  window.location.href = "dashboard.html";
});

createAccountForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const name = createName.value.trim();
  const email = createEmail.value.trim().toLowerCase();
  const password = createPassword.value;

  if (!name) return showError("Please enter your full name.");
  if (!email || !email.includes("@")) return showError("Please enter a valid email address.");
  if (password.length < 6) return showError("Password must be at least 6 characters long.");

  const serverRes = await syncUserToServer({ name, email });
  if (!serverRes || !serverRes.user) {
    return showError("Cannot create account right now. Please check your connection and try again.");
  }

  const nextState = normalizeState({
    users: [serverRes.user],
    currentUserId: serverRes.user.id,
    deposits: serverRes.data?.deposits || [],
    withdrawals: serverRes.data?.withdrawals || [],
    lastNotice: "Account created with 0.00 Birr starting balance."
  });
  saveState(nextState);

  showSuccess("Account created successfully. Opening your dashboard...");
  window.location.href = "dashboard.html";
});

const params = new URLSearchParams(window.location.search);
const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
setMode(initialMode);

(async function initAuthPage() {
  const verified = await fetchServerSession();
  applySavedAccountState(verified);
  updateSignInStatus();
  updateCreateStatus();
})();