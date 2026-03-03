const express = require('express');
const { createKlarnaClient } = require('../lib/klarna-client');
const { broadcast } = require('../lib/sse');

const router = express.Router();

router.post('/', async (req, res) => {
  const klarna = createKlarnaClient();
  const payload = {
    purchase_country: req.body.purchase_country || 'IT',
    purchase_currency: req.body.purchase_currency || 'EUR',
    locale: req.body.locale || 'it-IT',
    order_amount: req.body.order_amount || 5000,
    order_tax_amount: req.body.order_tax_amount || 0,
    order_lines: req.body.order_lines || [],
    ...req.body,
  };

  broadcast({
    type: 'api_request',
    method: 'POST',
    url: '/payments/v1/sessions',
    body: payload,
    timestamp: new Date().toISOString(),
  });

  try {
    const response = await klarna.post('/payments/v1/sessions', payload);

    broadcast({
      type: 'api_response',
      status: response.status,
      url: '/payments/v1/sessions',
      body: response.data,
      timestamp: new Date().toISOString(),
    });

    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const data = err.response?.data || { error: err.message };

    broadcast({
      type: 'api_error',
      status,
      url: '/payments/v1/sessions',
      body: data,
      timestamp: new Date().toISOString(),
    });

    res.status(status).json(data);
  }
});

module.exports = router;
