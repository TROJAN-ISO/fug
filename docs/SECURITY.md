# Security

> Fug has **not** been security tested or independently reviewed. It is not ready to protect
> real credentials. No part of this project may claim otherwise until an external audit is
> complete (see [ROADMAP.md](./ROADMAP.md)).

## 1. Security principles

1. **Zero knowledge.** Only the user can derive vault keys. No server, log, or developer
   can read vault contents.
2. **Client-side cryptography.** Encryption and decryption happen only on the user's device.
3. **Minimal plaintext lifetime.** Plaintext and keys exist in memory only while needed and
   are zeroized afterwards.
4. **Defense in depth.** Each layer assumes the one around it may fail.
5. **Least privilege.** Every component, IPC command, and dependency gets the minimum access
   it needs.
6. **No home-made cryptography.** Only established, maintained, reviewed libraries.
7. **Honest claims.** Document limitations. Never call the product "secure" without testing
   and independent review.

## 2. Zero-trust principles

- Local is not trusted by default. `localhost`, loopback ports, the Tauri webview, and browser
  storage are all treated as potentially hostile.
- Every operation is validated and authorized at the boundary where it executes (Rust side
  for desktop IPC, crypto engine for key use, API for future sync), not only in the UI.
- The future sync server is untrusted: it stores ciphertext and must not be able to decrypt,
  tamper undetectably, or roll back vault state without the client noticing.
- No implicit trust between packages: `vault-core` and UI receive opaque key handles, never
  raw keys.

## 3. Mandatory project rules

1. Never store master passwords.
2. Never persist plaintext credentials.
3. Never log passwords, encryption keys, or authentication secrets.
4. Never expose encryption keys through frontend state or browser `localStorage`.
5. Do not trust localhost connections automatically.
6. Validate and authorize all application operations.
7. Follow least-privilege principles.
8. Keep encryption and decryption on the client.
9. Design explicit key lifecycle and recovery mechanisms.
10. Never claim the application is secure without appropriate testing and independent review.

## 4. Secure development requirements

**Code**

- Strict TypeScript; no `any` escapes in security-relevant code.
- `no-console`, `no-eval`, `no-implied-eval`, `no-new-func` are lint errors.
- Rust: `unsafe_code = "forbid"` workspace-wide; clippy with `-D warnings`; `dbg!`,
  `println!`, `eprintln!` denied.
- Secrets in Rust use zeroizing wrapper types; secret types do not implement `Debug`/`Display`
  in a way that prints contents.
- Security-sensitive code (crypto, key lifecycle, IPC handlers, import/export) is isolated,
  unit-tested, and covered by tests in `tests/security`.

**Review**

- Any change to `packages/crypto-*`, key handling, IPC capabilities, CSP, or storage format
  needs a second reviewer and an update to the relevant doc.
- Cryptographic design changes require a written rationale in
  [CRYPTOGRAPHY.md](./CRYPTOGRAPHY.md) before code.

**Dependencies**

- Exact versions in `package.json`; lockfiles committed; `pnpm install --frozen-lockfile` in CI.
- Dependency install scripts are disabled (`.npmrc: ignore-scripts=true`).
- New dependencies are justified in the PR description. Prefer the standard library.
- GitHub Actions pinned to full commit SHAs; workflows default to `contents: read`.
- Planned: `cargo audit`/`cargo deny`, `pnpm audit`, Dependabot/Renovate with review.

**Web hardening (planned for Phase 3, before any vault data reaches the web app)**

- Nonce-based Content-Security-Policy without `unsafe-inline`/`unsafe-eval`.
- Trusted Types where supported.
- Service worker must never cache decrypted data or API responses containing vault data.
- Current baseline headers (already set): `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.

**Desktop hardening**

- Tauri capabilities start empty; each permission is added deliberately with a comment.
- Strict CSP set in `tauri.conf.json`.
- No remote content is loaded in the webview.

## 5. Secret handling

| Secret                  | Where it may exist                           | Where it must never exist                     |
| ----------------------- | -------------------------------------------- | --------------------------------------------- |
| Master password         | Input field → crypto engine, then zeroized   | Storage, logs, app state, URLs, analytics     |
| Derived / vault keys    | Crypto engine memory (Rust/WASM), zeroized   | JS state, `localStorage`, IndexedDB, disk     |
| Decrypted records       | UI memory while unlocked and displayed       | Disk, logs, service-worker cache, crash dumps |
| Developer secrets (env) | Local `.env.local` (git-ignored), CI secrets | Git, `NEXT_PUBLIC_*` variables, client bundle |

- `.env*` files are git-ignored except `.env.example`, which holds no real values.
- Vault files (`*.db`, `*.sqlite`, `*.fugvault`) are git-ignored, even test vaults; fixtures
  are generated by tests with throwaway passwords.
- Error messages and telemetry (if ever added, opt-in only) must not include record content.

## 6. Authentication and authorization boundaries

| Boundary                   | Authentication                                                                         | Authorization                                                 |
| -------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| User → local vault         | Master password via Argon2id (proof = successful AEAD decryption)                      | Unlocked session handle, scoped to one vault, expires on lock |
| Webview → Tauri Rust core  | None implicit; Tauri IPC origin checks                                                 | Capability allowlist + per-command validation                 |
| Web UI → WASM engine       | Same-origin only                                                                       | Engine requires a valid session handle per call               |
| Client → sync API (future) | Separate account credential, never the master password or a key derived for encryption | Server authorizes per-user blob access; never sees plaintext  |

Unlocking the vault is not "logging in". There is no server-side authentication in the core
product. Sync authentication, when designed, must be independent from vault encryption keys.

## 7. Reporting vulnerabilities

Until a disclosure policy is published, report suspected vulnerabilities privately to the
maintainers (do not open a public issue).
