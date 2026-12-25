# Changelog

## Unreleased

- Create send: the recipient's 10 digit mobile is required and checked before calling Papr. Landlines are refused.
- Create send: the address is now structured. House, flat or office number, building or society, and street or area are required. Floor is optional. Address line 1 and 2 are removed, as the Papr API no longer accepts them.
- Node and credential icons use the Papr symbol (white "P." on Bluebonnet).

## 0.1.0

- Papr node: create, get, get many and cancel sends; get the balance.
- Papr Trigger: send delivered, send failed, send status changed (polling the events feed).
