const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, "data.json");

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

function createDefaultState() {
  return {
    users: [],
    currentUserId: null,
    rememberedCreds: null,
    deposits: [],
    withdrawals: [],
    lastNotice: ""
  };
}

function readData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const initial = createDefaultState();
      fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    if (!raw || !raw.trim()) {
      return createDefaultState();
    }
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      currentUserId: parsed.currentUserId || null,
      rememberedCreds: parsed.rememberedCreds || null,
      deposits: Array.isArray(parsed.deposits) ? parsed.deposits : [],
      withdrawals: Array.isArray(parsed.withdrawals) ? parsed.withdrawals : [],
      lastNotice: typeof parsed.lastNotice === "string" ? parsed.lastNotice : ""
    };
  } catch (err) {
    console.error("Error reading data.json:", err.message);
    return createDefaultState();
  }
}

function writeData(stateObj) {
  const clean = {
    users: Array.isArray(stateObj.users) ? stateObj.users : [],
    currentUserId: stateObj.currentUserId || null,
    rememberedCreds: stateObj.rememberedCreds || null,
    deposits: Array.isArray(stateObj.deposits) ? stateObj.deposits : [],
    withdrawals: Array.isArray(stateObj.withdrawals) ? stateObj.withdrawals : [],
    lastNotice: typeof stateObj.lastNotice === "string" ? stateObj.lastNotice : ""
  };
  fs.writeFileSync(DATA_FILE, JSON.stringify(clean, null, 2), "utf8");
  return clean;
}

function findUserIndex(users, userId, email) {
  if (userId) {
    const byId = users.findIndex((u) => u.id === userId);
    if (byId !== -1) return byId;
  }
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (cleanEmail) {
    const byEmail = users.findIndex(
      (u) => String(u.email || "").trim().toLowerCase() === cleanEmail
    );
    if (byEmail !== -1) return byEmail;
  }
  return -1;
}

function preserveApprovedBalances(existingUsers, incomingUsers) {
  if (!Array.isArray(incomingUsers)) return existingUsers;
  return incomingUsers.map((inc) => {
    const idx = findUserIndex(existingUsers, inc && inc.id, inc && inc.email);
    if (idx === -1) return inc;
    const existingBal = Number(existingUsers[idx].balance) || 0;
    const incomingBal = Number(inc && inc.balance);
    return {
      ...existingUsers[idx],
      ...inc,
      id: existingUsers[idx].id,
      balance: Number.isFinite(incomingBal) ? Math.max(existingBal, incomingBal) : existingBal
    };
  });
}

function applyDepositDecision(data, id, decision) {
  if (decision !== "approve" && decision !== "reject") {
    return { status: 400, body: { ok: false, error: "Decision must be approve or reject." } };
  }

  const dep = data.deposits.find((d) => d.id === id);
  if (!dep) {
    return { status: 404, body: { ok: false, error: "Deposit request not found." } };
  }
  if (dep.status !== "pending") {
    return { status: 400, body: { ok: false, error: "Deposit request already processed." } };
  }

  if (decision === "approve") {
    const uIdx = findUserIndex(data.users, dep.userId, dep.userEmail);
    if (uIdx === -1) {
      return { status: 404, body: { ok: false, error: "User for deposit not found." } };
    }
    const prev = Number(data.users[uIdx].balance) || 0;
    const amt = Number(dep.amount) || 0;
    data.users[uIdx].balance = Number((prev + amt).toFixed(2));
    dep.userId = data.users[uIdx].id;
    dep.status = "approved";
    data.lastNotice = `Deposit of ${amt.toFixed(2)} Birr approved and added to balance.`;
    console.log("APPROVE DEBUG:", {
      depId: dep.id,
      userId: dep.userId,
      uIdx,
      prev,
      amt,
      newBal: data.users[uIdx].balance,
      file: DATA_FILE
    });
  } else {
    dep.status = "rejected";
    data.lastNotice = `Deposit request of ${Number(dep.amount).toFixed(2)} Birr was rejected.`;
  }

  const saved = writeData(data);
  return { status: 200, body: { ok: true, deposit: dep, data: saved } };
}

