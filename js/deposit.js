const STORAGE_KEY = "capital_play_state_v1";
const AGENT_PHONE = "0996865665";

const copyPhoneBtn = document.getElementById("copyPhoneBtn");
const depositForm = document.getElementById("depositForm");
const depositAmountInput = document.getElementById("depositAmount");
const receiptFileInput = document.getElementById("receiptFile");
const receiptNameText = document.getElementById("receiptNameText");
const receiptPreviewBox = document.getElementById("receiptPreviewBox");
const receiptPreviewImg = document.getElementById("receiptPreviewImg");

const depositErrorBox = document.getElementById("depositErrorBox");
const depositSuccessBox = document.getElementById("depositSuccessBox");
const depositHistoryList = document.getElementById("depositHistoryList");
const amtChips = document.querySelectorAll(".amt-chip");

let selectedReceiptDataUrl = "";
let selectedReceiptName = "";
let lastRenderedSignature = "";
let serverAvailable = false;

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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch (err) {
    // ignore storage quota errors
  }
  return clean;
}

async function fetchServerState() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json || !json.ok || !json.data) return null;
    serverAvailable = true;
    const local = loadLocalState();
    const merged = normalizeState({
      ...json.data,
      currentUserId: json.data.currentUserId || local.currentUserId || null,
      rememberedCreds: json.data.rememberedCreds || local.rememberedCreds || null
    });
    saveLocalState(merged);
    return merged;
  } catch (err) {
    serverAvailable = false;
    return null;
  }
}

async function getCurrentState() {
  const serverState = await fetchServerState();
  return serverState || loadLocalState();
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

function clearMessages() {
  depositErrorBox.textContent = "";
  depositErrorBox.classList.add("hidden");
  depositSuccessBox.textContent = "";
  depositSuccessBox.classList.add("hidden");
}

function showError(msg) {
  depositSuccessBox.classList.add("hidden");
  depositErrorBox.textContent = msg;
  depositErrorBox.classList.remove("hidden");
}

function showSuccess(msg) {
  depositErrorBox.classList.add("hidden");
  depositSuccessBox.textContent = msg;
  depositSuccessBox.classList.remove("hidden");
}

function highlightChip(amountVal) {
  amtChips.forEach((chip) => {
    const chipAmt = Number(chip.getAttribute("data-amount"));
    if (chipAmt === Number(amountVal)) {
      chip.classList.add("active");
    } else {
      chip.classList.remove("active");
    }
  });
}

async function renderDepositHistory(force = false) {
  const state = await getCurrentState();
  const user = getActiveUser(state);
  if (!user) return;

  const myDeposits = state.deposits
    .filter((d) => d.userId === user.id || (user.email && d.userEmail === user.email))
    .slice()
    .reverse();

  const signature = JSON.stringify(
    myDeposits.map((d) => [d.id, d.amount, d.status, d.createdAt])
  );
  if (!force && signature === lastRenderedSignature) {
    return;
  }
  lastRenderedSignature = signature;

  if (myDeposits.length === 0) {
    depositHistoryList.innerHTML = `<div class="empty-history">No deposit requests submitted yet.</div>`;
    return;
  }

  depositHistoryList.innerHTML = myDeposits
    .map((dep) => {
      const st = dep.status || "pending";
      const pillClass =
        st === "approved"
          ? "status-pill status-approved"
          : st === "rejected"
          ? "status-pill status-rejected"
          : "status-pill status-pending";
      return `
        <div class="history-item">
          <div>
            <div class="history-amt">${Number(dep.amount).toFixed(2)} Birr</div>
            <div class="history-date">${dep.createdAt}</div>
          </div>
          <span class="${pillClass}">${st}</span>
        </div>
      `;
    })
    .join("");
}

copyPhoneBtn.addEventListener("click", () => {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(AGENT_PHONE).catch(() => {});
  }
  copyPhoneBtn.textContent = "Copied!";
  setTimeout(() => {
    copyPhoneBtn.textContent = "Copy Number";
  }, 1500);
});

amtChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const val = chip.getAttribute("data-amount");
    depositAmountInput.value = val;
    highlightChip(val);
  });
});

depositAmountInput.addEventListener("input", () => {
  highlightChip(depositAmountInput.value);
});

receiptFileInput.addEventListener("change", () => {
  clearMessages();
  const file = receiptFileInput.files && receiptFileInput.files[0];
  if (!file) {
    selectedReceiptDataUrl = "";
    selectedReceiptName = "";
    receiptNameText.textContent = "No receipt image selected yet";
    receiptPreviewBox.classList.add("hidden");
    return;
  }

  if (!file.type.startsWith("image/")) {
    showError("Please select a valid receipt image file (JPG, PNG, etc.).");
    receiptFileInput.value = "";
    return;
  }

  selectedReceiptName = file.name;
  receiptNameText.textContent = `Selected: ${file.name}`;

  const reader = new FileReader();
  reader.onload = (ev) => {
    selectedReceiptDataUrl = ev.target.result || "";
    if (selectedReceiptDataUrl) {
      receiptPreviewImg.src = selectedReceiptDataUrl;
      receiptPreviewBox.classList.remove("hidden");
    }
  };
  reader.readAsDataURL(file);
});

depositForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const state = await getCurrentState();
  const user = getActiveUser(state);
  if (!user) {
    window.location.href = "page3.html?mode=signin";
    return;
  }

  const amount = Number(depositAmountInput.value);
  if (!amount || isNaN(amount) || amount <= 0) {
    showError("Please enter a valid deposit amount greater than 0 Birr.");
    return;
  }

  if (!selectedReceiptDataUrl) {
    showError("Please upload your Telebirr receipt photo before submitting.");
    return;
  }

  const payload = {
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    agentName: "Daniel",
    agentPhone: AGENT_PHONE,
    amount,
    receiptName: selectedReceiptName,
    receiptDataUrl: selectedReceiptDataUrl
  };

  try {
    const res = await fetch("/api/deposits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const json = await res.json();

    if (!res.ok || !json || !json.ok) {
      showError((json && json.error) || "Failed to submit deposit request to server.");
      return;
    }

    if (json.data) {
      saveLocalState(json.data);
    } else {
      const nextState = loadLocalState();
      nextState.deposits.push({
        ...payload,
        id: (json.deposit && json.deposit.id) || "dep_" + Date.now(),
        status: "pending",
        createdAt: new Date().toLocaleString()
      });
      saveLocalState(nextState);
    }

    depositAmountInput.value = "";
    receiptFileInput.value = "";
    selectedReceiptDataUrl = "";
    selectedReceiptName = "";
    receiptNameText.textContent = "No receipt image selected yet";
    receiptPreviewBox.classList.add("hidden");
    highlightChip("");

    showSuccess(
      `Deposit request for ${amount.toFixed(2)} Birr submitted! Status: Pending admin verification via Daniel (${AGENT_PHONE}).`
    );
    await renderDepositHistory(true);
  } catch (err) {
    showError("Cannot reach server. Please ensure the server is running.");
  }
});

window.addEventListener("storage", (e) => {
  if (!e.key || e.key === STORAGE_KEY) {
    renderDepositHistory(true);
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderDepositHistory(true);
  }
});

window.addEventListener("focus", () => renderDepositHistory(true));

setInterval(() => renderDepositHistory(), 2000);

(async function initDepositPage() {
  const initState = await getCurrentState();
  if (!getActiveUser(initState)) {
    window.location.href = "page3.html?mode=signin";
    return;
  }
  await renderDepositHistory(true);
})();