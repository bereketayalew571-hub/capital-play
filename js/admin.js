const ADMIN_PASS = "Uniquebeka@1998";
const ADMIN_AUTH_KEY = "capital_plus_admin_authed_v1";

const adminLockScreen = document.getElementById("adminLockScreen");
const adminLoginForm = document.getElementById("adminLoginForm");
const adminPasswordInput = document.getElementById("adminPasswordInput");
const adminLoginError = document.getElementById("adminLoginError");

const adminNoticeBox = document.getElementById("adminNoticeBox");
const refreshAdminBtn = document.getElementById("refreshAdminBtn");
const playersList = document.getElementById("playersList");
const adminDepositsList = document.getElementById("adminDepositsList");
const adminWithdrawalsList = document.getElementById("adminWithdrawalsList");

let lastRenderedRaw = "";
let isAdminAuthenticated = sessionStorage.getItem(ADMIN_AUTH_KEY) === "1";
let isFetchingState = false;
let isMutating = false;

function updateAdminLockUI() {
  if (!adminLockScreen) return;
  if (isAdminAuthenticated) {
    adminLockScreen.style.display = "none";
  } else {
    adminLockScreen.style.display = "flex";
  }
}

if (adminLoginForm) {
  adminLoginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const entered = adminPasswordInput ? adminPasswordInput.value : "";
    if (entered === ADMIN_PASS) {
      isAdminAuthenticated = true;
      sessionStorage.setItem(ADMIN_AUTH_KEY, "1");
      if (adminLoginError) adminLoginError.textContent = "";
      if (adminPasswordInput) adminPasswordInput.value = "";
      updateAdminLockUI();
      await renderAll(true);
    } else if (adminLoginError) {
      adminLoginError.textContent = "Incorrect password.";
    }
  });
}

function ensureHeaderControls() {
  // 1. Registered Players header actions
  if (playersList && playersList.previousElementSibling) {
    const pHeader = playersList.previousElementSibling;
    let pActions = pHeader.querySelector(".panel-actions");
    if (!pActions) {
      pActions = document.createElement("div");
      pActions.className = "panel-actions";
      if (refreshAdminBtn && refreshAdminBtn.parentElement === pHeader) {
        pActions.appendChild(refreshAdminBtn);
      }
      const clearPlayersBtn = document.createElement("button");
      clearPlayersBtn.type = "button";
      clearPlayersBtn.id = "clearPlayersBtn";
      clearPlayersBtn.className = "clear-btn";
      clearPlayersBtn.textContent = "Clear Players";
      pActions.appendChild(clearPlayersBtn);
      pHeader.appendChild(pActions);
    }
  }

  // 2. Deposits header clear button (approved/rejected history)
  if (adminDepositsList && adminDepositsList.previousElementSibling) {
    const dHeader = adminDepositsList.previousElementSibling;
    if (!document.getElementById("clearDepHistoryBtn")) {
      const dActions = document.createElement("div");
      dActions.className = "panel-actions";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "clearDepHistoryBtn";
      btn.className = "clear-btn";
      btn.textContent = "Clear History";
      dActions.appendChild(btn);
      dHeader.appendChild(dActions);
    }
  }

  // 3. Withdrawals header clear button (approved/rejected history)
  if (adminWithdrawalsList && adminWithdrawalsList.previousElementSibling) {
    const wHeader = adminWithdrawalsList.previousElementSibling;
    if (!document.getElementById("clearWitHistoryBtn")) {
      const wActions = document.createElement("div");
      wActions.className = "panel-actions";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "clearWitHistoryBtn";
      btn.className = "clear-btn";
      btn.textContent = "Clear History";
      wActions.appendChild(btn);
      wHeader.appendChild(wActions);
    }
  }
}

function normalizeState(parsed) {
  const src = parsed && parsed.data && typeof parsed.data === "object" ? parsed.data : parsed || {};
  return {
    users: Array.isArray(src.users) ? src.users : [],
    currentUserId: src.currentUserId || null,
    rememberedCreds: src.rememberedCreds || null,
    deposits: Array.isArray(src.deposits) ? src.deposits : [],
    withdrawals: Array.isArray(src.withdrawals) ? src.withdrawals : [],
    lastNotice: src.lastNotice || ""
  };
}

