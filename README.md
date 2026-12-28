# n8n-nodes-papr

The Papr node for n8n. Send a document on paper from any n8n workflow. Papr ([withpapr.com](https://withpapr.com/?utm_source=n8n&utm_medium=listing)) prints and delivers it anywhere in India in 30 minutes.

Skip the printing, packing and courier. Use it for invoices and statements, notices, offer letters and agreements that need a wet signature. The Papr Trigger starts a workflow when a document is delivered or fails, so you can write the result back to your CRM, ledger or case file.

![The Papr node creating a send in n8n](.github/images/papr-node-create-send.png)

[Install](#install) · [Credentials](#credentials) · [Operations](#operations) · [Test mode](#test-mode) · [Idempotency](#idempotency) · [Pricing and delivery](#pricing-and-delivery) · [Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Support](#support)

## Install

On self-hosted n8n, as an instance owner or admin:

1. Open **Settings > Community nodes**.
2. Click **Install a community node**.
3. Enter `n8n-nodes-papr`, tick the box to confirm you understand the risks of community code, and click **Install**.
4. Search for **Papr** in the nodes panel.

n8n's guide: [Install community nodes from the n8n UI](https://docs.n8n.io/integrations/community-nodes/installation/gui-install/). For queue mode or Docker without UI installs, see [manual installation](https://docs.n8n.io/integrations/community-nodes/installation/manual-install/).

The package is not yet verified by n8n, so it is not available on n8n Cloud until verification is complete.

## Credentials

1. Sign up at [withpapr.com](https://withpapr.com/signup?utm_source=n8n&utm_medium=listing) and open **Developers** ([withpapr.com/app/developers](https://withpapr.com/app/developers)).
2. Create an API key. Start with a test key (`papr_test_...`).
3. In n8n, add a **Papr API** credential and paste the key.

n8n tests the credential by reading your wallet balance. A wrong or revoked key fails the test, and any node using it stops with "This API key is invalid, revoked or expired." To disconnect, delete the credential in n8n or revoke the key in Papr; nodes using a revoked key stop with the same error.

Every request sends `Papr-Version: 2026-12-01`, so responses keep the same shape when Papr ships a new API version.

## Operations

**Papr** (action node, also usable as an AI Agent tool)

| Resource | Operation | What it does |
| --- | --- | --- |
| Send | Create | Print a document and deliver it to the recipient. The document comes from a binary field or a public https link, up to 4 MB. |
| Send | Get | Status, tracking link and delivery record, by PP- code. |
| Send | Get Many | Newest first. Filter by status, text or needs attention. Return All or Limit. |
| Send | Cancel | Cancel a send that has not been printed, with a full refund. |
| Balance | Get | The wallet balance available for sends. |

Amounts: Papr returns money as whole paise (`available_paise: 861800` is ₹8,618). Next to every `*_paise` field the node adds `*_rupees` (8618) and `*_formatted` (₹8,618.00), in the Papr node and the Papr Trigger, so an AI agent or a later node does not read paise as rupees. The paise fields stay as they were.

Create needs the recipient's name, their own 10 digit Indian mobile number, house or office number, building, street or area, city, state and PIN code. The mobile number is required on every send and is used only to reach the recipient for delivery. Landlines are refused. The node checks these fields, and that the file is a PDF, before calling Papr, so a bad row fails without a charge.

**Papr Trigger** (polling)

- Send Delivered
- Send Failed
- Send Status Changed (printing, delivered, failed, cancelled)

The trigger polls Papr's events feed on the schedule you set and emits each event once, oldest first. Each item is the send as Papr returns it, plus `event_id`, `event_type` and `event_created_at`. The first poll after activation only records where to start.

Errors show Papr's message, the field problems and a request ID, for example "Some fields are invalid. Pick a state. Request ID req_...". With **On Error: Continue (using error output)**, failed items go to the error output with `error` and `details`.

## Test mode

Test keys (`papr_test_...`) never print and never charge. A simulator moves each test send to delivered in about a minute, and the Papr Trigger fires, so you can build and check a whole workflow for free. Switch the credential to a live key (`papr_live_...`) when you are ready. Live sends print and charge your wallet.

## Idempotency

Create send always sends an `Idempotency-Key` header. Papr keeps a key for 24 hours and returns the first send for a repeated key instead of printing again.

- Set **Additional Fields > Idempotency Key** to something unique to the document, such as `{{ 'invoice-' + $json.invoice_number }}`. Then a re-run workflow, a duplicate webhook or a re-read spreadsheet row returns the same send code.
- Left empty, the node uses the execution ID, node and item index. That makes **Retry On Fail** safe, but a new execution of the same document creates a new send. Set your own key for anything that can be triggered twice.

## Pricing and delivery

A 1 page send costs ₹44, including GST. No subscription. You pay from a prepaid wallet. Current prices: [withpapr.com](https://withpapr.com/?utm_source=n8n&utm_medium=listing).

Delivery time depends on the address: 30 minutes in express PIN codes, one business day in other covered areas. If we cannot deliver, you get a full refund.

Papr is not a courier or postal service. The delivery record is not proof of legal service.

## Example workflows

- Webhook to Papr: any app POSTs a document link and address; the workflow checks the fields, sends with Papr and replies with the send code. Idempotency key `papr-webhook-<reference>`.
- Google Sheets row to Papr: each new row is sent and the send code and tracking link are written back. Idempotency key `papr-sheet-<reference>`.
- Papr Trigger to Slack and email: post deliveries to Slack, email failures to your operations inbox.

Importable JSON: [btrdotgroup/papr-integrations, listings/assets/n8n](https://github.com/btrdotgroup/papr-integrations/tree/main/listings/assets/n8n).

![Webhook to Papr example workflow](.github/images/template-webhook-send.png)

## Compatibility

Built with `@n8n/node-cli` 1.6.5 against `n8n-workflow` 3.x. Tested on n8n 3.7.6. Requires community nodes to be enabled. No runtime dependencies. Published from GitHub Actions with npm provenance.

## Support

- Papr n8n guide: [withpapr.com/docs/integrations/n8n](https://withpapr.com/docs/integrations/n8n?utm_source=n8n&utm_medium=listing)
- API reference: [withpapr.com/docs/api](https://withpapr.com/docs/api?utm_source=n8n&utm_medium=listing)
- Email: hello@withpapr.com
- Bugs and feature requests: [GitHub issues](https://github.com/btrdotgroup/n8n-nodes-papr/issues)
- [Privacy](https://withpapr.com/privacy) · [Terms](https://withpapr.com/terms)

Papr is a product of Better (Jalan Technology Consulting Pvt Ltd).

## Development

```sh
# Node 22
npm ci --ignore-scripts      # skips a native build in a dev-only dependency; .npmrc sets legacy-peer-deps
npm run lint                 # n8n community node linter
npm test                     # builds, then runs node:test against dist/
npm run dev                  # runs n8n with this node at http://localhost:5678
```

Tests call the compiled nodes with a fake n8n context and fake HTTP helpers, so they never touch the network.

Why polling, not webhooks: Papr has webhooks, but today only an account owner in the dashboard can create a webhook endpoint, so a node cannot register one with an API key. When API keys can manage webhook endpoints, a webhook-based trigger can replace polling without changing the output shape.

Releases are published to npm from GitHub Actions with npm provenance. See [PUBLISH.md](PUBLISH.md).

## Version history

- 0.1.4: Every `*_paise` amount also comes as `*_rupees` and `*_formatted`, and the tool descriptions say amounts are in paise.
- 0.1.3: Create send always sends an idempotency key, errors show Papr's field messages and request ID, and a new README.
- 0.1.2: Recipient mobile required on create send, structured address, and the Papr symbol as the node and credential icon.
- 0.1.0: Papr node (send create, get, get many, cancel; balance get) and Papr Trigger (polling).
