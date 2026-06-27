const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'curso-idiomas-secret-2026-mude-em-producao';
const ADMIN_KEY  = process.env.ADMIN_KEY  || 'admin123';  // chave extra para acessar painel admin

// ── DB (arquivo JSON) ──────────────────────────────────────────────────────
const DB_PATH = path.join(__dirname, 'data', 'db.json');

function readDB() {
  try {
    if (!fs.existsSync(path.dirname(DB_PATH))) fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    if (!fs.existsSync(DB_PATH)) return { users: [] };
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  } catch { return { users: [] }; }
}

function writeDB(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function findUser(username) {
  return readDB().users.find(u => u.username.toLowerCase() === username.toLowerCase());
}

function saveUser(user) {
  const db = readDB();
  const idx = db.users.findIndex(u => u.id === user.id);
  if (idx >= 0) db.users[idx] = user;
  else db.users.push(user);
  writeDB(db);
}

// ── MIDDLEWARE ─────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

function authMiddleware(req, res, next) {
  const token = req.cookies?.token || req.headers?.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Não autenticado' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.clearCookie('token');
    res.status(401).json({ error: 'Sessão expirada' });
  }
}

function adminMiddleware(req, res, next) {
  authMiddleware(req, res, () => {
    if (!req.user.isAdmin) return res.status(403).json({ error: 'Acesso negado' });
    next();
  });
}

// ── AUTH ROUTES ────────────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  const { username, password, name } = req.body;
  if (!username || !password || !name)
    return res.status(400).json({ error: 'Nome, usuário e senha são obrigatórios' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres' });
  if (findUser(username))
    return res.status(400).json({ error: 'Usuário já existe' });

  const hash = await bcrypt.hash(password, 10);
  const user = {
    id: Date.now().toString(),
    username: username.toLowerCase().trim(),
    name: name.trim(),
    passwordHash: hash,
    isAdmin: false,
    active: true,
    createdAt: new Date().toISOString(),
    progress: { en: { tasks: {}, studied: {} }, es: { tasks: {}, studied: {} } }
  };
  saveUser(user);
  const token = jwt.sign({ id: user.id, username: user.username, name: user.name, isAdmin: false }, JWT_SECRET, { expiresIn: '30d' });
  res.cookie('token', token, { httpOnly: true, maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ ok: true, user: { id: user.id, username: user.username, name: user.name } });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  const user = findUser(username);
  if (!user) return res.status(401).json({ error: 'Usuário ou senha incorretos' });
  if (!user.active) return res.status(403).json({ error: 'Conta desativada. Contate o administrador.' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Usuário ou senha incorretos' });

  const token = jwt.sign(
    { id: user.id, username: user.username, name: user.name, isAdmin: user.isAdmin },
    JWT_SECRET, { expiresIn: '30d' }
  );
  res.cookie('token', token, { httpOnly: true, maxAge: 30 * 24 * 3600 * 1000 });
  res.json({ ok: true, user: { id: user.id, username: user.username, name: user.name, isAdmin: user.isAdmin } });
});

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = readDB().users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  res.json({ id: user.id, username: user.username, name: user.name, isAdmin: user.isAdmin, active: user.active });
});

// ── PROGRESS ROUTES ────────────────────────────────────────────────────────
app.get('/api/progress', authMiddleware, (req, res) => {
  const user = readDB().users.find(u => u.id === req.user.id);
  res.json(user?.progress || { en: { tasks: {}, studied: {} }, es: { tasks: {}, studied: {} } });
});

app.post('/api/progress', authMiddleware, (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  user.progress = req.body;
  writeDB(db);
  res.json({ ok: true });
});

