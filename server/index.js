require('dotenv').config();

const express = require('express');
const https = require('https');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const { addClient } = require('./lib/sse');

const sessionRouter = require('./routes/session');
const orderRouter = require('./routes/order');
const webhooksRouter = require('./routes/webhooks');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 3001;
const HTTPS_PORT = parseInt(process.env.HTTPS_PORT, 10) || 3444;
let httpsRunning = false;

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json());

app.use((_req, res, next) => {
  res.setHeader(
    'Permissions-Policy',
    'payment=*, camera=*, microphone=*, clipboard-write=*, otp-credentials=*'
  );
  next();
});

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/api/config', (_req, res) => {
  const config = {
    clientId: process.env.KLARNA_CLIENT_ID || '',
    environment: (process.env.KLARNA_API_BASE_URL || '').includes('playground') ? 'playground' : 'production',
  };
  if (httpsRunning) config.httpsPort = HTTPS_PORT;
  res.json(config);
});

app.get('/api/events', (req, res) => {
  addClient(res);
});

app.use('/api/session', sessionRouter);
app.use('/api/order', orderRouter);
app.use('/api/webhooks', webhooksRouter);

app.listen(PORT, () => {
  console.log(`[KEC Playground v2] HTTP  running on http://localhost:${PORT}`);
});

try {
  const certDir = path.join(__dirname, '..', 'certs');
  const httpsOptions = {
    key: fs.readFileSync(path.join(certDir, 'key.pem')),
    cert: fs.readFileSync(path.join(certDir, 'cert.pem')),
  };
  https.createServer(httpsOptions, app).listen(HTTPS_PORT, () => {
    httpsRunning = true;
    console.log(`[KEC Playground v2] HTTPS running on https://localhost:${HTTPS_PORT}`);
  });
} catch (err) {
  console.warn('[KEC Playground v2] HTTPS disabled — no certs found in certs/ folder');
}
