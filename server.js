const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_SECRET = process.env.ADMIN_SECRET || "";
const DATA_FILE = path.join(__dirname, "data.json");
const sessions = new Map();

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

const emptyData = () => ({ users: [], deposits: [], withdrawals: [], lastNotice: "" });

function readData() {
  try {
    if (!fs.existsSync(DATA_FILE)) return emptyData();
    const d = JSON.parse(fs.readFileSync(DATA_FILE, "utf8") || "{}");
    return {
      users: Array.isArray(d.users) ? d.users : [],
      deposits: Array.isArray(d.deposits) ? d.deposits : [],
      withdrawals: Array.isArray(d.withdrawals) ? d.withdrawals : [],
      lastNotice: d.lastNotice || ""
    };
  } catch {
    return emptyData();
  }
}

function writeData(d) {
  const tmp = `${DATA_FILE}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...d, currentUserId: null, rememberedCreds: null }, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

const getToken = (req) =>
  (req.headers.authorization || "").replace(/^bearer\s+/i, "").trim() || req.headers["x-session-token"] || "";

const getAuthUser = (req, data) => {
  const s = sessions.get(getToken(req));
  if (!s || Date.now() > s.exp) return null;
  return data.users.find((u) => u.id === s.userId) || null;
};

const requireAdmin = (req, res, next) => {
  if (!ADMIN_SECRET) return next();
  const key = req.headers["x-admin-secret"] || getToken(req);
  return key === ADMIN_SECRET ? next() : res.status(401).json({ ok: false, error: "Unauthorized" });
};

const findUser = (users, id, email) =>
  users.find((u) => (id && u.id === id) || (email && u.email?.toLowerCase() === String(email).toLowerCase()));

app.get("/api/health", (_, res) => res.json({ ok: true }));

app.get("/api/session", (req, res) => {
  const data = readData();
  const user = getAuthUser(req, data);
  if (!user) return res.status(401).json({ ok: false, authenticated: false });
  res.json({
    ok: true,
    authenticated: true,
    user,
    deposits: data.deposits.filter((d) => d.userId === user.id),
    withdrawals: data.withdrawals.filter((w) => w.userId === user.id)
  });
});

app.post("/api/auth/logout", (req, res) => {
  sessions.delete(getToken(req));
  res.json({ ok: true });
});

app.get("/api/state", (req, res) => {
  const data = readData();
  const user = getAuthUser(req, data);
  if (!user) {
    return res.json({ ok: true, authenticated: false, user: null, data: { ...emptyData(), lastNotice: data.lastNotice } });
  }
  res.json({
    ok: true,
    authenticated: true,
    user,
    data: {
      ...data,
      users: [user],
      deposits: data.deposits.filter((d) => d.userId === user.id),
      withdrawals: data.withdrawals.filter((w) => w.userId === user.id)
    }
  });
});

app.post("/api/users/auth", (req, res) => {
  const { name, email, id } = req.body || {};
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail && !id) return res.status(400).json({ ok: false, error: "Email or id required" });

  const data = readData();
  let user = findUser(data.users, id, cleanEmail);
  if (!user) {
    user = {
      id: "usr_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      name: String(name || "").trim() || cleanEmail.split("@")[0] || "Player",
      email: cleanEmail || `${id}@local.app`,
      balance: 0,
      createdAt: new Date().toLocaleString()
    };
    data.users.push(user);
  } else if (name) {
    user.name = String(name).trim();
  }
  writeData(data);

  const sessionToken = crypto.randomBytes(24).toString("hex");
  sessions.set(sessionToken, { userId: user.id, exp: Date.now() + 7 * 864e5 });
  res.json({ ok: true, sessionToken, user });
});

app.post("/api/balance/sync", (req, res) => {
  const data = readData();
  const user = getAuthUser(req, data);
  if (!user) return res.status(401).json({ ok: false, error: "Session required" });
  const bal = Number(req.body?.balance);
  if (!Number.isFinite(bal) || bal < 0) return res.status(400).json({ ok: false, error: "Invalid balance" });
  user.balance = Number(Math.max(Number(user.balance) || 0, bal).toFixed(2));
  writeData(data);
  res.json({ ok: true, user });
});

app.post("/api/deposits", (req, res) => {
  const { amount, receiptDataUrl, receiptName, userId, userName, userEmail } = req.body || {};
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0) return res.status(400).json({ ok: false, error: "Invalid amount" });

  const data = readData();
  const user = getAuthUser(req, data) || findUser(data.users, userId, userEmail);
  const dep = {
    id: "dep_" + Date.now(),
    userId: user?.id || "guest",
    userName: user?.name || userName || "Player",
    userEmail: user?.email || userEmail || "—",
    amount: Number(amt.toFixed(2)),
    receiptDataUrl: receiptDataUrl || "",
    receiptName: receiptName || "",
    status: "pending",
    createdAt: new Date().toLocaleString()
  };
  data.deposits.push(dep);
  writeData(data);
  res.status(201).json({ ok: true, deposit: dep });
});

app.post("/api/withdrawals", (req, res) => {
  const { amount, telebirrPhone, userId, userName, userEmail } = req.body || {};
  const amt = Number(amount);
  if (!Number.isFinite(amt) || amt <= 0 || !telebirrPhone) {
    return res.status(400).json({ ok: false, error: "Amount and phone required" });
  }
  const data = readData();
  const user = getAuthUser(req, data) || findUser(data.users, userId, userEmail);
  const wit = {
    id: "wit_" + Date.now(),
    userId: user?.id || "guest",
    userName: user?.name || userName || "Player",
    userEmail: user?.email || userEmail || "—",
    amount: Number(amt.toFixed(2)),
    telebirrPhone: String(telebirrPhone).trim(),
    accountBalance: Number(user?.balance) || 0,
    status: "pending",
    createdAt: new Date().toLocaleString()
  };
  data.withdrawals.push(wit);
  writeData(data);
  res.status(201).json({ ok: true, withdrawal: wit });
});

function decide(req, res, type, id, decision) {
  if (!["approve", "reject"].includes(decision)) return res.status(400).json({ ok: false, error: "Invalid decision" });
  const data = readData();
  const list = type === "dep" ? data.deposits : data.withdrawals;
  const item = list.find((x) => x.id === id);
  if (!item || item.status !== "pending") return res.status(400).json({ ok: false, error: "Not found or processed" });

  const user = findUser(data.users, item.userId, item.userEmail);
  if (decision === "approve") {
    if (!user) return res.status(404).json({ ok: false, error: "User not found" });
    const bal = Number(user.balance) || 0;
    const amt = Number(item.amount) || 0;
    if (type === "wit" && bal < amt) return res.status(400).json({ ok: false, error: "Insufficient balance" });
    user.balance = Number((type === "dep" ? bal + amt : bal - amt).toFixed(2));
    item.userId = user.id;
    item.status = "approved";
  } else {
    item.status = "rejected";
  }
  writeData(data);
  res.json({ ok: true, item, data });
}

app.get("/api/admin/state", requireAdmin, (_, res) => res.json({ ok: true, data: readData() }));
app.post("/api/admin/deposit-decision", requireAdmin, (req, res) => decide(req, res, "dep", req.body?.id, req.body?.decision));
app.post("/api/admin/deposits/:id/decision", requireAdmin, (req, res) => decide(req, res, "dep", req.params.id, req.body?.decision));
app.post("/api/admin/withdrawal-decision", requireAdmin, (req, res) => decide(req, res, "wit", req.body?.id, req.body?.decision));
app.post("/api/admin/withdrawals/:id/decision", requireAdmin, (req, res) => decide(req, res, "wit", req.params.id, req.body?.decision));

app.post("/api/admin/clear-players", requireAdmin, (_, res) => {
  const data = readData();
  data.users = [];
  sessions.clear();
  writeData(data);
  res.json({ ok: true, data });
});

app.post("/api/admin/clear-deposit-history", requireAdmin, (req, res) => {
  const data = readData();
  data.deposits = Array.isArray(req.body?.deposits) ? req.body.deposits : data.deposits.filter((d) => d.status === "pending");
  writeData(data);
  res.json({ ok: true, data });
});

app.post("/api/admin/clear-withdrawal-history", requireAdmin, (req, res) => {
  const data = readData();
  data.withdrawals = Array.isArray(req.body?.withdrawals) ? req.body.withdrawals : data.withdrawals.filter((w) => w.status === "pending");
  writeData(data);
  res.json({ ok: true, data });
});

app.use(express.static(__dirname));
app.get("/", (_, res) => res.sendFile(path.join(__dirname, "index.html")));
app.listen(PORT, () => console.log(`Server running on ${PORT}`));