// ── ADMIN ROUTES ───────────────────────────────────────────────────────────
// Verificar chave de admin ao logar como admin
app.post('/api/admin/login', async (req, res) => {
  const { username, password, adminKey } = req.body;
  if (adminKey !== ADMIN_KEY) return res.status(403).json({ error: 'Chave de administrador incorreta' });
  const user = findUser(username);
  if (!user || !user.isAdmin) return res.status(403).json({ error: 'Usuário não é administrador' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Senha incorreta' });
  const token = jwt.sign(
    { id: user.id, username: user.username, name: user.name, isAdmin: true },
    JWT_SECRET, { expiresIn: '8h' }
  );
  res.cookie('admin_token', token, { httpOnly: true, maxAge: 8 * 3600 * 1000 });
  res.json({ ok: true });
});

// Middleware admin via cookie separado
function adminCookieMiddleware(req, res, next) {
  const token = req.cookies?.admin_token;
  if (!token) return res.status(401).json({ error: 'Não autenticado como admin' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (!payload.isAdmin) return res.status(403).json({ error: 'Acesso negado' });
    req.user = payload;
    next();
  } catch {
    res.clearCookie('admin_token');
    res.status(401).json({ error: 'Sessão admin expirada' });
  }
}

// Listar todos os usuários
app.get('/api/admin/users', adminCookieMiddleware, (req, res) => {
  const db = readDB();
  const users = db.users.map(u => {
    const enDone  = Object.values(u.progress?.en?.tasks || {}).filter(t => Object.values(t).every(Boolean)).length;
    const esDone  = Object.values(u.progress?.es?.tasks || {}).filter(t => Object.values(t).every(Boolean)).length;
    const enDays  = Object.keys(u.progress?.en?.studied || {}).length;
    const esDays  = Object.keys(u.progress?.es?.studied || {}).length;
    return {
      id: u.id, username: u.username, name: u.name,
      isAdmin: u.isAdmin, active: u.active, createdAt: u.createdAt,
      progress: { enLessons: enDone, esLessons: esDone, enDays, esDays }
    };
  });
  res.json(users);
});

// Criar usuário (admin)
app.post('/api/admin/users', adminCookieMiddleware, async (req, res) => {
  const { username, password, name, isAdmin } = req.body;
  if (!username || !password || !name)
    return res.status(400).json({ error: 'Nome, usuário e senha são obrigatórios' });
  if (findUser(username))
    return res.status(400).json({ error: 'Usuário já existe' });
  const hash = await bcrypt.hash(password, 10);
  const user = {
    id: Date.now().toString(),
    username: username.toLowerCase().trim(),
    name: name.trim(),
    passwordHash: hash,
    isAdmin: !!isAdmin,
    active: true,
    createdAt: new Date().toISOString(),
    progress: { en: { tasks: {}, studied: {} }, es: { tasks: {}, studied: {} } }
  };
  saveUser(user);
  res.json({ ok: true, id: user.id });
});

// Resetar senha
app.post('/api/admin/users/:id/reset-password', adminCookieMiddleware, async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6)
    return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres' });
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  user.passwordHash = await bcrypt.hash(password, 10);
  writeDB(db);
  res.json({ ok: true });
});

// Ativar/desativar conta
app.post('/api/admin/users/:id/toggle-active', adminCookieMiddleware, (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  user.active = !user.active;
  writeDB(db);
  res.json({ ok: true, active: user.active });
});

// Promover/rebaixar admin
app.post('/api/admin/users/:id/toggle-admin', adminCookieMiddleware, (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  user.isAdmin = !user.isAdmin;
  writeDB(db);
  res.json({ ok: true, isAdmin: user.isAdmin });
});

// Ver progresso detalhado de um usuário
app.get('/api/admin/users/:id/progress', adminCookieMiddleware, (req, res) => {
  const db = readDB();
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
  res.json({ name: user.name, username: user.username, progress: user.progress });
});

// Deletar usuário
app.delete('/api/admin/users/:id', adminCookieMiddleware, (req, res) => {
  const db = readDB();
  const idx = db.users.findIndex(u => u.id === req.params.id);
  if (idx < 0) return res.status(404).json({ error: 'Usuário não encontrado' });
  db.users.splice(idx, 1);
  writeDB(db);
  res.json({ ok: true });
});

// ── SETUP: criar admin inicial se banco vazio ──────────────────────────────
async function ensureAdmin() {
  const db = readDB();
  if (db.users.length === 0) {
    const hash = await bcrypt.hash('admin123', 10);
    db.users.push({
      id: '1',
      username: 'admin',
      name: 'Administrador',
      passwordHash: hash,
      isAdmin: true,
      active: true,
      createdAt: new Date().toISOString(),
      progress: { en: { tasks: {}, studied: {} }, es: { tasks: {}, studied: {} } }
    });
    writeDB(db);
    console.log('✅ Admin criado: usuário=admin senha=admin123');
    console.log('⚠️  TROQUE A SENHA DO ADMIN APÓS O PRIMEIRO LOGIN!');
  }
}

// ── START ──────────────────────────────────────────────────────────────────
ensureAdmin().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
    console.log(`📋 Painel admin: http://localhost:${PORT}/admin.html`);
  });
});
