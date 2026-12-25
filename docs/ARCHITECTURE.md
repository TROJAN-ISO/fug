# Architecture

> Status: Phase 0. This document describes the **target** architecture. Only the repository
> scaffolding exists today; see [ROADMAP.md](./ROADMAP.md) for what is implemented.

## 1. Goals

Fug is a local-first, zero-knowledge password manager:

- Vault data is created, encrypted, decrypted and stored on the user's device.
- Core functionality works offline and does not depend on any third-party cloud service.
- Only the user can derive the keys that decrypt their vault. No component outside the
  client (including a future sync server) ever receives plaintext or key material.
- The same cryptographic engine runs on every platform, so there is one implementation to
  review and test.

## 2. System overview

```text
┌──────────────────────────── User device ─────────────────────────────┐
│                                                                       │
│  apps/web (Next.js PWA)               apps/desktop (Tauri)            │
│  ┌───────────────────────┐            ┌──────────────────────────┐    │
│  │ UI (@fug/ui)          │            │ Webview UI (@fug/ui)     │    │
│  │ App state (Zustand)   │            │        │ IPC (allowlist) │    │
│  │   no key material     │            │        ▼                 │    │
│  │ @fug/vault-core (TS)  │            │ Rust core                │    │
│  │        │              │            │  fug-crypto-core         │    │
│  │        ▼              │            │  vault storage (SQLx)    │    │
│  │ @fug/crypto-wasm      │            │        │                 │    │
│  │  (fug-crypto-core     │            │        ▼                 │    │
│  │   compiled to WASM)   │            │ SQLite (encrypted rows)  │    │
│  │        │              │            └──────────────────────────┘    │
│  │        ▼              │                                            │
│  │ IndexedDB / OPFS      │                                            │
│  │ (ciphertext only)     │                                            │
│  └───────────────────────┘                                            │
└───────────────────────────────────────────────────────────────────────┘
                  │  ciphertext only (future, optional, self-hosted)
                  ▼
        services/api (NestJS + PostgreSQL + Prisma): not implemented
```

The browser storage choice for the web app (IndexedDB vs. SQLite-on-OPFS via WASM) is an
open decision for Phase 2.

## 3. Application boundaries

| Unit                    | Kind        | Responsibility                                                      | Trust level                                |
| ----------------------- | ----------- | ------------------------------------------------------------------- | ------------------------------------------ |
| `apps/web`              | Next.js PWA | UI, offline shell, browser-side vault via WASM                      | Runs in a hostile environment (browser)    |
| `apps/desktop`          | Tauri       | Native shell; Rust process owns crypto and storage                  | Webview is untrusted; Rust side is trusted |
| `apps/mobile`           | TBD         | Placeholder; stack not chosen                                       | n/a                                        |
| `services/api`          | NestJS      | Future optional sync of **ciphertext** blobs                        | Untrusted by design (zero-knowledge)       |
| `packages/crypto-core`  | Rust crate  | Key derivation, encryption, randomness, zeroization (composes libs) | Highest scrutiny                           |
| `packages/crypto-wasm`  | Rust crate  | WASM bindings over `crypto-core`; exposes opaque handles, not keys  | Highest scrutiny                           |
| `packages/vault-core`   | TS package  | Vault domain: records, schema, versioning, validation, policies     | Never sees raw keys                        |
| `packages/shared-types` | TS package  | Types shared by apps and packages                                   | No runtime logic                           |
| `packages/ui`           | TS package  | Shared React components (shadcn/ui)                                 | Presentation only                          |
| `packages/config`       | TS package  | Shared tsconfig and ESLint config                                   | Build-time only                            |

Rules:

1. Cryptography lives only in `crypto-core`. Everything else calls it; nothing reimplements it.
2. UI and app state never hold key material. They hold opaque session handles.
3. Domain logic (`vault-core`) is separate from infrastructure (storage adapters, IPC, HTTP).
4. The desktop webview is treated like a browser: every IPC command is explicitly allowlisted
   via Tauri capabilities, validated, and authorized on the Rust side.

## 4. Data flow (target)

**Unlock**

1. User enters master password in the UI.
2. The password is passed directly to the crypto engine (WASM or Tauri IPC) and is not
   stored in app state, logs, or storage.
3. The engine derives a key with Argon2id using the vault's stored salt and parameters,
   unwraps the vault key, and returns an opaque handle.
4. The password buffer is zeroized as soon as derivation finishes.

**Read / write a record**

1. UI asks `vault-core` for a record → `vault-core` asks the engine to decrypt the stored
   ciphertext using the session handle.
2. Writes go the other way: `vault-core` validates and serializes, the engine encrypts with a
   fresh nonce and authenticated associated data, storage persists ciphertext only.

**Lock**

Session handle is dropped, key material in the engine is zeroized, decrypted records are
cleared from UI state. Locking also happens on idle timeout and (desktop) on OS lock/sleep.

Details of keys, nonces and associated data: [CRYPTOGRAPHY.md](./CRYPTOGRAPHY.md).

## 5. Local-first design

- The device is the source of truth. There is no account and no server in the core flow.
- All features (create, search, edit, generate passwords, export) work offline.
- Sync, when added, is an optional transport for encrypted blobs to a server the user
  controls. Conflict resolution happens on the client, which is the only place plaintext
  exists.
- Backups are encrypted vault files; they are as safe as the master password protecting them.
- Local does not mean safe. A compromised device can defeat any local-first design; see
  [THREAT-MODEL.md](./THREAT-MODEL.md).

## 6. Repository layout

```text
apps/         web, desktop, mobile
services/     api (future sync backend)
packages/     crypto-core, crypto-wasm (Rust); vault-core, shared-types, ui, config (TS)
infrastructure/ docker, scripts
docs/         this documentation
tests/        security, integration, fixtures (cross-package suites)
```

Tooling: pnpm workspaces + Turborepo for TypeScript; a Cargo workspace (root `Cargo.toml`)
for Rust. Package names follow `@fug/*` (npm) and `fug-*` (crates).

## 7. Architectural decisions

| #   | Decision                                                           | Status   |
| --- | ------------------------------------------------------------------ | -------- |
| 1   | Single Rust crypto engine shared by web (WASM) and desktop         | Accepted |
| 2   | Tauri v2 with an empty-by-default capability set                   | Accepted |
| 3   | TypeScript pinned to 6.0.x (typescript-eslint does not support 7)  | Accepted |
| 4   | ESLint 9 (eslint-config-next plugins do not support ESLint 10 yet) | Accepted |
| 5   | Web storage backend (IndexedDB vs. SQLite/OPFS)                    | Open     |
| 6   | Desktop frontend: reuse `apps/web` static export or separate UI    | Open     |
| 7   | Mobile stack                                                       | Open     |
