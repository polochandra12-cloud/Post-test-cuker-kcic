# Firestore Security Specification — KAI Services & KCIC Post Test System

## 1. Data Invariants
1. **Default Deny**: All unmatched document paths under `/databases/{database}/documents` are denied for both reads and writes.
2. **Answer Key Secrecy**: `/adminQuestions/{questionId}` contains `correctAnswer` and is readable/writable strictly by verified Administrators (`isAdmin()`). Unauthenticated or non-admin users receive `PERMISSION_DENIED`.
3. **Employee PII & Evaluation Protection**: `/submissions/{submissionId}` contains employee `nama`, `nipkwt`, scores, and `durationSeconds` and is accessible strictly to verified Administrators (`isAdmin()`).
4. **Role Escalation Prevention**: Users cannot self-assign `role: 'admin'` in `/admins/{uid}` unless they already pass `isBootstrappedAdmin()`. Email verification (`request.auth.token.email_verified == true`) is mandatory for all authenticated privileges.
5. **Immutable Canonical Identifiers & Server Timestamps**: `submissionId`, `submittedAt`, `questionId`, and `createdAt` cannot be altered after creation; `updatedAt` and `createdAt` must equal `request.time`.
6. **Strict Schema & Boundary Checks**: All writes enforce `keys().hasAll(...)` + `keys().hasOnly(...)` and explicit `.size()` constraints on every string.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of answer keys**: `GET /adminQuestions/1` with `auth: null` -> DENIED.
2. **Non-admin verified user read of answer keys**: `GET /adminQuestions/1` with `auth: { uid: 'u2', email: 'user@example.com', email_verified: true }` -> DENIED.
3. **Unverified admin email spoof**: `GET /submissions/1` with `auth: { uid: 'spoof', email: 'polochandra12@gmail.com', email_verified: false }` -> DENIED.
4. **Blanket list scraping on submissions by non-admin**: `LIST /submissions` with `auth: { uid: 'u2', email_verified: true }` -> DENIED.
5. **Self-assigned admin privilege escalation**: `CREATE /admins/u2` with `{ uid: 'u2', role: 'admin', ... }` by non-admin -> DENIED.
6. **Shadow / Ghost field injection on submission**: `CREATE /submissions/1` by admin with extra field `isBypassed: true` -> DENIED by `hasOnly`.
7. **Shadow / Ghost field injection on examConfig**: `UPDATE /examConfig/public` with extra field `secretKey: '123'` -> DENIED by `hasOnly` and `affectedKeys().hasOnly(...)`.
8. **ID Poisoning (oversized/invalid document ID)**: `CREATE /submissions/${'x'.repeat(200)}` or `/submissions/bad.id` -> DENIED by `isValidId()`.
9. **Resource Exhaustion (oversized string)**: `CREATE /adminQuestions/1` with `question` length `> 2000` -> DENIED by `.size()` bound.
10. **Client-forged timestamp**: `CREATE /submissions/1` with `updatedAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> DENIED by `incoming().updatedAt == request.time`.
11. **Immutable field mutation**: `UPDATE /submissions/1` attempting to mutate `submissionId` or `submittedAt` -> DENIED.
12. **Public write to examConfig**: `UPDATE /examConfig/public` (`{ isExamActive: false }`) by unauthenticated or non-admin user -> DENIED.
