window.Templates = window.Templates || {};

window.Templates['1step'] = `
// ============================================================
// Klarna Express Checkout — 1-Step (One-Step) Flow
// Official docs: https://docs.klarna.com/acquirer/klarna/express-checkout/integrate-express-checkout/integrate-one-step-express-checkout/
//
// Uses: Klarna.Payments.Buttons.init() + .load() + authorize()
// The Klarna Payments library (kp/lib/v1/api.js) is loaded on this page.
// Edit the orderPayload below, then click "Run" to render the button.
// ============================================================

// Order payload — same format as Klarna Payments session body
// See: https://docs.klarna.com/api/payments/#operation/createCreditSession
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
    shape: 'pill',
    locale: 'it-IT',
    on_click: function (authorize) {
      ConsolePanel.logFrontendCall('authorize()', {
        config: { auto_finalize: true, collect_shipping_address: true },
        orderPayload: orderPayload,
      });

      authorize(
        { auto_finalize: true, collect_shipping_address: true },
        orderPayload,
        function (result) {
          ConsolePanel.logFrontendResult('authorize()', result);

          if (result.approved) {
            // Display results in the preview panel
            var resultDiv = document.getElementById('preview-result');
            var html = '<div class="result-card">';
            html += '<h3>Authorization Successful</h3>';

            html += '<div class="result-row"><span class="result-key">authorization_token</span>';
            html += '<span class="result-value">' + (result.authorization_token || 'N/A') + '</span></div>';

            html += '<div class="result-row"><span class="result-key">session_id</span>';
            html += '<span class="result-value">' + (result.session_id || 'N/A') + '</span></div>';

            html += '<div class="result-row"><span class="result-key">show_form</span>';
            html += '<span class="result-value">' + result.show_form + '</span></div>';

            html += '<div class="result-row"><span class="result-key">finalize_required</span>';
            html += '<span class="result-value">' + result.finalize_required + '</span></div>';

            if (result.collected_shipping_address) {
              html += '<div class="result-row"><span class="result-key">collected_shipping_address</span>';
              html += '<span class="result-value">&nbsp;</span></div>';
              html += '<div class="result-json">' + ConsolePanel.syntaxHighlight(result.collected_shipping_address) + '</div>';
            }

            html += '</div>';
            resultDiv.innerHTML = html;

            ConsolePanel.logEvent('1-Step Complete', {
              authorization_token: result.authorization_token,
              session_id: result.session_id,
              collected_shipping_address: result.collected_shipping_address,
            });
          } else if (result.show_form) {
            ConsolePanel.warn('Authorization not approved but show_form=true — user may need to retry.');
          } else {
            ConsolePanel.error('Authorization denied.', result);
          }
        }
      );
    },
  },
  function load_callback(loadResult) {
    if (loadResult.show_button || loadResult.show_form) {
      ConsolePanel.log('Klarna Express button loaded successfully.', loadResult);
      document.getElementById('preview-placeholder').style.display = 'none';
    } else {
      ConsolePanel.error('Button did not load.', loadResult);
    }
  }
);
`;
