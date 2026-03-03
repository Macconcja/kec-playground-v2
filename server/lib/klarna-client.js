const axios = require('axios');

function createKlarnaClient() {
  const baseURL = process.env.KLARNA_API_BASE_URL || 'https://api.playground.klarna.com';
  const username = process.env.KLARNA_API_USERNAME;
  const password = process.env.KLARNA_API_PASSWORD;

  const client = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
      'Klarna-Integrator': 'KEC-Playground-v2',
    },
  });

  client.interceptors.request.use((config) => {
    if (username && password) {
      config.headers.Authorization = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
    }
    return config;
  });

  return client;
}

module.exports = { createKlarnaClient };
