const STORAGE_KEY = "capital_play_state_v1";

const withdrawAvailableAmountEl = document.getElementById("withdrawAvailableAmount");
const withdrawForm = document.getElementById("withdrawForm");
const telebirrPhoneInput = document.getElementById("telebirrPhone");
const withdrawAmountInput = document.getElementById("withdrawAmount");

const withdrawErrorBox = document.getElementById("withdrawErrorBox");
const withdrawSuccessBox = document.getElementById("withdrawSuccessBox");
const withdrawHistoryList = document.getElementById("withdrawHistoryList");
const wChips = document.querySelectorAll(".w-chip");

let lastRenderedSignature = "";
let cachedState = null;
let isFetchingState = false;

function getRawState() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch (err) {
    return "";
  }
}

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

function loadLocalState() {
  try {
    const raw = getRawState();
    if (!raw) return normalizeState(null);
    return normalizeState(JSON.parse(raw));
  } catch (err) {
    return normalizeState(null);
  }
}

function saveLocalState(stateObj) {
  const clean = normalizeState(stateObj);
  cachedState = clean;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch (err) {
    // ignore storage quota errors
  }
  return clean;
}

function syncBalanceMirrors(balance) {
  const cleanBal = Math.max(0, Number(balance) || 0);
  try {
    localStorage.setItem("capital_plus_dashboard_bal", String(cleanBal));
    localStorage.setItem("sky_surge_bal", String(cleanBal));
  } catch (err) {
    // ignore storage errors
  }
}

async function fetchServerState() {
  if (isFetchingState) return cachedState;
  isFetchingState = true;
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.ok || !json.data) return null;

    const local = loadLocalState();
    const activeId = json.data.currentUserId || local.currentUserId || null;

    const merged = normalizeState({
      ...json.data,
      users: Array.isArray(json.data.users) ? json.data.users.slice() : [],
      currentUserId: activeId,
      rememberedCreds: json.data.rememberedCreds || local.rememberedCreds || null
    });

    const saved = saveLocalState(merged);
    const activeUser = getActiveUser(saved);
    if (activeUser && Number.isFinite(Number(activeUser.balance))) {
      syncBalanceMirrors(Number(activeUser.balance));
    }
    return saved;
  } catch (err) {
    return null;
  } finally {
    isFetchingState = false;
  }
}

async function getCurrentState() {
  const serverState = await fetchServerState();
  if (serverState) return serverState;
  const local = loadLocalState();
  cachedState = local;
  return local;
}

function getActiveUser(stateObj) {
  const clean = normalizeState(stateObj);
  if (clean.currentUserId) {
    const byId = clean.users.find((u) => u.id === clean.currentUserId);
    if (byId) return byId;
  }
  if (clean.rememberedCreds && clean.rememberedCreds.email) {
    const targetEmail = String(clean.rememberedCreds.email).trim().toLowerCase();
    const byEmail = clean.users.find(
      (u) => String(u.email || "").trim().toLowerCase() === targetEmail
    );
    if (byEmail) return byEmail;
  }
  return clean.users.length > 0 ? clean.users[clean.users.length - 1] : null;
}

function getLiveUserBalance(user) {
  const serverBal = Number(user && user.balance);
  if (Number.isFinite(serverBal) && serverBal >= 0) {
    return serverBal;
  }
  return 0;
}

function clearMessages() {
  withdrawErrorBox.textContent = "";
  withdrawErrorBox.classList.add("hidden");
  withdrawSuccessBox.textContent = "";
  withdrawSuccessBox.classList.add("hidden");
}

function showError(msg) {
  withdrawSuccessBox.classList.add("hidden");
  withdrawErrorBox.textContent = msg;
  withdrawErrorBox.classList.remove("hidden");
}

function showSuccess(msg) {
  withdrawErrorBox.classList.add("hidden");
  withdrawSuccessBox.textContent = msg;
  withdrawSuccessBox.classList.remove("hidden");
}