async function fetchServerState() {
  const res = await fetch("/api/state", { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Failed to fetch state (${res.status})`);
  }
  const rawText = await res.text();
  let parsed = {};
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    parsed = {};
  }
  return {
    raw: rawText,
    state: normalizeState(parsed)
  };
}

async function postAdminAction(url, payload = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  let data = {};
  try {
    data = await res.json();
  } catch (err) {
    data = {};
  }
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function showNotice(msg) {
  if (!adminNoticeBox) return;
  adminNoticeBox.textContent = msg;
  adminNoticeBox.classList.remove("hidden");
}

function badgeClass(status) {
  if (status === "approved") return "status-pill status-approved";
  if (status === "rejected") return "status-pill status-rejected";
  return "status-pill status-pending";
}

function getRequesterCurrentBalance(state, wit) {
  const matchedUser = state.users.find((u) => u.id === wit.userId);
  if (matchedUser && Number.isFinite(Number(matchedUser.balance))) {
    return Math.max(0, Number(matchedUser.balance));
  }
  const snapBal = Number(wit.accountBalance ?? wit.userCurrentBalance);
  if (Number.isFinite(snapBal) && snapBal >= 0) {
    return snapBal;
  }
  return 0;
}

function renderStateToDOM(state) {
  // 1. Players
  if (playersList) {
    if (state.users.length === 0) {
      playersList.innerHTML = `<div class="empty-state">No registered players found yet.</div>`;
    } else {
      playersList.innerHTML = state.users
        .map(
          (u) => `
          <div class="item-card">
            <div class="item-top">
              <div>
                <div class="item-main">${u.name}</div>
                <div class="item-sub">${u.email}</div>
              </div>
              <div class="item-main">${(Number(u.balance) || 0).toFixed(2)} Birr</div>
            </div>
            <div class="item-date">Joined: ${u.createdAt || "—"}</div>
          </div>
        `
        )
        .join("");
    }
  }

  // 2. Deposits
  if (adminDepositsList) {
    if (state.deposits.length === 0) {
      adminDepositsList.innerHTML = `<div class="empty-state">No deposit requests yet.</div>`;
    } else {
      adminDepositsList.innerHTML = state.deposits
        .slice()
        .reverse()
        .map((dep) => {
          const st = dep.status || "pending";
          const isPending = st === "pending";
          const imgHtml = dep.receiptDataUrl
            ? `<img src="${dep.receiptDataUrl}" class="receipt-thumb" alt="Receipt for ${dep.userName}" />`
            : `<div class="item-sub">Receipt file: ${dep.receiptName || "Attached"}</div>`;

          const actionButtons = isPending
            ? `
              <div class="btn-row">
                <button type="button" class="btn-approve" data-action="approve-dep" data-id="${dep.id}">Approve &amp; Add Balance</button>
                <button type="button" class="btn-reject" data-action="reject-dep" data-id="${dep.id}">Reject</button>
              </div>
            `
            : "";

          return `
            <div class="item-card">
              <div class="item-top">
                <div>
                  <div class="item-main">${Number(dep.amount).toFixed(2)} Birr</div>
                  <div class="item-sub">Player: ${dep.userName} (${dep.userEmail})</div>
                </div>
                <span class="${badgeClass(st)}">${st}</span>
              </div>
              ${imgHtml}
              <div class="item-date">Submitted: ${dep.createdAt}</div>
              ${actionButtons}
            </div>
          `;
        })
        .join("");
    }
  }

  // 3. Withdrawals (with requester's current account balance included)
  if (adminWithdrawalsList) {
    if (state.withdrawals.length === 0) {
      adminWithdrawalsList.innerHTML = `<div class="empty-state">No withdrawal requests yet.</div>`;
    } else {
      adminWithdrawalsList.innerHTML = state.withdrawals
        .slice()
        .reverse()
        .map((wit) => {
          const st = wit.status || "pending";
          const isPending = st === "pending";
          const currentAccBal = getRequesterCurrentBalance(state, wit);
          const actionButtons = isPending
            ? `
              <div class="btn-row">
                <button type="button" class="btn-approve" data-action="approve-wit" data-id="${wit.id}">Approve &amp; Deduct</button>
                <button type="button" class="btn-reject" data-action="reject-wit" data-id="${wit.id}">Reject</button>
              </div>
            `
            : "";

          return `
            <div class="item-card">
              <div class="item-top">
                <div>
                  <div class="item-main">${Number(wit.amount).toFixed(2)} Birr</div>
                  <div class="item-sub">Player: ${wit.userName} · Telebirr: <strong>${wit.telebirrPhone}</strong></div>
                  <div class="item-sub">Current Account Balance: <strong>${currentAccBal.toFixed(2)} Birr</strong></div>
                </div>
                <span class="${badgeClass(st)}">${st}</span>
              </div>
              <div class="item-date">Requested: ${wit.createdAt}</div>
              ${actionButtons}
            </div>
          `;
        })
        .join("");
    }
  }
}

async function renderAll(force = false) {
  if (!isAdminAuthenticated) {
    updateAdminLockUI();
    return;
  }

  ensureHeaderControls();

  if (isFetchingState || isMutating) return;
  isFetchingState = true;

  try {
    const { raw, state } = await fetchServerState();
    if (!force && raw === lastRenderedRaw) {
      return;
    }
    lastRenderedRaw = raw;
    renderStateToDOM(state);
  } catch (err) {
    // Keep current UI if polling encounters a temporary error
  } finally {
    isFetchingState = false;
  }
}

document.addEventListener("click", async (e) => {
  if (!isAdminAuthenticated || isMutating) return;

  // Clear Approved/Rejected Deposit History
  if (e.target && e.target.id === "clearDepHistoryBtn") {
    isMutating = true;
    try {
      const { state } = await fetchServerState();
      const beforeCount = state.deposits.length;
      const remaining = state.deposits.filter((d) => (d.status || "pending") === "pending");
      const removedCount = beforeCount - remaining.length;

      await postAdminAction("/api/admin/clear-deposit-history", {
        deposits: remaining
      });

      showNotice(
        removedCount > 0
          ? `Cleared ${removedCount} approved/rejected deposit history item(s).`
          : "No approved or rejected deposit history items to clear."
      );
      lastRenderedRaw = "";
      await renderAll(true);
    } catch (err) {
      showNotice(err.message || "Could not clear deposit history.");
    } finally {
      isMutating = false;
    }
    return;
  }

  // Clear Approved/Rejected Withdrawal History
  if (e.target && e.target.id === "clearWitHistoryBtn") {
    isMutating = true;
    try {
      const { state } = await fetchServerState();
      const beforeCount = state.withdrawals.length;
      const remaining = state.withdrawals.filter((w) => (w.status || "pending") === "pending");
      const removedCount = beforeCount - remaining.length;

      await postAdminAction("/api/admin/clear-withdrawal-history", {
        withdrawals: remaining
      });

      showNotice(
        removedCount > 0
          ? `Cleared ${removedCount} approved/rejected withdrawal history item(s).`
          : "No approved or rejected withdrawal history items to clear."
      );
      lastRenderedRaw = "";
      await renderAll(true);
    } catch (err) {
      showNotice(err.message || "Could not clear withdrawal history.");
    } finally {
      isMutating = false;
    }
    return;
  }

  // Clear Registered Players
  if (e.target && e.target.id === "clearPlayersBtn") {
    const ok = window.confirm("Clear all registered players list?");
    if (!ok) return;

    isMutating = true;
    try {
      await postAdminAction("/api/admin/clear-players");
      showNotice("Registered players list cleared.");
      lastRenderedRaw = "";
      await renderAll(true);
    } catch (err) {
      showNotice(err.message || "Could not clear players list.");
    } finally {
      isMutating = false;
    }
    return;
  }

  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const action = btn.getAttribute("data-action");
  const id = btn.getAttribute("data-id");
  if (!id) return;

  isMutating = true;
  try {
    if (action === "approve-dep" || action === "reject-dep") {
      const decision = action === "approve-dep" ? "approve" : "reject";
      const result = await postAdminAction("/api/admin/deposit-decision", { id, decision });
      const dep = result.deposit || {};
      if (decision === "approve") {
        showNotice(`Approved deposit of ${Number(dep.amount || 0).toFixed(2)} Birr for ${dep.userName || "player"}.`);
      } else {
        showNotice(`Rejected deposit request of ${Number(dep.amount || 0).toFixed(2)} Birr.`);
      }
      lastRenderedRaw = "";
      await renderAll(true);
      return;
    }

    if (action === "approve-wit" || action === "reject-wit") {
      const decision = action === "approve-wit" ? "approve" : "reject";
      const result = await postAdminAction("/api/admin/withdrawal-decision", { id, decision });
      const wit = result.withdrawal || {};
      if (decision === "approve") {
        showNotice(`Approved withdrawal of ${Number(wit.amount || 0).toFixed(2)} Birr for ${wit.userName || "player"}.`);
      } else {
        showNotice(`Rejected withdrawal request of ${Number(wit.amount || 0).toFixed(2)} Birr.`);
      }
      lastRenderedRaw = "";
      await renderAll(true);
    }
  } catch (err) {
    showNotice(err.message || "Action failed.");
  } finally {
    isMutating = false;
  }
});

if (refreshAdminBtn) {
  refreshAdminBtn.addEventListener("click", async () => {
    if (!isAdminAuthenticated) return;
    await renderAll(true);
  });
}

document.addEventListener("visibilitychange", () => {
  if (!isAdminAuthenticated) return;
  if (!document.hidden) {
    renderAll();
  }
});

window.addEventListener("focus", () => {
  if (!isAdminAuthenticated) return;
  renderAll();
});

setInterval(() => {
  if (!isAdminAuthenticated) return;
  renderAll();
}, 1500);

updateAdminLockUI();
renderAll(true);