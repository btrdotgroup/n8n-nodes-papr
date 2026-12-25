# n8n-nodes-papr

This is an n8n community node package. It lets you send documents with Papr from n8n workflows.

Papr: Print and Deliver. Printed documents within 30 minutes, delivered anywhere in India.

Businesses send invoices and statements, demand and legal notices, offer and appointment letters, and agreements that need a wet signature. Papr prints each document near the recipient and delivers it, with a tracking page and a delivery record. 30 minutes in covered areas. Elsewhere we confirm the delivery time when you send.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Compatibility](#compatibility) · [Usage](#usage) · [Development](#development) · [Resources](#resources)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and install `n8n-nodes-papr`.

## Operations

**Papr** (action node)

| Resource | Operation | API call |
| --- | --- | --- |
| Send | Create: print a document near the recipient and deliver it (the file is a PDF, from binary data or a URL) | `POST /v1/sends` (multipart) |
| Send | Get: status, tracking and delivery record by PP- code | `GET /v1/sends/{code}` |
| Send | Get Many: newest first, filter by status, text or needs attention, with Return All or Limit | `GET /v1/sends` |
| Send | Cancel: cancel a send that has not been printed, with a full refund | `POST /v1/sends/{code}/cancel` |
| Balance | Get: the wallet balance available for sends | `GET /v1/balance` |

The node is marked `usableAsTool`, so an AI Agent can call it.

**Papr Trigger** (polling trigger)

- Send Delivered
- Send Failed
- Send Status Changed (printing, delivered, failed, cancelled)

The trigger polls `GET /v1/events` on the schedule you set and emits each event once, oldest first. Each item is the send as Papr returns it, plus `event_id`, `event_type` and `event_created_at`.

## Credentials

Create an API key in Papr at https://withpapr.com/app/developers and paste it into the **Papr API** credential. n8n checks it by reading your balance.

- `papr_test_...` keys never print or charge. A simulator moves test sends to delivered in about a minute and the trigger fires, so you can build a workflow end to end for free.
- `papr_live_...` keys print and charge your wallet.

Every request sends `Papr-Version: 2026-12-01`, so responses keep the same shape when Papr ships a new API version.

## Compatibility

Built with `@n8n/node-cli` 1.6.5 against `n8n-workflow` 3.x. Requires n8n 1.x or later with community nodes enabled. No runtime dependencies.

## Usage

- **From a file.** Put the PDF in a binary field (for example from Google Drive, an email attachment or an HTTP Request node) and keep File Source on Binary Data.
- **From a link.** Set File Source to URL. The node downloads the PDF without your Papr key and uploads it to Papr.
- PDFs up to 4 MB. The node checks the file is a PDF before charging anything.
- Set **Idempotency Key** (for example the invoice number) so a retried workflow returns the first send instead of printing twice.

Why polling, not webhooks: Papr has webhooks, but today only an account owner in the dashboard can create a webhook endpoint, so a node cannot register one with an API key. When API keys can manage webhook endpoints, a webhook-based trigger can replace polling without changing the output shape.

## Development

```sh
# Node 22
npm ci --ignore-scripts      # skips a native build in a dev-only dependency; .npmrc sets legacy-peer-deps
npm run lint                 # n8n community node linter
npm test                     # builds, then runs node:test against dist/
npm run dev                  # runs n8n with this node at http://localhost:5678 (needs Docker or Podman)
```

Tests call the compiled nodes with a fake n8n context and fake HTTP helpers, so they never touch the network.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Papr n8n guide](https://withpapr.com/docs/integrations/n8n)
- [Papr API documentation](https://withpapr.com/docs/api)
- Support: developer@btr.group

## Releasing

Releases are published to npm from GitHub Actions with npm provenance, which n8n requires for verified community nodes. See [PUBLISH.md](PUBLISH.md).

## Version history

- 0.1.2: Recipient mobile required on create send, structured address, and the Papr symbol as the node and credential icon.
- 0.1.0: Papr node (send create, get, get many, cancel; balance get) and Papr Trigger (polling).
