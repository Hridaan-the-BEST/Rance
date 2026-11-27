# Rance Firestore Security Spec

## 1. Data Invariants & Access Model
- **Default-Deny Catch-All**: Every unmatched path is denied (`allow read, write: if false;`).
- **Private Owner-Only Isolation**:
  - `/users/{userId}` contains PII (`email`, `displayName`) and private workspace state. Only `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`) can read, create, update, or delete their own document.
  - `/users/{userId}/artifacts/{artifactId}` stores verified Proof Vault artifacts. Strictly owner-only (`userId == request.auth.uid && resource.data.ownerId == request.auth.uid`).
  - `/users/{userId}/codeRuns/{runId}` stores Coding Lab challenge submissions. Strictly owner-only.
- **No Unbounded Fields**: Every string has explicit `.size()` min/max bounds, every array has explicit `.size()` caps, and every numeric score/day/XP value is range-checked.
- **Immutable Audit Fields**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
- **No Cross-User Writes**: No user can create, read, list, update, or delete another user's profile, artifacts, or code runs.

## 2. Adversarial Scenarios ("Dirty Dozen")
1. **Unauthenticated Read/Write**: Guest attempts to read `/users/{uid}` -> Blocked (`isVerifiedUser()` fails).
2. **Cross-Tenant Snooping**: User B attempts `get`/`list` on `/users/userA` or `/users/userA/artifacts` -> Blocked (`isOwner(userId)` fails).
3. **Owner Spoofing**: User A writes `/users/userA/artifacts/art1` with `ownerId: "userB"` -> Blocked (`data.ownerId == request.auth.uid` fails).
4. **Privilege / Extra Field Injection**: Attacker injects `isAdmin: true` or `role: "admin"` into `/users/{uid}` -> Blocked (`hasOnly(...)` fails).
5. **Immutable Timestamp Forgery**: Attacker sets `createdAt` to year 2099 or alters `createdAt` on update -> Blocked (`createdAt == request.time` on create, `affectedKeys().hasOnly(...)` excludes `createdAt` & `ownerId` on update).
6. **Payload Bloat / DoS**: Attacker submits a 500KB string in `summary` or 1,000 items in `verifiedTokens` -> Blocked (`.size()` limits).
7. **Out-of-Range XP / Score Inflation**: Attacker submits `scorePct: 9999` or `xpAwarded: 999999` -> Blocked (`scorePct >= 0 && scorePct <= 100`, `xpAwarded >= 0 && xpAwarded <= 500`).
8. **Invalid Language / Enum Injection**: Attacker passes `language: "rm -rf"` -> Blocked (strict allowlist `in ['python', 'cpp', 'c', 'lua', 'java', 'javascript', 'html-css']`).
9. **Path Traversal ID**: Attacker uses `..` or `/` in document ID -> Blocked (`isValidId(id)` regex).
10. **Unverified Email Account**: Attacker with `email_verified: false` tries to write -> Blocked (`isVerifiedUser()` fails).
11. **Collection Enumeration**: Attacker lists `/users` root collection -> Blocked (no `allow list` on `/users`).
12. **Type Confusion**: Attacker passes numeric `title` or string `passed` -> Blocked (strict `is string`, `is bool`, `is number`, `is list` checks).
