window.Templates = window.Templates || {};

window.Templates['2step-finalize'] = `
// ============================================================
// Klarna Express Checkout — 2-Step (Multi-Step) — Step 2: Finalize
// Official docs: https://docs.klarna.com/acquirer/klarna/express-checkout/integrate-express-checkout/integrate-multistep-express-checkout/
//
// This step uses:
//   1. Klarna.Payments.init({ client_token }) — to resume the session
//   2. Klarna.Payments.load() — to render the payment widget
//   3. Klarna.Payments.finalize() — to complete the authorization
//
// PREREQUISITE: First run the "2-Step: Authorize" flow to obtain client_token.
// The client_token and order payload are read from sessionStorage.
//
// EDITABLE: Modify shippingOptions below to change available methods/prices.
// The order summary updates live when you pick a different shipping method.
// ============================================================

// --- Shipping options (edit these to change prices/methods) ---
var shippingOptions = [
  { id: 'standard', name: 'Standard Shipping',  price: 500,  delivery: '3-5 business days' },
  { id: 'express',  name: 'Express Shipping',   price: 1000, delivery: '1-2 business days' },
  { id: 'free',     name: 'Free Shipping',      price: 0,    delivery: '5-7 business days' },
];

// --- Read saved data from Step 1 (Authorize) ---
var clientToken = sessionStorage.getItem('kec_client_token') || '';
var sessionId = sessionStorage.getItem('kec_session_id') || '';
var shippingAddress = JSON.parse(sessionStorage.getItem('kec_shipping_address') || '{}');
var savedPayload = JSON.parse(sessionStorage.getItem('kec_order_payload') || '{}');

// --- Helpers ---
function formatAmount(minor, currency) {
  var num = (minor / 100).toFixed(2);
  var symbols = { EUR: '\\u20ac', USD: '$', GBP: '\\u00a3', SEK: 'kr', NOK: 'kr', DKK: 'kr' };
  var sym = symbols[(currency || '').toUpperCase()] || (currency || '');
  return sym + ' ' + num;
}

function formatAddressLine(addr) {
  var parts = [];
  if (addr.given_name || addr.family_name) parts.push((addr.given_name || '') + ' ' + (addr.family_name || ''));
  if (addr.street_address) parts.push(addr.street_address);
  if (addr.street_address2) parts.push(addr.street_address2);
  var cityLine = [addr.postal_code, addr.city, addr.region].filter(Boolean).join(' ');
  if (cityLine) parts.push(cityLine);
  if (addr.country) parts.push(addr.country);
  if (addr.email) parts.push(addr.email);
  if (addr.phone) parts.push(addr.phone);
  return parts;
}

if (!clientToken) {
  ConsolePanel.error('No client_token found in sessionStorage. Run the "2-Step: Authorize" tab first.');
  var placeholder = document.getElementById('preview-placeholder');
  if (placeholder) {
    placeholder.innerHTML = '<p style="color:var(--red);">No client_token found.</p>' +
      '<p class="hint">Go to "2-Step: Authorize" tab, click Run, and complete the Klarna flow first.</p>';
  }
} else {
  ConsolePanel.log('Resuming session with client_token: ' + clientToken.substring(0, 20) + '...');
  ConsolePanel.log('Session ID: ' + sessionId);
  if (Object.keys(shippingAddress).length) {
    ConsolePanel.logEvent('Collected shipping address from Step 1', shippingAddress);
  }

  var currency = savedPayload.purchase_currency || 'EUR';

  // Separate base product lines from any pre-existing shipping lines
  var baseLines = (savedPayload.order_lines || []).filter(function (l) {
    return l.type !== 'shipping_fee';
  });
  var baseAmount = 0;
  baseLines.forEach(function (l) { baseAmount += l.total_amount; });

  var selectedShippingId = shippingOptions.length ? shippingOptions[0].id : null;

  function getSelectedShipping() {
    for (var i = 0; i < shippingOptions.length; i++) {
      if (shippingOptions[i].id === selectedShippingId) return shippingOptions[i];
    }
    return shippingOptions[0] || { id: 'none', name: 'None', price: 0, delivery: '' };
  }

  function buildPayload() {
    var ship = getSelectedShipping();
    var shippingLine = {
      type: 'shipping_fee',
      reference: 'SHIPPING-' + ship.id.toUpperCase(),
      name: ship.name,
      quantity: 1,
      unit_price: ship.price,
      tax_rate: 0,
      total_amount: ship.price,
      total_tax_amount: 0,
    };
    var lines = baseLines.slice();
    if (ship.price > 0) lines.push(shippingLine);
    var totalAmount = baseAmount + ship.price;
    var payload = Object.assign({}, savedPayload, {
      order_amount: totalAmount,
      order_lines: lines,
    });
    if (Object.keys(shippingAddress).length) {
      payload.shipping_address = shippingAddress;
    }
    return payload;
  }

  // --- Build the UI ---
  function renderFinalizeUI() {
    var resultDiv = document.getElementById('preview-result');
    var ship = getSelectedShipping();
    var html = '';

    // Shipping address (read-only, from step 1)
    if (Object.keys(shippingAddress).length) {
      html += '<div class="finalize-section">';
      html += '<div class="finalize-section-title">Shipping Address (from Step 1)</div>';
      html += '<div class="shipping-address-display">';
      var addrLines = formatAddressLine(shippingAddress);
      addrLines.forEach(function (line) {
        html += '<div>' + line + '</div>';
      });
      html += '</div></div>';
    }

    // Shipping method selector
    html += '<div class="finalize-section">';
    html += '<div class="finalize-section-title">Select Shipping Method</div>';
    html += '<div class="shipping-options">';
    shippingOptions.forEach(function (opt) {
      var isSelected = opt.id === selectedShippingId;
      html += '<label class="shipping-option' + (isSelected ? ' selected' : '') + '" data-shipping-id="' + opt.id + '">';
      html += '<input type="radio" name="kec-shipping" value="' + opt.id + '"' + (isSelected ? ' checked' : '') + ' style="display:none;">';
      html += '<div class="shipping-option-radio">' + (isSelected ? '<div class="shipping-option-radio-dot"></div>' : '') + '</div>';
      html += '<div class="shipping-option-content">';
      html += '<span class="shipping-option-name">' + opt.name + '</span>';
      html += '<span class="shipping-option-delivery">' + opt.delivery + '</span>';
      html += '</div>';
      html += '<span class="shipping-option-price">' + formatAmount(opt.price, currency) + '</span>';
      html += '</label>';
    });
    html += '</div></div>';

    // Order summary
    html += '<div class="finalize-section">';
    html += '<div class="finalize-section-title">Order Summary</div>';
    html += '<div class="order-summary">';
    baseLines.forEach(function (line) {
      html += '<div class="order-summary-row">';
      html += '<span class="order-summary-label">' + line.name + ' (x' + line.quantity + ')</span>';
      html += '<span class="order-summary-value">' + formatAmount(line.total_amount, currency) + '</span>';
      html += '</div>';
    });
    if (ship.price > 0) {
      html += '<div class="order-summary-row">';
      html += '<span class="order-summary-label">' + ship.name + '</span>';
      html += '<span class="order-summary-value">' + formatAmount(ship.price, currency) + '</span>';
      html += '</div>';
    }
    html += '<div class="order-summary-row order-summary-total">';
    html += '<span class="order-summary-label">Total</span>';
    html += '<span class="order-summary-value">' + formatAmount(baseAmount + ship.price, currency) + '</span>';
    html += '</div>';
    html += '</div></div>';

    // Payload preview
    html += '<div class="finalize-section">';
    html += '<div class="finalize-section-title">Payload for finalize()</div>';
    html += '<div class="result-json" id="payload-preview" style="max-height:200px;">' + ConsolePanel.syntaxHighlight(buildPayload()) + '</div>';
    html += '</div>';

    // Finalize button
    html += '<div style="margin-top:16px; text-align:center;">';
    html += '<button id="btn-finalize" class="btn btn-primary" style="font-size:14px; padding:12px 32px;">Finalize Order</button>';
    html += '</div>';

    resultDiv.innerHTML = html;

    // Attach shipping option click listeners
    var options = resultDiv.querySelectorAll('.shipping-option');
    for (var i = 0; i < options.length; i++) {
      options[i].addEventListener('click', function () {
        selectedShippingId = this.getAttribute('data-shipping-id');
        ConsolePanel.log('Shipping changed to: ' + getSelectedShipping().name + ' (' + formatAmount(getSelectedShipping().price, currency) + ')');
        renderFinalizeUI();
      });
    }

    // Attach finalize button listener
    document.getElementById('btn-finalize').addEventListener('click', function () {
      var finalPayload = buildPayload();
      ConsolePanel.logFrontendCall('Klarna.Payments.finalize()', { orderPayload: finalPayload });

      Klarna.Payments.finalize(
        {},
        finalPayload,
        function (result) {
          ConsolePanel.logFrontendResult('Klarna.Payments.finalize()', result);

          var resDiv = document.getElementById('preview-result');
          var h = '<div class="result-card">';

          if (result.approved) {
            h += '<h3>Finalization Successful</h3>';
            h += '<div class="result-row"><span class="result-key">authorization_token</span>';
            h += '<span class="result-value">' + (result.authorization_token || 'N/A') + '</span></div>';
            h += '<div class="result-row"><span class="result-key">session_id</span>';
            h += '<span class="result-value">' + (result.session_id || sessionId || 'N/A') + '</span></div>';

            if (result.collected_shipping_address) {
              h += '<div class="result-row"><span class="result-key">collected_shipping_address</span>';
              h += '<span class="result-value">&nbsp;</span></div>';
              h += '<div class="result-json">' + ConsolePanel.syntaxHighlight(result.collected_shipping_address) + '</div>';
            }

            ConsolePanel.logEvent('2-Step Finalize Complete', {
              authorization_token: result.authorization_token,
              session_id: result.session_id || sessionId,
            });

            sessionStorage.removeItem('kec_client_token');
            sessionStorage.removeItem('kec_session_id');
            sessionStorage.removeItem('kec_shipping_address');
            sessionStorage.removeItem('kec_order_payload');
          } else {
            h += '<h3 style="color:var(--red);">Finalization Failed</h3>';
            h += '<div class="result-json">' + ConsolePanel.syntaxHighlight(result) + '</div>';
          }

          h += '</div>';
          resDiv.innerHTML = h;
        }
      );
    });
  }

  // 1. Initialize Klarna Payments with the client_token from Step 1
  Klarna.Payments.init({
    client_token: clientToken,
  });

  // 2. Load the Klarna payment widget
  Klarna.Payments.load(
    {
      container: '#preview-target',
    },
    function (loadResult) {
      if (loadResult.show_form) {
        ConsolePanel.log('Klarna payment form loaded. Select shipping and click Finalize.');
        document.getElementById('preview-placeholder').style.display = 'none';
      } else {
        ConsolePanel.error('Payment form did not load.', loadResult);
      }
    }
  );

  // 3. Render the shipping selector, order summary, and finalize button
  renderFinalizeUI();
  ConsolePanel.logEvent('Order summary', {
    base_amount: formatAmount(baseAmount, currency),
    shipping: formatAmount(getSelectedShipping().price, currency),
    total: formatAmount(baseAmount + getSelectedShipping().price, currency),
  });
}
`;
