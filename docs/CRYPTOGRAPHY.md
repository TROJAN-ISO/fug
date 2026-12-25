# Cryptography

> Status: **Proposal, not final.** Nothing here is implemented. Every decision below must be
> reviewed (ideally by an external cryptographer) before Phase 1 code is merged. Items marked
> _Open_ are unresolved.

## 1. Primitives and libraries

| Purpose                  | Primitive               | Candidate crate (RustCrypto unless noted) | Notes                                                    |
| ------------------------ | ----------------------- | ----------------------------------------- | -------------------------------------------------------- |
| Password-based KDF       | Argon2id (RFC 9106)     | `argon2`                                  | Memory-hard; resists GPU/ASIC guessing                   |
| Authenticated encryption | XChaCha20-Poly1305      | `chacha20poly1305`                        | 192-bit nonce makes random nonces safe                   |
| Key derivation from keys | HKDF-SHA-256 (RFC 5869) | `hkdf`, `sha2`                            | Only if subkeys are needed; _Open_                       |
| Randomness               | OS CSPRNG               | `getrandom` / `rand_core::OsRng`          | WASM: `crypto.getRandomValues` backend                   |
| Secret hygiene           | Zeroize on drop         | `zeroize`, `secrecy`                      | Not a guarantee against all copies (see THREAT-MODEL T4) |

Rules:

- No primitive is implemented in this repository. `fug-crypto-core` composes libraries only.
- Versions are pinned exactly; upgrades are reviewed, with changelog and advisory check.
- Library audit status is recorded here before adoption (_Open_: verify current audit reports
  for each crate at adoption time).

## 2. Key hierarchy (proposed)

```text
master password ──Argon2id(salt, params)──▶ Master Key (MK, 256-bit, never stored)
                                              │ unwraps
                                              ▼
recovery key (optional) ──────────────────▶ Vault Key (VK, 256-bit random, stored only wrapped)
                                              │ encrypts
                                              ▼
                                         vault records (XChaCha20-Poly1305 + AAD)
```

- **VK** is random (from the OS CSPRNG), generated once per vault. Changing the master
  password re-wraps VK; it does not re-encrypt every record.
- **MK** wraps VK with XChaCha20-Poly1305. The wrapped VK, salt and KDF parameters live in the
  vault header.
- A successful unwrap of VK is the proof that the password is correct. No password hash or
  verifier is stored separately.
- _Open_: whether to derive separate subkeys from VK (e.g. record encryption vs. search index
  vs. header MAC) via HKDF, to keep key uses separate.
- _Open_: key rotation for VK (requires re-encrypting all records) and when to trigger it.

## 3. Key derivation requirements

- Algorithm: Argon2id, version 0x13.
- Salt: 16 bytes or more from the OS CSPRNG, unique per vault, stored in the header.
- Parameters: stored in the vault header per vault so they can be increased later without
  breaking old vaults (re-wrap on next unlock).
- Proposed defaults (to be benchmarked on low-end target devices in Phase 1):
  - Floor (never below): OWASP minimum, m = 19 MiB, t = 2, p = 1.
  - Target: RFC 9106 second recommended option, m = 64 MiB, t = 3, p = 4, adjusted so that
    unlock takes roughly 0.5–1 s on the slowest supported device. Browsers/WASM may force
    p = 1 (no threads); parameters must then compensate with t.
- The vault refuses to open if stored parameters are below the floor (downgrade protection).
- Master password is passed as bytes (UTF-8, Unicode-normalized: _Open_, NFC vs. NFKC) and
  zeroized immediately after derivation.

## 4. Encryption requirements

- AEAD: XChaCha20-Poly1305 for every stored secret (records, wrapped keys, exports).
- Every field of a record is encrypted, including title, URL, username and notes. Plaintext
  metadata is limited to what storage needs (record id, schema version, possibly timestamps:
  _Open_).
- Associated data (AAD) binds ciphertext to its context so it cannot be swapped or replayed
  elsewhere: at least `vault_id || record_id || format_version`.
- Decryption failure is a hard error. Never return partial plaintext; never fall back to a
  weaker format.
- Ciphertext format is versioned: `version (1 byte) || nonce (24 bytes) || ciphertext || tag`.
- _Open_: padding record plaintext to size buckets to reduce length leakage.
- _Open_: protecting vault-level integrity against deletion or rollback of individual records
  (e.g. an authenticated manifest of record ids and versions). Required before sync.

## 5. Nonce management

- Nonces are 192-bit values from the OS CSPRNG, freshly generated for every encryption.
- With 192-bit random nonces, collision probability is negligible for any realistic number of
  messages under one key, so no counter state is required. This is the main reason for
  choosing XChaCha20 over ChaCha20/AES-GCM with 96-bit nonces.
- A nonce is never reused with the same key. Re-encrypting a record always draws a new nonce.
- Tests must assert that two encryptions of the same plaintext produce different ciphertexts.

## 6. Key storage

| Key / value          | Storage                                                               |
| -------------------- | --------------------------------------------------------------------- |
| Master password      | Never stored                                                          |
| Master Key           | Never stored; exists only during unwrap, then zeroized                |
| Vault Key            | Stored only wrapped (by MK and optionally by recovery key)            |
| Unwrapped Vault Key  | Rust/WASM memory while unlocked; zeroized on lock, idle timeout, exit |
| Salt, KDF parameters | Vault header, plaintext (not secret, but authenticated as AAD)        |

- Never in `localStorage`, `sessionStorage`, IndexedDB (unwrapped), cookies, URLs, or JS state.
- _Open_: OS keychain / Secure Enclave / TPM / biometric unlock for the desktop app. This
  trades some security for convenience (a keychain-held key can be released without the
  master password). Requires its own threat analysis before implementation.

## 7. Recovery

Zero knowledge means there is no server-side reset. Losing the master password and every
recovery secret means the vault is permanently unrecoverable. This is intended.

Proposed options (to be decided in Phase 1 review):

1. **Recovery key**: 256-bit random value generated client-side at vault creation, shown
   once (encoded for writing down), that independently wraps VK. Stored by the user offline.
   Anyone holding it can open the vault, so it is as sensitive as the master password.
2. **Emergency kit**: printable sheet with vault id and space for the recovery key.
3. **Encrypted backups**: protect against data loss, not password loss.

Not planned: server-held key escrow, security questions, or any scheme where the project can
decrypt user data.

## 8. Before Phase 1 code

- [ ] Review this document; resolve or explicitly defer every _Open_ item.
- [ ] Benchmark Argon2id parameters on target devices (native and WASM).
- [ ] Confirm crate versions, maintenance status, and audit history.
- [ ] Define known-answer test vectors (from RFC 9106 and library test suites) for CI.
