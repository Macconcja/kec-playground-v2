window.ConsolePanel = (function () {
  let outputEl = null;
  let filterEl = null;
  let autoScroll = true;
  let entries = [];

  function init() {
    outputEl = document.getElementById('console-output');
    filterEl = document.getElementById('console-filter');
    const clearBtn = document.getElementById('btn-clear-console');

    clearBtn.addEventListener('click', clear);
    filterEl.addEventListener('change', applyFilter);

    outputEl.addEventListener('scroll', () => {
      const atBottom = outputEl.scrollHeight - outputEl.scrollTop - outputEl.clientHeight < 30;
      autoScroll = atBottom;
    });

    connectSSE();
  }

  function clear() {
    entries = [];
    if (outputEl) outputEl.innerHTML = '';
  }

  function formatTime(ts) {
    const d = ts ? new Date(ts) : new Date();
    return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function syntaxHighlight(obj) {
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (_) { return escapeHtml(obj); }
    }
    const json = JSON.stringify(obj, null, 2);
    if (!json) return String(obj);
    return json.replace(/("(\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (match) => {
      let cls = 'json-number';
      if (/^"/.test(match)) {
        cls = /:$/.test(match) ? 'json-key' : 'json-string';
      } else if (/true|false/.test(match)) {
        cls = 'json-boolean';
      } else if (/null/.test(match)) {
        cls = 'json-null';
      }
      return `<span class="${cls}">${match}</span>`;
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  }

  function formatContent(args) {
    return args.map(arg => {
      if (typeof arg === 'object' && arg !== null) {
        return syntaxHighlight(arg);
      }
      return escapeHtml(String(arg));
    }).join(' ');
  }

  function addEntry(type, content, timestamp) {
    const entry = { type, content, timestamp: timestamp || new Date().toISOString() };
    entries.push(entry);
    renderEntry(entry);
  }

  function renderEntry(entry) {
    if (!outputEl) return;

    const filter = filterEl?.value || 'all';
    const el = document.createElement('div');
    el.className = `log-entry ${entry.type}`;
    if (filter !== 'all' && entry.type !== filter) {
      el.classList.add('hidden');
    }

    el.innerHTML = `
      <span class="log-time">${formatTime(entry.timestamp)}</span>
      <span class="log-badge ${entry.type}">${entry.type}</span>
      <span class="log-content">${entry.content}</span>
    `;

    outputEl.appendChild(el);

    if (autoScroll) {
      outputEl.scrollTop = outputEl.scrollHeight;
    }
  }

  function applyFilter() {
    const filter = filterEl?.value || 'all';
    const els = outputEl?.querySelectorAll('.log-entry') || [];
    els.forEach(el => {
      if (filter === 'all') {
        el.classList.remove('hidden');
      } else {
        const isMatch = el.classList.contains(filter);
        el.classList.toggle('hidden', !isMatch);
      }
    });
  }

  function log(...args) { addEntry('info', formatContent(args)); }
  function warn(...args) { addEntry('warn', formatContent(args)); }
  function error(...args) { addEntry('error', formatContent(args)); }

  function logRequest(method, url, body) {
    const bodyStr = body ? '\n' + syntaxHighlight(body) : '';
    addEntry('request', `${method} ${escapeHtml(url)}${bodyStr}`);
  }

  function logResponse(status, url, body) {
    const statusClass = status >= 400 ? 'error' : 'response';
    const bodyStr = body ? '\n' + syntaxHighlight(body) : '';
    addEntry(statusClass, `${status} ${escapeHtml(url)}${bodyStr}`);
  }

  function logEvent(name, data) {
    const dataStr = data ? '\n' + syntaxHighlight(data) : '';
    addEntry('event', `${escapeHtml(name)}${dataStr}`);
  }

  function logWebhook(eventType, data) {
    const dataStr = data ? '\n' + syntaxHighlight(data) : '';
    addEntry('webhook', `${escapeHtml(eventType)}${dataStr}`);
  }

  function logFrontendCall(fnName, args) {
    const argsStr = args ? '\n' + syntaxHighlight(args) : '';
    addEntry('request', `[Frontend] ${escapeHtml(fnName)}${argsStr}`);
  }

  function logFrontendResult(fnName, result) {
    const resultStr = result ? '\n' + syntaxHighlight(result) : '';
    const type = result && (result.approved === false || result.error) ? 'error' : 'response';
    addEntry(type, `[Frontend] ${escapeHtml(fnName)} result${resultStr}`);
  }

  function connectSSE() {
    const evtSource = new EventSource('/api/events');

    evtSource.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        switch (data.type) {
          case 'connected':
            addEntry('info', 'Connected to server event stream');
            break;
          case 'webhook':
            logWebhook(data.event_type, data.body);
            break;
          case 'api_request':
            logRequest(data.method, data.url, data.body);
            break;
          case 'api_response':
            logResponse(data.status, data.url, data.body);
            break;
          case 'api_error':
            logResponse(data.status, data.url, data.body);
            break;
        }
      } catch (_) {}
    };

    evtSource.onerror = () => {
      addEntry('warn', 'Event stream disconnected — reconnecting...');
    };
  }

  return {
    init, clear, log, warn, error,
    logRequest, logResponse, logEvent, logWebhook,
    logFrontendCall, logFrontendResult,
    addEntry,
    syntaxHighlight,
  };
})();
