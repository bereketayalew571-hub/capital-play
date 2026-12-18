const STORAGE_KEY = "capital_play_state_v1";

const playerNameEl = document.getElementById("playerName");
const playerEmailEl = document.getElementById("playerEmail");
const availableAmountEl = document.getElementById("availableAmount");
const dashAlertBox = document.getElementById("dashAlertBox");
const statusSummaryEl = document.getElementById("statusSummary");

const depositBtn = document.getElementById("depositBtn");
const withdrawBtn = document.getElementById("withdrawBtn");
const gameBtn = document.getElementById("gameBtn");
const signOutBtn = document.getElementById("signOutBtn");

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { users: [], currentUserId: null, deposits: [], withdrawals: [], lastNotice: "" };
    }
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      currentUserId: parsed.currentUserId || null,
      deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
      lastNotice: parsed.lastNotice || ""
    };
  } catch (err) {
    return { users: [], currentUserId: null, deposits: [], withdrawals: [], lastNotice: "" };
  }
}

function formatBirr(value) {
  const num = Number(value) || 0;
  return `${num.toFixed(2)} Birr`;
}

function showAlert(msg) {
  dashAlertBox.textContent = msg;
  dashAlertBox.classList.remove("hidden");
}

function hideAlert() {
  dashAlertBox.textContent = "";
  dashAlertBox.classList.add("hidden");
}

function getActiveUser(stateObj) {
  return stateObj.users.find((u) => u.id === stateObj.currentUserId) || null;
}

function renderDashboard() {
  const state = loadState();
  const user = getActiveUser(state);

  if (!user) {
    window.location.href = "page3.html?mode=signin";
    return;
  }

  playerNameEl.textContent = user.name;
  playerEmailEl.textContent = user.email;

  const balance = Number(user.balance) || 0;
  availableAmountEl.textContent = formatBirr(balance);

  if (balance <= 0) {
    withdrawBtn.classList.add("btn-locked");
    gameBtn.classList.add("btn-locked");
  } else {
    withdrawBtn.classList.remove("btn-locked");
    gameBtn.classList.remove("btn-locked");
  }

  const userDeposits = state.deposits.filter((d) => d.userId === user.id);
  const userWithdrawals = state.withdrawals.filter((w) => w.userId === user.id);
  const pendingDepCount = userDeposits.filter((d) => d.status === "pending").length;
  const pendingWitCount = userWithdrawals.filter((w) => w.status === "pending").length;

  let summary = "";
  if (pendingDepCount > 0 || pendingWitCount > 0) {
    summary = `Pending admin verification: ${pendingDepCount} deposit request(s) and ${pendingWitCount} withdrawal request(s). `;
  }

  if (balance <= 0) {
    summary += "Your balance is 0.00 Birr. Only Deposit is unlocked until your balance is above 0.";
  } else {
    summary += `Available balance is ${formatBirr(balance)}. Deposit, Withdraw, and Game are ready.`;
  }

  if (state.lastNotice) {
    summary += ` Latest update: ${state.lastNotice}`;
  }

  statusSummaryEl.textContent = summary;
}

depositBtn.addEventListener("click", () => {
  hideAlert();
  window.location.href = "deposit.html";
});

withdrawBtn.addEventListener("click", () => {
  hideAlert();
  const state = loadState();
  const user = getActiveUser(state);
  if (!user) return;

  if ((Number(user.balance) || 0) <= 0) {
    showAlert("Your balance is 0.00 Birr. Deposit funds first before requesting a withdrawal.");
    return;
  }

  window.location.href = "withdraw.html";
});

gameBtn.addEventListener("click", () => {
  hideAlert();
  const state = loadState();
  const user = getActiveUser(state);
  if (!user) return;

  if ((Number(user.balance) || 0) <= 0) {
    showAlert("Your balance is 0.00 Birr. You can only access Deposit until your balance is above 0.");
    return;
  }

  window.location.href = "game.html";
});

signOutBtn.addEventListener("click", () => {
  window.location.href = "page3.html";
});

async function syncDashboardWithServer() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      if (json && json.ok && json.data) {
        const current = loadState();
        const merged = {
          ...json.data,
          currentUserId: current.currentUserId || json.data.currentUserId || null,
          rememberedCreds: current.rememberedCreds || json.data.rememberedCreds || null
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
    }
  } catch (err) {
    // ignore offline error
  }
  renderDashboard();
}

window.addEventListener("focus", syncDashboardWithServer);
window.addEventListener("pageshow", syncDashboardWithServer);
syncDashboardWithServer();