# CLAUDE.md

Fug is a local-first, zero-knowledge password manager. Monorepo: pnpm workspaces + Turborepo
(TypeScript) and a Cargo workspace (Rust). Read `docs/` before changing anything
security-relevant.

## Current phase

**Phase 0 complete (scaffolding).** Next is Phase 1 (crypto engine), which starts only after
`docs/CRYPTOGRAPHY.md` is reviewed. Do not implement work from a later phase than the one
you were asked for. Check `docs/ROADMAP.md`.

## Commands

```sh
nvm use                 # Node 24 (.nvmrc). Node < 22.18 fails ESLint's deps.
pnpm install
pnpm check              # format:check + lint + typecheck + build + rust:check (what CI runs)
pnpm build | lint | typecheck | test
pnpm rust:check         # cargo fmt --check, clippy -D warnings, cargo test
pnpm --filter @fug/web dev
pnpm --filter @fug/desktop dev:desktop
```

Run `pnpm check` before declaring any task done.

## Layout

- `apps/web` Next.js 16 (App Router, Tailwind v4, PWA manifest)
- `apps/desktop` Tauri v2; Rust in `src-tauri`, placeholder frontend in `static/`
- `packages/crypto-core`, `packages/crypto-wasm`: Rust crates `fug-crypto-core`, `fug-crypto-wasm`
- `packages/vault-core`, `shared-types`, `ui`: TS libraries built with `tsc` to `dist/`
- `packages/config`: shared tsconfig (`base`, `library`, `nextjs`) and ESLint flat config
- npm packages are named `@fug/*`; crates `fug-*`

## Security rules (mandatory)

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

Also:

- Never implement cryptographic primitives. Compose audited libraries in `fug-crypto-core` only.
- Do not change the crypto design without updating `docs/CRYPTOGRAPHY.md` first and flagging
  it for review.
- Tauri capabilities start empty. Add a permission only with a comment explaining why.
- Never commit vault files, `.env*` files (except `.env.example`), or real credentials.

## Conventions

- Strict TypeScript (see `packages/config/tsconfig/base.json`); no `any` in security code.
- ESLint forbids `console`, `eval`, `new Function`. Rust forbids `unsafe` and print macros.
- Pin exact dependency versions; commit lockfiles; justify every new dependency.
  TypeScript stays on 6.0.x and ESLint on 9.x until typescript-eslint and
  eslint-config-next support newer majors.
- Keep domain logic (`vault-core`) separate from infrastructure (storage, IPC, HTTP).
- Security-sensitive code gets tests (unit tests next to code, cross-package in `tests/`).
