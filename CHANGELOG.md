# Changelog

## Unreleased

- Create send always sends an Idempotency-Key. Left empty, the node builds one from the execution, node and item, so Retry On Fail never prints a document twice.
- Errors show Papr's message, each field problem and the request ID, instead of only "Some fields are invalid." With Continue On Fail or the error output, the item has `error` and `details`, so it still goes to the error output.

## 0.1.2

- Create send: the recipient's 10 digit mobile is required and checked before calling Papr. Landlines are refused.
- Create send: the address is now structured. House, flat or office number, building or society, and street or area are required. Floor is optional. Address line 1 and 2 are removed, as the Papr API no longer accepts them.
- Node and credential icons use the Papr symbol (white "P." on Bluebonnet).

## 0.1.0

- Papr node: create, get, get many and cancel sends; get the balance.
- Papr Trigger: send delivered, send failed, send status changed (polling the events feed).
