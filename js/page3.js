const STORAGE_KEY = "capital_play_state_v1";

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

function normalizeState(parsed) {
  const src = parsed && typeof parsed === "object" ? parsed : {};
  return {
    users: Array.isArray(src.users) ? src.users : [],
    currentUserId: src.currentUserId || null,
    rememberedCreds: src.rememberedCreds || null,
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
  } catch (err) {
    return normalizeState(null);
  }
}

function saveState(stateObj) {
  const clean = normalizeState(stateObj);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch (err) {
    // ignore storage quota errors
  }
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
    return json;
  } catch (err) {
    return null;
  }
}

async function fetchServerState() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.ok || !json.data) return null;
    const local = loadState();
    const merged = normalizeState({
      ...json.data,
      currentUserId: json.data.currentUserId || local.currentUserId || null,
      rememberedCreds: json.data.rememberedCreds || local.rememberedCreds || null
    });
    return saveState(merged);
  } catch (err) {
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

function applySavedAccountState() {
  const state = loadState();
  const activeUser = state.users.find((u) => u.id === state.currentUserId) || null;

  if (state.rememberedCreds && state.rememberedCreds.email) {
    signInEmail.value = state.rememberedCreds.email;
    signInPassword.value = state.rememberedCreds.password || "";
    rememberCredentials.checked = true;
    updateSignInStatus();
  } else if (activeUser) {
    signInEmail.value = activeUser.email;
    signInPassword.value = activeUser.password || "";
    rememberCredentials.checked = true;
    updateSignInStatus();
  }

  if (activeUser) {
    savedAccountText.textContent = `Signed in as ${activeUser.name} (${activeUser.email}). You can continue straight to your dashboard without re-typing your details.`;
    savedAccountBox.classList.remove("hidden");
  } else {
    savedAccountBox.classList.add("hidden");
  }
}

continueDashboardBtn.addEventListener("click", () => {
  const state = loadState();
  const activeUser = state.users.find((u) => u.id === state.currentUserId) || null;
  if (!activeUser) {
    showError("No active player session found. Please sign in or create an account.");
    return;
  }
  window.location.href = "dashboard.html";
});

toggleSignInPassBtn.addEventListener("click", () => {
  if (signInPassword.type === "password") {
    signInPassword.type = "text";
    toggleSignInPassBtn.textContent = "Hide";
  } else {
    signInPassword.type = "password";
    toggleSignInPassBtn.textContent = "Show";
  }
});

toggleCreatePassBtn.addEventListener("click", () => {
  if (createPassword.type === "password") {
    createPassword.type = "text";
    toggleCreatePassBtn.textContent = "Hide";
  } else {
    createPassword.type = "password";
    toggleCreatePassBtn.textContent = "Show";
  }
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

  if (!email) {
    showError("Please enter your email address.");
    return;
  }
  if (!password) {
    showError("Please enter your password.");
    return;
  }

  const state = loadState();
  let matchedUser = state.users.find(
    (u) => String(u.email || "").trim().toLowerCase() === email && (!u.password || u.password === password)
  );

  // Sync with backend so user always exists in data.json / Admin
  const serverRes = await syncUserToServer({
    id: matchedUser ? matchedUser.id : undefined,
    name: matchedUser ? matchedUser.name : undefined,
    email
  });

  if (serverRes && serverRes.data) {
    const serverState = normalizeState(serverRes.data);
    // Keep password locally for remembered sign-in check
    const uIdx = serverState.users.findIndex((u) => u.id === serverRes.user.id);
    if (uIdx !== -1 && password) {
      serverState.users[uIdx].password = password;
    }
    serverState.currentUserId = serverRes.user.id;
    serverState.rememberedCreds = rememberCredentials.checked ? { email, password } : null;
    saveState(serverState);
  } else {
    if (!matchedUser) {
      showError("Invalid email or password. Check your details or create an account.");
      return;
    }
    state.currentUserId = matchedUser.id;
    state.rememberedCreds = rememberCredentials.checked ? { email, password } : null;
    saveState(state);
  }

  showSuccess("Signed in successfully. Opening your dashboard...");
  window.location.href = "dashboard.html";
});

createAccountForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const name = createName.value.trim();
  const email = createEmail.value.trim().toLowerCase();
  const password = createPassword.value;

  if (!name) {
    showError("Please enter your full name.");
    return;
  }
  if (!email || !email.includes("@")) {
    showError("Please enter a valid email address.");
    return;
  }
  if (password.length < 6) {
    showError("Password must be at least 6 characters long.");
    return;
  }

  const state = loadState();
  const existing = state.users.some(
    (u) => String(u.email || "").trim().toLowerCase() === email
  );
  if (existing) {
    showError("An account with this email already exists. Please switch to Sign In.");
    return;
  }

  const localUserId = "usr_" + Date.now();
  const serverRes = await syncUserToServer({
    id: localUserId,
    name,
    email
  });

  if (serverRes && serverRes.data && serverRes.user) {
    const serverState = normalizeState(serverRes.data);
    const uIdx = serverState.users.findIndex((u) => u.id === serverRes.user.id);
    if (uIdx !== -1) {
      serverState.users[uIdx].password = password;
    }
    serverState.currentUserId = serverRes.user.id;
    serverState.rememberedCreds = { email, password };
    serverState.lastNotice = "Account created with 0.00 Birr starting balance.";
    saveState(serverState);
  } else {
    const newUser = {
      id: localUserId,
      name,
      email,
      password,
      balance: 0,
      createdAt: new Date().toLocaleString()
    };
    state.users.push(newUser);
    state.currentUserId = newUser.id;
    state.rememberedCreds = { email, password };
    state.lastNotice = "Account created with 0.00 Birr starting balance.";
    saveState(state);
  }

  showSuccess("Account created successfully. Opening your dashboard...");
  window.location.href = "dashboard.html";
});

const params = new URLSearchParams(window.location.search);
const initialMode = params.get("mode") === "signup" ? "signup" : "signin";
setMode(initialMode);
(async function initAuthPage() {
  await fetchServerState();
  applySavedAccountState();
  updateSignInStatus();
  updateCreateStatus();
})();