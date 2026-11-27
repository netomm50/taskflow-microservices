const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_PATH = path.join(__dirname, 'data', 'users.json');

app.use(express.json());

function readUsers() {
  if (!fs.existsSync(DATA_PATH)) {
    fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
    fs.writeFileSync(DATA_PATH, '[]', 'utf-8');
  }
  const raw = fs.readFileSync(DATA_PATH, 'utf-8');
  return JSON.parse(raw || '[]');
}

function writeUsers(users) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(users, null, 2), 'utf-8');
}

app.get('/health', (req, res) => {
  res.json({ service: 'users-service', status: 'ok', port: PORT });
});

app.get('/users', (req, res) => {
  const users = readUsers();
  res.json(users);
});

app.get('/users/:id', (req, res) => {
  const users = readUsers();
  const user = users.find((u) => u.id === req.params.id);

  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado no users-service.' });
  }

  return res.json(user);
});

app.post('/register', (req, res) => {
  const { name, email, role } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'Nome e e-mail são obrigatórios.' });
  }

  const users = readUsers();
  const normalizedEmail = String(email).trim().toLowerCase();

  const alreadyExists = users.some((u) => u.email.toLowerCase() === normalizedEmail);
  if (alreadyExists) {
    return res.status(409).json({ error: 'Já existe um usuário com esse e-mail.' });
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    name: String(name).trim(),
    email: normalizedEmail,
    role: role ? String(role).trim() : 'Membro'
  };

  users.push(newUser);
  writeUsers(users);

  return res.status(201).json(newUser);
});

app.post('/login', (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Informe o e-mail para entrar.' });
  }

  const users = readUsers();
  const user = users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());

  if (!user) {
    return res.status(404).json({ error: 'Usuário não encontrado.' });
  }

  return res.json({
    message: 'Login realizado com sucesso.',
    token: `sim-token-${user.id}`,
    user
  });
});

app.listen(PORT, () => {
  console.log(`[users-service] Rodando em http://localhost:${PORT}`);
});