function applyWithdrawalDecision(data, id, decision) {
  if (decision !== "approve" && decision !== "reject") {
    return { status: 400, body: { ok: false, error: "Decision must be approve or reject." } };
  }

  const wit = data.withdrawals.find((w) => w.id === id);
  if (!wit) {
    return { status: 404, body: { ok: false, error: "Withdrawal request not found." } };
  }
  if (wit.status !== "pending") {
    return { status: 400, body: { ok: false, error: "Withdrawal request already processed." } };
  }

  if (decision === "approve") {
    const uIdx = findUserIndex(data.users, wit.userId, wit.userEmail);
    const currentBal = uIdx !== -1 ? Number(data.users[uIdx].balance) || 0 : 0;
    const witAmt = Number(wit.amount) || 0;

    if (uIdx === -1 || currentBal < witAmt) {
      return {
        status: 400,
        body: {
          ok: false,
          error: `Insufficient balance (${currentBal.toFixed(2)} Birr available).`
        }
      };
    }

    data.users[uIdx].balance = Number((currentBal - witAmt).toFixed(2));
    wit.userId = data.users[uIdx].id;
    wit.status = "approved";
    data.lastNotice = `Withdrawal of ${witAmt.toFixed(2)} Birr to ${wit.telebirrPhone} approved and deducted.`;
  } else {
    wit.status = "rejected";
    data.lastNotice = `Withdrawal request of ${Number(wit.amount).toFixed(2)} Birr was rejected.`;
  }

  const saved = writeData(data);
  return { status: 200, body: { ok: true, withdrawal: wit, data: saved } };
}

// Health check
app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// Get full state
app.get("/api/state", (req, res) => {
  const data = readData();
  res.json({ ok: true, data });
});

// Protect approved balances from stale PUT /api/state overwrites
app.put("/api/state", (req, res) => {
  const incoming = req.body && req.body.data ? req.body.data : req.body;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ ok: false, error: "Invalid state payload." });
  }
  const current = readData();
  const merged = {
    ...current,
    ...incoming,
    users: Array.isArray(incoming.users)
      ? preserveApprovedBalances(current.users, incoming.users)
      : current.users,
    deposits: current.deposits.length > incoming.deposits?.length ? current.deposits : (incoming.deposits || current.deposits),
    withdrawals: current.withdrawals.length > incoming.withdrawals?.length ? current.withdrawals : (incoming.withdrawals || current.withdrawals)
  };
  const saved = writeData(merged);
  res.json({ ok: true, data: saved });
});

// Register or login user
app.post("/api/users/auth", (req, res) => {
  const { name, email, id } = req.body || {};
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanName = String(name || "").trim() || (cleanEmail ? cleanEmail.split("@")[0] : "Player");

  if (!cleanEmail && !id) {
    return res.status(400).json({ ok: false, error: "Email or user id is required." });
  }

  const data = readData();
  const uIdx = findUserIndex(data.users, id, cleanEmail);
  let user = uIdx !== -1 ? data.users[uIdx] : null;

  if (!user) {
    user = {
      id: id || "usr_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      name: cleanName,
      email: cleanEmail || `${cleanName.toLowerCase().replace(/\s+/g, ".")}@local.app`,
      balance: 0,
      createdAt: new Date().toLocaleString()
    };
    data.users.push(user);
  } else if (cleanName && req.body && req.body.name) {
    user.name = cleanName;
  }

  data.currentUserId = user.id;
  const saved = writeData(data);
  res.json({ ok: true, user, data: saved });
});

// Sync balance without letting stale client values overwrite higher server balance
app.post("/api/balance/sync", (req, res) => {
  const { userId, email, balance, force } = req.body || {};
  const numBal = Number(balance);
  if (!Number.isFinite(numBal) || numBal < 0) {
    return res.status(400).json({ ok: false, error: "Valid non-negative balance required." });
  }

  const data = readData();
  const cleanEmail = String(email || "").trim().toLowerCase();

  let uIdx = findUserIndex(data.users, userId, cleanEmail);
  if (uIdx === -1 && data.currentUserId) {
    uIdx = data.users.findIndex((u) => u.id === data.currentUserId);
  }
  if (uIdx === -1 && data.users.length > 0) {
    uIdx = data.users.length - 1;
  }

  if (uIdx === -1) {
    const newUser = {
      id: userId || "usr_" + Date.now(),
      name: cleanEmail ? cleanEmail.split("@")[0] : "Player",
      email: cleanEmail || "player@local.app",
      balance: Number(numBal.toFixed(2)),
      createdAt: new Date().toLocaleString()
    };
    data.users.push(newUser);
    data.currentUserId = newUser.id;
    uIdx = data.users.length - 1;
  } else {
    const currentBal = Number(data.users[uIdx].balance) || 0;
    const nextBal = force === true ? numBal : Math.max(currentBal, numBal);
    data.users[uIdx].balance = Number(nextBal.toFixed(2));
    if (!data.currentUserId) {
      data.currentUserId = data.users[uIdx].id;
    }
  }

  const saved = writeData(data);
  res.json({ ok: true, user: data.users[uIdx], data: saved });
});

