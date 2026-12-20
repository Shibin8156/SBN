# Security Specification & Red-Team Payloads (LifeOS)

## 1. Data Invariants
1. **Identity & Email Verification**: All user profile, workspace, saved layer, and saved analysis operations require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
2. **Strict Owner Isolation (PII Protection)**: Every document under `/users/{userId}` and its subcollections is strictly private to `userId == request.auth.uid`. Cross-user `get`, `list`, `create`, `update`, and `delete` are unconditionally denied.
3. **Master Gate Relational Sync**: Every subcollection document (`workspaces`, `saved_layers`, `saved_analyses`) verifies the parent `/users/{userId}` profile document exists and owns `uid == request.auth.uid`, and enforces `ownerId == request.auth.uid`.
4. **Immutable Ownership & Temporal Integrity**: `uid`, `ownerId`, `kind`/`id`, and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
5. **Strict Key Allowlists & Size Caps**: Every document enforces exact `hasAll` / `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, `isValidId` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) on document IDs, and bounded `.size()` checks on every string.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated read**: `get(/users/userA)` with `auth = null`.
2. **Unverified email write**: `set(/users/userA, validProfile)` with `email_verified = false`.
3. **Cross-user profile read**: `get(/users/userB)` signed in as `userA`.
4. **Cross-user workspace hijack**: `set(/users/userB/workspaces/lifecare, { ownerId: "userA", ... })` as `userA`.
5. **Shadow / Ghost field injection**: `create(/users/userA, { ...validProfile, isAdmin: true })` (`hasOnly` rejects).
6. **Admin/Role escalation on update**: `update(/users/userA, { role: "admin", updatedAt: serverTimestamp() })` (`affectedKeys().hasOnly` rejects).
7. **Owner ID tampering on update**: `update(/users/userA/workspaces/lifecare, { ownerId: "userB", updatedAt: serverTimestamp() })`.
8. **Backdated/Forged `createdAt` timestamp**: `create(/users/userA, { ...validProfile, createdAt: "2020-01-01T00:00:00Z" })` (`createdAt == request.time` rejects).
9. **Client-supplied `updatedAt` timestamp**: `update(/users/userA/workspaces/lifecare, { payload: {}, updatedAt: clientTimestamp })`.
10. **ID Poisoning (1.5 KB junk document ID)**: `set(/users/userA/saved_layers/<1500-char-id>, validLayer)` (`isValidId` rejects).
11. **Oversized SVG / Denial-of-Wallet payload**: `create(/users/userA/saved_layers/layer1, { ..., svg: "<svg>" + "a".repeat(200000) })` (`svg.size() <= 150000` rejects).
12. **Blanket list query across another user's subcollection**: `list(/users/userB/saved_layers)` signed in as `userA`.
