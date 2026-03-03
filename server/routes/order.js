const express = require('express');
const { createKlarnaClient } = require('../lib/klarna-client');
const { broadcast } = require('../lib/sse');

const router = express.Router();

router.post('/:flow', async (req, res) => {
  const klarna = createKlarnaClient();
  const { flow } = req.params;
  const { token, ...orderPayload } = req.body;

  if (!token) {
    return res.status(400).json({ error: 'Missing token (authorization_token)' });
  }

  const url = `/payments/v1/authorizations/${token}/order`;

  broadcast({
    type: 'api_request',
    method: 'POST',
    url,
    body: orderPayload,
    timestamp: new Date().toISOString(),
    flow,
  });

  try {
    const response = await klarna.post(url, orderPayload);

    broadcast({
      type: 'api_response',
      status: response.status,
      url,
      body: response.data,
      timestamp: new Date().toISOString(),
      flow,
    });

    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { error: err.message };

    broadcast({
      type: 'api_error',
      status,
      url,
      body: data,
      timestamp: new Date().toISOString(),
      flow,
    });

    res.status(status).json(data);
  }
});

module.exports = router;
