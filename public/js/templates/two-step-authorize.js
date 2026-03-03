window.Templates = window.Templates || {};

window.Templates['2step-authorize'] = `
// ============================================================
// Klarna Express Checkout — 2-Step (Multi-Step) — Step 1: Authorize
// Official docs: https://docs.klarna.com/acquirer/klarna/express-checkout/integrate-express-checkout/integrate-multistep-express-checkout/
//
// Uses: Klarna.Payments.Buttons.init() + .load() + authorize()
// auto_finalize is set to FALSE — the customer will finalize later.
// The authorize() result will contain client_token + collected_shipping_address.
// Switch to the "2-Step: Finalize" tab after authorization to complete the flow.
// ============================================================

var orderPayload = {
  purchase_country: "IT",
  purchase_currency: "EUR",
  locale: "it-IT",
  order_amount: 5000,
  order_tax_amount: 0,
  order_lines: [
    {
      type: "physical",
      reference: "DEMO-001",
      name: "Demo Product",
      quantity: 1,
      unit_price: 5000,
      tax_rate: 0,
      total_amount: 5000,
      total_tax_amount: 0,
    },
  ],
};

// --- Initialize and load the Express Checkout button ---
Klarna.Payments.Buttons.init({
  client_id: '{{CLIENT_ID}}',
}).load(
  {
    container: '#preview-target',
    theme: 'default',
    shape: 'rect',
    locale: 'it-IT',
    on_click: function (authorize) {
      ConsolePanel.logFrontendCall('authorize()', {
        config: { auto_finalize: false, collect_shipping_address: true },
        orderPayload: orderPayload,
      });

      authorize(
        { auto_finalize: false, collect_shipping_address: true },
        orderPayload,
        function (result) {
          ConsolePanel.logFrontendResult('authorize()', result);

          if (result.approved || result.finalize_required) {
            // Store client_token and collected data for the finalize step
            sessionStorage.setItem('kec_client_token', result.client_token || '');
            sessionStorage.setItem('kec_session_id', result.session_id || '');
            sessionStorage.setItem('kec_shipping_address', JSON.stringify(result.collected_shipping_address || {}));
            sessionStorage.setItem('kec_order_payload', JSON.stringify(orderPayload));

            var resultDiv = document.getElementById('preview-result');
            var html = '<div class="result-card">';
            html += '<h3>Step 1 — Authorization (finalize_required: ' + result.finalize_required + ')</h3>';

            html += '<div class="result-row"><span class="result-key">client_token</span>';
            html += '<span class="result-value">' + (result.client_token || 'N/A') + '</span></div>';

            html += '<div class="result-row"><span class="result-key">session_id</span>';
            html += '<span class="result-value">' + (result.session_id || 'N/A') + '</span></div>';

            html += '<div class="result-row"><span class="result-key">finalize_required</span>';
            html += '<span class="result-value">' + result.finalize_required + '</span></div>';

            if (result.collected_shipping_address) {
              html += '<div class="result-row"><span class="result-key">collected_shipping_address</span>';
              html += '<span class="result-value">&nbsp;</span></div>';
              html += '<div class="result-json">' + ConsolePanel.syntaxHighlight(result.collected_shipping_address) + '</div>';
            }

            if (result.payment_method_categories) {
              html += '<div class="result-row"><span class="result-key">payment_method_categories</span>';
              html += '<span class="result-value">&nbsp;</span></div>';
              html += '<div class="result-json">' + ConsolePanel.syntaxHighlight(result.payment_method_categories) + '</div>';
            }

            html += '<div style="margin-top:16px; padding:12px; background:var(--bg-primary); border-radius:var(--radius); color:var(--yellow); font-size:12px;">';
            html += 'Data saved to sessionStorage. Switch to the <strong>"2-Step: Finalize"</strong> tab and click <strong>Run</strong> to complete the purchase.';
            html += '</div>';

            html += '</div>';
            resultDiv.innerHTML = html;

            ConsolePanel.logEvent('2-Step Authorize Complete — switch to Finalize tab', {
              client_token: result.client_token,
              session_id: result.session_id,
              finalize_required: result.finalize_required,
              collected_shipping_address: result.collected_shipping_address,
            });
          } else {
            ConsolePanel.error('Authorization denied.', result);
          }
        }
      );
    },
  },
  function load_callback(loadResult) {
    if (loadResult.show_button || loadResult.show_form) {
      ConsolePanel.log('Klarna Express button loaded (2-step authorize mode).', loadResult);
      document.getElementById('preview-placeholder').style.display = 'none';
    } else {
      ConsolePanel.error('Button did not load.', loadResult);
    }
  }
);
`;
