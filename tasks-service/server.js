const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;
const USERS_SERVICE_URL = process.env.USERS_SERVICE_URL || 'http://localhost:3001';
const DATA_PATH = path.join(__dirname, 'data', 'tasks.json');

app.use(express.json());

function readTasks() {
  if (!fs.existsSync(DATA_PATH)) {
    fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
    fs.writeFileSync(DATA_PATH, '[]', 'utf-8');
  }
  const raw = fs.readFileSync(DATA_PATH, 'utf-8');
  return JSON.parse(raw || '[]');
}

function writeTasks(tasks) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(tasks, null, 2), 'utf-8');
}

async function verifyUserExists(userId) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${USERS_SERVICE_URL}/users/${encodeURIComponent(userId)}`, {
      signal: controller.signal
    });

    if (response.status === 404) {
      return { ok: false, status: 400, error: 'O userId informado não existe no users-service.' };
    }

    if (!response.ok) {
      return { ok: false, status: 502, error: 'Falha ao consultar o users-service.' };
    }

    const user = await response.json();
    return { ok: true, user };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error: 'users-service indisponível no momento para validar o usuário.'
    };
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/health', (req, res) => {
  res.json({ service: 'tasks-service', status: 'ok', port: PORT });
});

app.get('/tasks', (req, res) => {
  const { userId, status } = req.query;
  let tasks = readTasks();

  if (userId) {
    tasks = tasks.filter((t) => t.userId === userId);
  }

  if (status && status !== 'todas') {
    tasks = tasks.filter((t) => t.status === status);
  }

  res.json(tasks);
});

app.post('/tasks', async (req, res) => {
  const { userId, title, priority } = req.body;

  if (!userId || !title) {
    return res.status(400).json({ error: 'userId e title são obrigatórios.' });
  }

  // Comunicação entre microsserviços: valida se o usuário existe antes de criar a tarefa
  const check = await verifyUserExists(userId);
  if (!check.ok) {
    return res.status(check.status).json({ error: check.error });
  }

  const validPriorities = ['baixa', 'media', 'alta'];
  const normalizedPriority = validPriorities.includes(priority) ? priority : 'media';

  const newTask = {
    id: `tsk-${Date.now()}`,
    userId: String(userId).trim(),
    title: String(title).trim(),
    priority: normalizedPriority,
    status: 'pendente',
    createdAt: new Date().toISOString()
  };

  const tasks = readTasks();
  tasks.unshift(newTask);
  writeTasks(tasks);

  return res.status(201).json(newTask);
});

app.patch('/tasks/:id', (req, res) => {
  const { title, status, priority } = req.body;
  const tasks = readTasks();
  const index = tasks.findIndex((t) => t.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Tarefa não encontrada.' });
  }

  if (title !== undefined && String(title).trim() !== '') {
    tasks[index].title = String(title).trim();
  }

  if (status === 'pendente' || status === 'concluida') {
    tasks[index].status = status;
  }

  if (['baixa', 'media', 'alta'].includes(priority)) {
    tasks[index].priority = priority;
  }

  writeTasks(tasks);
  return res.json(tasks[index]);
});

app.delete('/tasks/:id', (req, res) => {
  const tasks = readTasks();
  const filtered = tasks.filter((t) => t.id !== req.params.id);

  if (filtered.length === tasks.length) {
    return res.status(404).json({ error: 'Tarefa não encontrada.' });
  }

  writeTasks(filtered);
  return res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`[tasks-service] Rodando em http://localhost:${PORT}`);
});