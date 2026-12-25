# Roadmap

Legend: **Done** = implemented and verified in this repository. **Planned** = not implemented.

## Phase 0: Repository scaffolding (Done)

- [x] pnpm workspaces + Turborepo; Cargo workspace for Rust crates
- [x] Shared strict TypeScript config and ESLint config (`@fug/config`); Prettier
- [x] Next.js web app shell with Tailwind CSS and a PWA manifest (no service worker)
- [x] Tauri v2 desktop shell with empty capability set and strict CSP (placeholder page)
- [x] Empty package shells: `crypto-core`, `crypto-wasm`, `vault-core`, `shared-types`, `ui`
- [x] Placeholders: `apps/mobile`, `services/api`, `infrastructure/`, `tests/`
- [x] CI workflow (format, lint, typecheck, build, Rust fmt/clippy/test)
- [x] Docs: architecture, threat model, security, cryptography proposal, roadmap

Nothing in Phase 0 stores, encrypts, or authenticates anything.

## Phase 1: Cryptographic engine (Planned)

- Review and finalize [CRYPTOGRAPHY.md](./CRYPTOGRAPHY.md)
- `fug-crypto-core`: Argon2id KDF, XChaCha20-Poly1305 AEAD, CSPRNG, key wrapping, zeroizing
  secret types; known-answer and property tests
- `fug-crypto-wasm`: wasm-bindgen bindings with opaque key handles; `@fug/crypto-wasm` npm
  package built by wasm-pack
- `cargo audit` / `cargo deny` in CI; Argon2id parameter benchmarks

## Phase 2: Vault core and storage (Planned)

- Vault header and record schema, versioned (`@fug/shared-types`, `@fug/vault-core`)
- Desktop storage: SQLite via SQLx, ciphertext only
- Web storage backend decision and adapter
- Encrypted backup/export format; integration tests in `tests/integration`

## Phase 3: Web app (Planned)

- Vault create / unlock / lock flows, auto-lock, clipboard clearing
- shadcn/ui components in `@fug/ui`; Zustand stores holding no key material
- Nonce-based CSP, Trusted Types, offline service worker that never caches vault data
- Security test suite in `tests/security` (XSS, storage inspection, secret-in-logs checks)

## Phase 4: Desktop app (Planned)

- Rust-side vault engine behind allowlisted, validated IPC commands
- Lock on OS sleep / screen lock; optional OS keychain unlock (after threat review)
- Signed builds for macOS, Windows, Linux

## Phase 5: Usability and data portability (Planned)

- Password generator, search, import from common managers, guarded plaintext export
- Recovery key and emergency kit

## Phase 6: Independent review (Planned)

- External security audit of crypto engine and key lifecycle
- Public vulnerability disclosure policy
- Only after this phase may the project describe itself as fit for real credentials

## Future (Planned, unscheduled)

- Optional self-hosted sync: `services/api` (NestJS, PostgreSQL, Prisma), ciphertext only,
  rollback/integrity protection
- Mobile app (stack to be chosen)
- Browser extension for autofill (needs its own threat model)
- Reproducible builds and SBOMs
