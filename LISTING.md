# n8n listing copy

Used for the npm package description, the README and the n8n Creator Portal submission.

## Name

Papr: Print and Deliver (package `n8n-nodes-papr`). The nodes keep the short name Papr and Papr Trigger on the canvas.

## Short description

Printed documents within 30 minutes, delivered anywhere in India.

## Long description

Printed documents within 30 minutes, delivered anywhere in India.

Send a document and an address. Papr prints it near the recipient and delivers it, with a delivery record: the delivery time and, where available, who received it and a photo. Every send has a tracking page. 30 minutes in covered areas. Elsewhere we confirm the delivery time when you send.

The Papr node sends documents from any workflow: an invoice from your accounting system, an offer letter from your HR tool, a notice from a form. The Papr Trigger starts a workflow when a document is delivered or fails, so you can write the delivery record back to your CRM, ledger or case file.

Pricing is ₹6 a page in black and white, ₹15 in colour, plus ₹28 a send, printing and delivery included. You pay from one company wallet, with no subscription and no minimum, and get a full refund if a send can't be delivered. Test API keys simulate delivery, so you can build and test a workflow without printing or paying.

## Use cases

- Send invoices and statements when they are issued in your accounting system, and mark them delivered when Papr confirms.
- Send offer and appointment letters from your HR or ATS tool, including to staff without email.
- Send demand and legal notices (alongside Speed Post where the law names it) from a form, a spreadsheet row or a case management system, and attach the delivery record to the case.
- Send agreements and loan documents that need a wet signature.
- Let an AI Agent send a document on request, using the Papr node as a tool.
- Alert a team in Slack or email when a delivery fails, with the reason.

## Categories

Communication, Productivity (set in the `.node.json` codex files).

## Icon

`papr.light.svg` and `papr.dark.svg` in `nodes/Papr`, `nodes/PaprTrigger` and `credentials` (Papr symbol: white "P." on Bluebonnet, the same file for light and dark themes). Source: `btrdotgroup/papr` `docs/brand/assets/papr-symbol.svg`.
