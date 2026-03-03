const express = require('express');
const { broadcast } = require('../lib/sse');

const router = express.Router();

router.post('/klarna', (req, res) => {
  const event = req.body;
  console.log('[Webhook] Received:', JSON.stringify(event, null, 2));

  broadcast({
    type: 'webhook',
    event_type: event.event_type || event.type || 'unknown',
    body: event,
    timestamp: new Date().toISOString(),
  });

  res.status(200).json({ received: true });
});

module.exports = router;
