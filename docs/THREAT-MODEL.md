# Threat Model

> Status: Phase 0 draft. Mitigations below are **planned**, not implemented. This model must
> be revisited at the end of every phase and before any release.

## 1. Assets

| Asset                    | Why it matters                                               |
| ------------------------ | ------------------------------------------------------------ |
| Master password          | Derives every key; reuse elsewhere makes it doubly sensitive |
| Derived / vault keys     | Decrypt the entire vault                                     |
| Decrypted vault records  | Credentials, notes, TOTP secrets                             |
| Encrypted vault database | Offline brute-force target                                   |
| Backups / exports        | Same as the database, often stored less carefully            |
| Build and release chain  | Compromise here compromises every user                       |

## 2. Trust boundaries

- **Rust crypto engine** (native or WASM): trusted to handle keys.
- **UI layer** (browser page, Tauri webview): untrusted for key custody.
- **Persistent storage** (SQLite, IndexedDB, backups): untrusted; holds ciphertext only.
- **Network / future sync server**: untrusted; sees ciphertext and metadata only.
- **Host OS and hardware**: trusted by necessity. If they are compromised, Fug cannot fully
  protect the user, and we say so plainly.

## 3. Attackers

1. Thief with a copy of the database or a backup (offline).
2. Person with brief physical access to an unlocked or locked device.
3. Malware running as the user, or with elevated privileges.
4. Malicious or compromised browser extension.
5. Web attacker (XSS, CSRF, malicious site).
6. Supply-chain attacker (dependency, build tool, CI, release channel).

## 4. Threats

Each entry: **threat**, planned **mitigations**, **residual risk**.

### T1. Malware on the host device

Keyloggers capture the master password; memory scrapers read unlocked keys; screen capture
reads displayed secrets.

- Mitigations: minimize unlocked time (auto-lock, lock on sleep/OS lock); keep keys in
  zeroized, non-swappable memory where the platform allows; never write plaintext to disk,
  clipboard history, or logs; clear clipboard after a timeout.
- Residual risk: **High and unavoidable.** Malware with user or admin privileges on an
  unlocked device can read what the user can read. Out of scope to fully prevent.

### T2. Unauthorized local access

Someone uses the device while the vault is unlocked, or tries to unlock it.

- Mitigations: auto-lock on idle; re-authentication for sensitive actions (reveal, export,
  change master password); optional OS-backed unlock (biometrics) only after a reviewed design;
  Argon2id cost makes guessing slow.
- Residual risk: Medium while unlocked; low when locked with a strong password.

### T3. Database theft

Attacker copies the SQLite file or browser storage and attacks it offline.

- Mitigations: all record content (including titles and URLs) encrypted with
  XChaCha20-Poly1305; key derived with memory-hard Argon2id; per-vault random salt; KDF
  parameters stored in the vault header so they can be raised over time; minimize plaintext
  metadata (record count, sizes and timestamps may still leak).
- Residual risk: Depends on master password strength. Weak passwords will eventually fall.
  Enforce or strongly encourage strong passphrases.

### T4. Memory extraction

Cold-boot, crash dumps, swap/hibernation files, debugger attach, or JavaScript heap
inspection reveal keys or plaintext.

- Mitigations: keys stay inside Rust/WASM memory, wrapped in types that zeroize on drop
  (`zeroize`, `secrecy`); avoid copying secrets into JS strings (immutable and not wipeable);
  disable core dumps for the desktop process where possible; clear decrypted records on lock.
- Residual risk: Medium. Garbage-collected JS and the OS can leave copies we cannot control.

### T5. Malicious browser extensions

Extensions with page access can read the DOM, inject scripts, and observe input.

- Mitigations: recommend the desktop app or a dedicated browser profile for vault access;
  strict Content-Security-Policy; never place secrets in the DOM longer than needed; no
  secrets in `localStorage`/`sessionStorage`.
- Residual risk: **High** for the web app. A sufficiently privileged extension defeats
  in-page protections. Documented as a known limitation of the PWA.

### T6. XSS and CSRF

Injected script runs in the app origin and calls the crypto engine with the live session;
forged requests trigger actions.

- Mitigations: React escaping, no `dangerouslySetInnerHTML` on vault data, nonce-based CSP,
  no `eval`/`new Function` (enforced by lint), Trusted Types where supported; no
  cookie-authenticated state-changing endpoints in the local app; future API uses
  `SameSite=Strict` cookies or bearer tokens plus CSRF tokens and origin checks; Tauri IPC
  commands allowlisted and validated.
- Residual risk: Medium. One XSS bug in the app origin is close to full compromise of an
  unlocked vault, so this needs dedicated tests and review.

### T7. Supply-chain attacks

A dependency, build tool, GitHub Action, or release artifact is compromised.

- Mitigations: exact version pins plus committed lockfiles (`pnpm-lock.yaml`, `Cargo.lock`);
  dependency install scripts disabled (`.npmrc`); GitHub Actions pinned to commit SHAs with
  read-only default permissions; few dependencies, reviewed before adding; planned
  `cargo audit`/`cargo deny`, `pnpm audit`, SBOM generation, and signed, reproducible releases.
- Residual risk: Medium. The npm/crates ecosystems are large; review effort is finite.

### T8. Device compromise (lost or stolen device, rooted OS)

- Mitigations: same as T2 and T3 when locked; full-disk encryption recommended to users; a
  rooted/jailbroken device is treated like T1.
- Residual risk: Low if locked with a strong password and the OS is intact; high otherwise.

### T9. Backup theft

Exports and backups leak via cloud folders, USB drives, or email.

- Mitigations: backups are encrypted vault files, never plaintext by default; plaintext export
  (e.g. CSV for migration) requires re-authentication and an explicit warning; backup format
  is versioned and authenticated.
- Residual risk: Same as T3, plus any plaintext export the user chooses to create.

### T10. Lost master password

Zero-knowledge means nobody, including the project, can recover the vault.

- Mitigations: clear onboarding warning; optional user-held recovery key (high-entropy,
  generated client-side, shown once) that wraps the vault key; emergency kit printout;
  regular encrypted backups. See [CRYPTOGRAPHY.md](./CRYPTOGRAPHY.md#6-recovery).
- Residual risk: Permanent data loss if both the master password and recovery key are lost.
  This is an intended property, not a bug.

## 5. Explicitly out of scope (for now)

- Nation-state attackers with hardware implants or OS zero-days.
- Side-channel attacks against the CPU (we rely on constant-time library implementations).
- Coercion of the user.

## 6. Open items

- Decide the web storage backend and its metadata leakage.
- Design OS keychain / biometric unlock and assess what it weakens.
- Decide whether the PWA should be supported for real vaults at all, given T5.