// Submit deposit request
app.post("/api/deposits", (req, res) => {
  const { userId, userName, userEmail, amount, receiptDataUrl, receiptName } = req.body || {};
  const numAmount = Number(amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ ok: false, error: "Deposit amount must be greater than 0." });
  }

  const data = readData();
  const uIdx = findUserIndex(data.users, userId, userEmail);
  const matchedUser = uIdx !== -1 ? data.users[uIdx] : null;

  const depositItem = {
    id: "dep_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    userId: matchedUser ? matchedUser.id : userId || "guest",
    userName: (matchedUser && matchedUser.name) || userName || "Player",
    userEmail: (matchedUser && matchedUser.email) || userEmail || "—",
    amount: Number(numAmount.toFixed(2)),
    receiptDataUrl: receiptDataUrl || "",
    receiptName: receiptName || "",
    status: "pending",
    createdAt: new Date().toLocaleString()
  };

  data.deposits.push(depositItem);
  const saved = writeData(data);
  res.status(201).json({ ok: true, deposit: depositItem, data: saved });
});

// Submit withdrawal request
app.post("/api/withdrawals", (req, res) => {
  const { userId, userName, userEmail, amount, telebirrPhone } = req.body || {};
  const numAmount = Number(amount);
  const phone = String(telebirrPhone || "").trim();

  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return res.status(400).json({ ok: false, error: "Withdrawal amount must be greater than 0." });
  }
  if (!phone) {
    return res.status(400).json({ ok: false, error: "Telebirr phone number is required." });
  }

  const data = readData();
  const uIdx = findUserIndex(data.users, userId, userEmail);
  const matchedUser = uIdx !== -1 ? data.users[uIdx] : null;

  const currentBalance = matchedUser ? Math.max(0, Number(matchedUser.balance) || 0) : 0;

  const withdrawalItem = {
    id: "wit_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    userId: matchedUser ? matchedUser.id : userId || "guest",
    userName: (matchedUser && matchedUser.name) || userName || "Player",
    userEmail: (matchedUser && matchedUser.email) || userEmail || "—",
    amount: Number(numAmount.toFixed(2)),
    telebirrPhone: phone,
    accountBalance: currentBalance,
    status: "pending",
    createdAt: new Date().toLocaleString()
  };

  data.withdrawals.push(withdrawalItem);
  const saved = writeData(data);
  res.status(201).json({ ok: true, withdrawal: withdrawalItem, data: saved });
});

// Admin approve or reject deposit (body: { id, decision })
app.post("/api/admin/deposit-decision", (req, res) => {
  const { id, decision } = req.body || {};
  const data = readData();
  const result = applyDepositDecision(data, id, decision);
  return res.status(result.status).json(result.body);
});

// Admin approve or reject deposit (param: :id)
app.post("/api/admin/deposits/:id/decision", (req, res) => {
  const { id } = req.params;
  const { decision } = req.body || {};
  const data = readData();
  const result = applyDepositDecision(data, id, decision);
  return res.status(result.status).json(result.body);
});

// Admin approve or reject withdrawal (body: { id, decision })
app.post("/api/admin/withdrawal-decision", (req, res) => {
  const { id, decision } = req.body || {};
  const data = readData();
  const result = applyWithdrawalDecision(data, id, decision);
  return res.status(result.status).json(result.body);
});

// Admin approve or reject withdrawal (param: :id)
app.post("/api/admin/withdrawals/:id/decision", (req, res) => {
  const { id } = req.params;
  const { decision } = req.body || {};
  const data = readData();
  const result = applyWithdrawalDecision(data, id, decision);
  return res.status(result.status).json(result.body);
});

// Admin clear registered players
app.post("/api/admin/clear-players", (req, res) => {
  const data = readData();
  data.users = [];
  data.currentUserId = null;
  data.rememberedCreds = null;
  const saved = writeData(data);
  res.json({ ok: true, data: saved });
});

// Admin clear approved/rejected deposit history
app.post("/api/admin/clear-deposit-history", (req, res) => {
  const data = readData();
  if (req.body && Array.isArray(req.body.deposits)) {
    data.deposits = req.body.deposits;
  } else {
    data.deposits = data.deposits.filter((d) => (d.status || "pending") === "pending");
  }
  const saved = writeData(data);
  res.json({ ok: true, data: saved });
});

// Admin clear approved/rejected withdrawal history
app.post("/api/admin/clear-withdrawal-history", (req, res) => {
  const data = readData();
  if (req.body && Array.isArray(req.body.withdrawals)) {
    data.withdrawals = req.body.withdrawals;
  } else {
    data.withdrawals = data.withdrawals.filter((w) => (w.status || "pending") === "pending");
  }
  const saved = writeData(data);
  res.json({ ok: true, data: saved });
});

// Serve static frontend files (HTML, CSS, JS, assets)
app.use(express.static(ROOT_DIR));

// Default route -> index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(ROOT_DIR, "index.html"));
});

app.listen(PORT, () => {
  readData();
  console.log(`Sky Surge 3D Server running at http://localhost:${PORT}`);
});