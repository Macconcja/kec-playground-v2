# Contesto del Progetto - KEC_Demo_v2

## Descrizione

KEC_Demo_v2 - Playground interattivo stile CodePen per Klarna Express Checkout (KEC), ricostruito dalla documentazione ufficiale KEC (Klarna Payments Buttons API). Mostra entrambi i flussi di integrazione (1-step e 2-step) con codice modificabile in tempo reale, preview live e console con log delle chiamate API.

Evoluzione di KEC_Demo (v1) che usava il Web SDK v2 — v2 usa esclusivamente `kp/lib/v1/api.js`.

## Tech Stack

### Frontend
- Vanilla HTML/JS
- Monaco Editor (da CDN, v0.45.0) per l'editor di codice
- Klarna Payments Library v1 (`x.klarnacdn.net/kp/lib/v1/api.js`) per tutti i flussi

### Backend
- Node.js + Express
- Axios per le chiamate API a Klarna
- SSE (Server-Sent Events) per notifiche webhook in tempo reale

### Database
- Nessun database (demo playground)

### Infrastruttura
- Server locale porta 3001 (HTTP) + 3444 (HTTPS)
- Klarna Playground environment per testing
- Self-signed SSL certificates per localhost returnUrl

## Architettura

Applicazione single-page con layout a tre pannelli:
- **Editor** (sinistra): Monaco Editor con codice JS completamente modificabile
- **Preview** (destra): Rendering live del bottone Klarna Express Checkout
- **Console** (basso): Log in tempo reale di API request/response, eventi SDK, webhook

Backend Express come proxy verso le API Klarna (credenziali lato server) + endpoint SSE per push eventi webhook.

### API utilizzata
- Entry point: `Klarna.Payments.Buttons.init({ client_id })` → `.load()` → `authorize()`
- Shipping: `collect_shipping_address: true` nel config `authorize()`
- Response: `authorization_token`, `session_id`, `collected_shipping_address` nel callback diretto
- Console enhanced: `logFrontendCall()` e `logFrontendResult()` per tracciare tutte le chiamate frontend

### Tre tab per i diversi flussi
1. **1-Step Flow**: `authorize()` con `auto_finalize: true` — checkout completo in un singolo passaggio
2. **2-Step: Authorize**: `authorize()` con `auto_finalize: false` — raccoglie `client_token` e dati customer
3. **2-Step: Finalize**: `Klarna.Payments.init()` con `client_token` + `Klarna.Payments.finalize()` per completare

## Decisioni Chiave

- **2026-03-03** - Progetto creato come riscrittura di KEC_Demo basata su docs ufficiali Klarna Payments Buttons API
- **2026-03-03** - Solo `kp/lib/v1/api.js` per tutti i flussi (niente Web SDK v2)
- **2026-03-03** - `Klarna.Payments.Buttons.init()` come entry point (seguendo docs ufficiali esattamente)
- **2026-03-03** - `collect_shipping_address: true` nel config authorize (metodo ufficiale, evita il problema shippingConfig)
- **2026-03-03** - Code execution via `new Function('Klarna', 'ConsolePanel', code)` — injects window.Klarna and ConsolePanel
- **2026-03-03** - Porte 3001/3444 per coesistere con KEC_Demo originale (3000/3443)
- **2026-03-03** - Implementato sistema di memoria persistente (copiato da KEC_Demo)

## Struttura Cartelle

```
KEC_Demo_v2/
├── .cursor/rules/
│   └── project-memory.mdc
├── memory/
│   ├── PROJECT_CONTEXT.md
│   ├── CHAT_HISTORY.md
│   └── CURRENT_STATE.md
├── server/
│   ├── index.js                    # Express + HTTPS server
│   ├── lib/
│   │   ├── klarna-client.js        # Axios client con auth Klarna
│   │   └── sse.js                  # SSE connection manager
│   └── routes/
│       ├── session.js              # POST /api/session
│       ├── order.js                # POST /api/order/:flow
│       └── webhooks.js             # POST /api/webhooks/klarna
├── public/
│   ├── index.html                  # Playground SPA (loads kp/lib/v1/api.js)
│   ├── callback.html               # Klarna returnUrl callback page
│   ├── css/
│   │   └── playground.css          # Dark theme, split panes, result cards
│   └── js/
│       ├── playground.js           # Engine: Monaco, exec, tabs, resize
│       ├── console-panel.js        # Enhanced console: logFrontendCall/Result
│       └── templates/
│           ├── one-step.js         # 1-step (Buttons.init + authorize, auto_finalize:true)
│           ├── two-step-authorize.js  # 2-step authorize (auto_finalize:false)
│           └── two-step-finalize.js   # 2-step finalize (Payments.init + finalize)
├── certs/                          # Self-signed SSL for localhost
├── package.json
├── .env / .env.example
└── .gitignore
```

## Convenzioni

- File di memoria in italiano
- Codice e commenti in inglese
- Template KEC con placeholder `{{CLIENT_ID}}` sostituito a runtime
- Console color-coded: INFO (grigio), REQUEST (blu), RESPONSE (verde), ERROR (rosso), EVENT (viola), WEBHOOK (arancione)
- Code execution via `new Function('Klarna', 'ConsolePanel', code)`

## Dipendenze Principali

- express
- dotenv
- axios
- uuid
- cors
- Monaco Editor (CDN)
- Klarna KP Library v1 (CDN)

## Credenziali Klarna (Playground)

- MID: PK74043
- Client ID: configurato in `.env`
- API Username/Password: configurati in `.env`
- Base URL: `https://api.playground.klarna.com`
