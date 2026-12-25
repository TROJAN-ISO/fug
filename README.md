# Fug

Local-first, zero-knowledge, cross-platform password manager.

> **Status: Phase 0 (scaffolding only).** Fug does not store, encrypt, or protect anything
> yet, and it has not been security reviewed. Do not use it for real credentials.

## Requirements

- Node.js 24 (`.nvmrc`; minimum 22.18) and pnpm 9.15.9 (`corepack enable`)
- Rust stable (1.85+) with Cargo
- Tauri v2 system dependencies for desktop work: https://v2.tauri.app/start/prerequisites/

## Getting started

```sh
nvm use
pnpm install
pnpm dev                                   # web app at http://localhost:3000
pnpm --filter @fug/desktop dev:desktop     # desktop shell (Tauri)
```

## Scripts

| Command           | What it does                                            |
| ----------------- | ------------------------------------------------------- |
| `pnpm dev`        | Run dev servers (Turborepo)                             |
| `pnpm build`      | Build all TypeScript packages and the web app           |
| `pnpm lint`       | ESLint across the workspace                             |
| `pnpm typecheck`  | `tsc --noEmit` across the workspace                     |
| `pnpm test`       | Run test tasks (none exist yet in Phase 0)              |
| `pnpm format`     | Prettier write (`format:check` to verify)               |
| `pnpm rust:check` | `cargo fmt --check`, `clippy -D warnings`, `cargo test` |
| `pnpm check`      | Everything above, as CI runs it                         |

## Layout

```text
apps/        web (Next.js PWA), desktop (Tauri), mobile (placeholder)
services/    api (future self-hosted sync, not implemented)
packages/    crypto-core, crypto-wasm (Rust); vault-core, shared-types, ui, config (TS)
infrastructure/  docker, scripts
docs/        architecture, threat model, security, cryptography, roadmap
tests/       security, integration, fixtures
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Threat model](docs/THREAT-MODEL.md)
- [Security](docs/SECURITY.md)
- [Cryptography (proposal)](docs/CRYPTOGRAPHY.md)
- [Roadmap](docs/ROADMAP.md)
