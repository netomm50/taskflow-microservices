const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const USERS_SERVICE_URL = process.env.USERS_SERVICE_URL || 'http://localhost:3001';
const TASKS_SERVICE_URL = process.env.TASKS_SERVICE_URL || 'http://localhost:3002';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function forwardRequest(req, res, targetUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const options = {
      method: req.method,
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal
    };

    if (!['GET', 'HEAD'].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      options.body = JSON.stringify(req.body);
    }

    const upstreamRes = await fetch(targetUrl, options);

    if (upstreamRes.status === 204) {
      return res.status(204).send();
    }

    const contentType = upstreamRes.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await upstreamRes.json()
      : { message: await upstreamRes.text() };

    return res.status(upstreamRes.status).json(data);
  } catch (err) {
    return res.status(503).json({
      error: 'Microsserviço de destino indisponível no momento.',
      target: targetUrl
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function checkServiceHealth(name, url) {
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return { name, url, online: false };
    const data = await res.json();
    return { name, url, online: true, details: data };
  } catch {
    return { name, url, online: false };
  }
}

app.get('/api/health', async (req, res) => {
  const [users, tasks] = await Promise.all([
    checkServiceHealth('users-service', USERS_SERVICE_URL),
    checkServiceHealth('tasks-service', TASKS_SERVICE_URL)
  ]);

  res.json({
    gateway: { service: 'api-gateway', online: true, port: PORT },
    services: { users, tasks }
  });
});

// Rotas encaminhadas para users-service
app.all('/api/users*', (req, res) => {
  const subPath = req.originalUrl.replace(/^\/api\/users/, '/users');
  forwardRequest(req, res, `${USERS_SERVICE_URL}${subPath}`);
});

app.all('/api/auth/register', (req, res) => {
  forwardRequest(req, res, `${USERS_SERVICE_URL}/register`);
});

app.all('/api/auth/login', (req, res) => {
  forwardRequest(req, res, `${USERS_SERVICE_URL}/login`);
});

// Rotas encaminhadas para tasks-service
app.all('/api/tasks*', (req, res) => {
  const subPath = req.originalUrl.replace(/^\/api/, '');
  forwardRequest(req, res, `${TASKS_SERVICE_URL}${subPath}`);
});

app.listen(PORT, () => {
  console.log(`[api-gateway] Rodando em http://localhost:${PORT}`);
});