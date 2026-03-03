(function () {
  let editor = null;
  let currentFlow = '1step';
  let clientId = '';

  function showHttpsWarning(httpsPort) {
    var banner = document.createElement('div');
    banner.id = 'https-warning';
    banner.style.cssText =
      'background:#f38ba8;color:#1e1e2e;text-align:center;padding:8px 16px;font-size:13px;font-weight:600;cursor:pointer;';
    var httpsUrl = 'https://' + location.hostname + ':' + httpsPort + location.pathname;
    banner.innerHTML =
      '⚠ Klarna requires HTTPS. The button will open about:blank on HTTP. ' +
      '<u>Click here to switch to HTTPS</u>';
    banner.addEventListener('click', function () { window.location.href = httpsUrl; });
    document.body.insertBefore(banner, document.body.firstChild);
  }

  async function fetchConfig() {
    try {
      const res = await fetch('/api/config');
      const data = await res.json();
      clientId = data.clientId || '';

      if (location.protocol === 'http:' && data.httpsPort) {
        showHttpsWarning(data.httpsPort);
        ConsolePanel.error(
          'You are on HTTP. Klarna requires HTTPS for the checkout popup to work. ' +
          'Open https://' + location.hostname + ':' + data.httpsPort + ' instead.'
        );
      }

      const envBadge = document.getElementById('env-badge');
      envBadge.textContent = data.environment || 'playground';
      if (data.environment === 'production') envBadge.classList.add('production');

      if (!clientId) {
        ConsolePanel.warn('No KLARNA_CLIENT_ID configured on the server. Check your .env file.');
      } else {
        ConsolePanel.log('Client ID loaded: ' + clientId.substring(0, 30) + '...');
      }
    } catch (e) {
      ConsolePanel.error('Failed to fetch config from server:', e.message);
    }
  }

  function getTemplate(flow) {
    const raw = window.Templates[flow] || '// Template not found for flow: ' + flow;
    return raw.replace(/\{\{CLIENT_ID\}\}/g, clientId);
  }

  function initMonaco(callback) {
    require.config({
      paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs' },
    });

    require(['vs/editor/editor.main'], function () {
      editor = monaco.editor.create(document.getElementById('monaco-editor'), {
        value: getTemplate(currentFlow),
        language: 'javascript',
        theme: 'vs-dark',
        fontSize: 13,
        minimap: { enabled: false },
        lineNumbers: 'on',
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        automaticLayout: true,
        tabSize: 2,
        padding: { top: 8 },
      });

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        runCode();
      });

      if (callback) callback();
    });
  }

  function cleanupKlarna() {
    document.querySelectorAll(
      'iframe[id*="klarna"], iframe[src*="klarna"], iframe[name*="klarna"]'
    ).forEach(function (el) { el.remove(); });

    var old = document.getElementById('preview-target');
    var fresh = document.createElement('div');
    fresh.id = 'preview-target';
    old.parentNode.replaceChild(fresh, old);
  }

  function runCode() {
    const code = editor.getValue();
    const previewResult = document.getElementById('preview-result');
    const previewStatus = document.getElementById('preview-status');
    const placeholder = document.getElementById('preview-placeholder');

    cleanupKlarna();
    previewResult.innerHTML = '';
    if (placeholder) placeholder.style.display = '';

    previewStatus.textContent = 'Running...';
    previewStatus.className = 'status-running';

    ConsolePanel.log('Executing code for flow: ' + currentFlow);

    try {
      const fn = new Function('Klarna', 'ConsolePanel', code);
      fn(window.Klarna, window.ConsolePanel);

      previewStatus.textContent = 'Executed';
      previewStatus.className = 'status-success';
    } catch (err) {
      previewStatus.textContent = 'Error';
      previewStatus.className = 'status-error';
      ConsolePanel.error('Execution error:', err.message);
      console.error(err);
    }
  }

  function switchFlow(flow) {
    if (flow === currentFlow) return;
    currentFlow = flow;

    document.querySelectorAll('#flow-tabs .tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.flow === flow);
    });

    if (editor) {
      editor.setValue(getTemplate(flow));
    }

    document.getElementById('preview-target').innerHTML = '';
    document.getElementById('preview-result').innerHTML = '';
    const placeholder = document.getElementById('preview-placeholder');
    if (placeholder) {
      placeholder.style.display = '';
      placeholder.innerHTML = '<p>Click <strong>Run</strong> to render the Klarna button</p>' +
        '<p class="hint">The Klarna Payments library is already loaded on this page.</p>';
    }

    document.getElementById('preview-status').textContent = '';
    ConsolePanel.log('Switched to flow: ' + flow);
  }

  function initTabs() {
    document.querySelectorAll('#flow-tabs .tab').forEach((tab) => {
      tab.addEventListener('click', () => switchFlow(tab.dataset.flow));
    });
  }

  function initButtons() {
    document.getElementById('btn-run').addEventListener('click', runCode);
    document.getElementById('btn-reset').addEventListener('click', () => {
      if (editor) {
        editor.setValue(getTemplate(currentFlow));
        ConsolePanel.log('Code reset to template default.');
      }
    });
  }

  function initResizeHandles() {
    const hHandle = document.getElementById('resize-h');
    const vHandle = document.getElementById('resize-v');
    const editorPane = document.getElementById('editor-pane');
    const previewPane = document.getElementById('preview-pane');
    const mainEl = document.getElementById('main');
    const consolePane = document.getElementById('console-pane');

    let dragging = null;

    hHandle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragging = 'h';
      hHandle.classList.add('active');
    });

    vHandle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragging = 'v';
      vHandle.classList.add('active');
    });

    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;

      if (dragging === 'h') {
        const mainRect = mainEl.getBoundingClientRect();
        const pct = ((e.clientX - mainRect.left) / mainRect.width) * 100;
        const clamped = Math.max(20, Math.min(80, pct));
        editorPane.style.flex = 'none';
        editorPane.style.width = clamped + '%';
        previewPane.style.flex = '1';
      }

      if (dragging === 'v') {
        const total = window.innerHeight;
        const consoleH = total - e.clientY;
        const clamped = Math.max(100, Math.min(500, consoleH));
        document.documentElement.style.setProperty('--console-height', clamped + 'px');
      }
    });

    document.addEventListener('mouseup', () => {
      if (dragging) {
        hHandle.classList.remove('active');
        vHandle.classList.remove('active');
        dragging = null;
      }
    });
  }

  function waitForKlarna(callback, retries) {
    retries = retries === undefined ? 50 : retries;
    if (window.Klarna && window.Klarna.Payments && window.Klarna.Payments.Buttons) {
      callback();
    } else if (retries > 0) {
      setTimeout(function () { waitForKlarna(callback, retries - 1); }, 200);
    } else {
      ConsolePanel.error(
        'Klarna Payments library failed to load. Check that https://x.klarnacdn.net/kp/lib/v1/api.js is accessible ' +
        'and that localhost is allowlisted in the Klarna Merchant Portal.'
      );
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    ConsolePanel.init();
    initTabs();
    initButtons();
    initResizeHandles();

    fetchConfig().then(function () {
      initMonaco(function () {
        waitForKlarna(function () {
          ConsolePanel.log('Klarna Payments library ready (Klarna.Payments.Buttons available).');
        });
      });
    });
  });
})();
