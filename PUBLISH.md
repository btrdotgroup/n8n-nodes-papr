# Publishing

`n8n-nodes-papr` is published to npm from GitHub Actions with npm provenance. n8n only verifies community nodes published this way, so never publish from a laptop.

## How a release works

1. On `main`, with Node 22: `npm ci --ignore-scripts && npm run lint && npm test`.
2. Bump `version` in `package.json` and `package-lock.json` (`npm version patch --no-git-tag-version`), add an entry to `CHANGELOG.md` and the README version history, commit and push.
3. Tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. `.github/workflows/publish.yml` checks the tag matches `package.json`, lints, tests, builds and runs `npm publish --provenance --access public`.

`npm run release` (release-it via `n8n-node release`) does steps 2 and 3 interactively and also creates a GitHub release. It tags `vX.Y.Z`.

## npm auth

- Trusted publishing (OIDC): the package on npmjs.com trusts GitHub Actions, repo `btrdotgroup/n8n-nodes-papr`, workflow `publish.yml`. No token is stored in GitHub.
- Fallback: an npm granular token with publish rights saved as the `NPM_TOKEN` repository secret. The workflow uses it when it is set. Remove it once trusted publishing works.

The npm package belongs to the `better-devv` npm account (Better, Jalan Technology Consulting Pvt. Ltd.).

## After a release

```sh
npx @n8n/scan-community-package n8n-nodes-papr    # the same scan n8n runs during review
```

## n8n verification checklist

From https://docs.n8n.io/integrations/creating-nodes/deploy/submit-community-nodes/ and the verification guidelines.

- [x] Package name starts with `n8n-nodes-` and has the `n8n-community-node-package` keyword.
- [x] Built with the n8n node starter conventions (`@n8n/node-cli`, `n8n` block in `package.json`, `strict: true`).
- [x] `n8n-node lint` passes with no errors or warnings.
- [x] No runtime dependencies. Only `n8n-workflow` as a peer dependency.
- [x] No environment variables, file system access or global state. HTTP only through `this.helpers`.
- [x] Credentials mark the key as a password field and have a test request.
- [x] Errors use `NodeApiError` and `NodeOperationError`; `continueOnFail` is supported.
- [x] Light and dark icons; codex categories from the allowed list.
- [x] README with operations, credentials, compatibility and usage.
- [x] MIT license.
- [x] Public source repo.
- [x] Published from GitHub Actions with npm provenance (0.1.0, 0.1.1 and 0.1.2 all carry SLSA provenance).
- [x] `npx @n8n/scan-community-package n8n-nodes-papr` passes on 0.1.2 (run 25 Dec 2026, needs Node 24).
- [ ] Submitted in the n8n Creator Portal (https://creators.n8n.io/nodes) with a Papr test key for the reviewer. Listing copy is in `LISTING.md`.