async function renderBalanceAndHistory(force = false) {
  const state = await getCurrentState();
  const user = getActiveUser(state);
  if (!user) {
    window.location.href = "page3.html?mode=signin";
    return;
  }

  const balance = getLiveUserBalance(user);

  const myWithdrawals = state.withdrawals
    .filter((w) => w.userId === user.id || (user.email && w.userEmail === user.email))
    .slice()
    .reverse();

  const signature = JSON.stringify({
    bal: balance,
    items: myWithdrawals.map((w) => [w.id, w.amount, w.status, w.telebirrPhone, w.createdAt])
  });

  if (!force && signature === lastRenderedSignature) {
    return;
  }
  lastRenderedSignature = signature;

  withdrawAvailableAmountEl.textContent = `${balance.toFixed(2)} Birr`;

  if (myWithdrawals.length === 0) {
    withdrawHistoryList.innerHTML = `<div class="empty-history">No withdrawal requests submitted yet.</div>`;
    return;
  }

  withdrawHistoryList.innerHTML = myWithdrawals
    .map((w) => {
      const st = w.status || "pending";
      const pillClass =
        st === "approved"
          ? "status-pill status-approved"
          : st === "rejected"
          ? "status-pill status-rejected"
          : "status-pill status-pending";
      const accBalText =
        typeof w.accountBalance === "number"
          ? ` · Account: ${Number(w.accountBalance).toFixed(2)} Birr`
          : "";
      return `
        <div class="history-item">
          <div>
            <div class="history-amt">${Number(w.amount).toFixed(2)} Birr</div>
            <div class="history-sub">To: ${w.telebirrPhone}${accBalText} · ${w.createdAt}</div>
          </div>
          <span class="${pillClass}">${st}</span>
        </div>
      `;
    })
    .join("");
}

wChips.forEach((chip) => {
  chip.addEventListener("click", async () => {
    const state = cachedState || (await getCurrentState());
    const user = getActiveUser(state);
    if (!user) return;

    const balance = getLiveUserBalance(user);
    const pct = Number(chip.getAttribute("data-percent")) || 0;
    const calculated = Math.floor(balance * pct * 100) / 100;
    withdrawAmountInput.value = calculated > 0 ? calculated : "";

    wChips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
  });
});

withdrawForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const state = await getCurrentState();
  const user = getActiveUser(state);
  if (!user) {
    window.location.href = "page3.html?mode=signin";
    return;
  }

  const balance = getLiveUserBalance(user);
  const phone = telebirrPhoneInput.value.trim();
  const amount = Number(withdrawAmountInput.value);

  if (balance <= 0) {
    showError("Your available balance is 0.00 Birr. Deposit funds first.");
    return;
  }
  if (!phone || phone.length < 9) {
    showError("Please enter a valid Telebirr phone number.");
    return;
  }
  if (!amount || isNaN(amount) || amount <= 0) {
    showError("Please enter a valid withdrawal amount greater than 0 Birr.");
    return;
  }
  if (amount > balance) {
    showError(`Withdrawal amount cannot exceed your available balance (${balance.toFixed(2)} Birr).`);
    return;
  }

  const payload = {
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    telebirrPhone: phone,
    amount,
    accountBalance: balance,
    userCurrentBalance: balance
  };

  try {
    const res = await fetch("/api/withdrawals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (!res.ok || !json || !json.ok) {
      showError((json && json.error) || "Failed to submit withdrawal request to server.");
      return;
    }

    if (json.data) {
      saveLocalState(json.data);
    } else {
      const nextState = loadLocalState();
      nextState.withdrawals.push({
        ...payload,
        id: (json.withdrawal && json.withdrawal.id) || "wit_" + Date.now(),
        status: "pending",
        createdAt: new Date().toLocaleString()
      });
      saveLocalState(nextState);
    }

    withdrawAmountInput.value = "";
    wChips.forEach((c) => c.classList.remove("active"));

    showSuccess(
      `Withdrawal request for ${amount.toFixed(2)} Birr submitted to ${phone} (Pending). Current balance remains ${balance.toFixed(2)} Birr until admin approves.`
    );
    await renderBalanceAndHistory(true);
  } catch (err) {
    showError("Cannot reach server. Please ensure the server is running.");
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderBalanceAndHistory(true);
  }
});

window.addEventListener("focus", () => renderBalanceAndHistory(true));

setInterval(() => renderBalanceAndHistory(), 15000);

renderBalanceAndHistory(true);