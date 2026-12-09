# Security Specification & Payload-First TDD

## 1. Data Invariants
1. All user records (`/users/{userId}/*`) belong strictly to the authenticated, email-verified user matching `{userId}` (`request.auth.uid == userId`).
2. `ownerId` in every document must match `request.auth.uid` on create and remain immutable on update.
3. `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
4. Every `Transaction` must reference an existing (or same-batch created) `Person` and `Category` inside the same user's subcollection via `existsAfter`.
5. Every `RepaymentSchedule` must reference an existing (or same-batch created) `Person` inside the same user's subcollection via `existsAfter`, and once its `status` reaches `'completed'` (terminal state), its core fields (`amount`, `currency`, `status`, `personId`, `dueDate`) cannot be altered.
6. Every `Receipt` must reference a `Transaction` in the same user's subcollection and enforce `dataUrl.size() <= 300000`.
7. Document IDs must match `^[a-zA-Z0-9_\-]+$` with length <= 128.
8. Every string field enforces strict `.size()` bounds; `amount` must be a positive number (`> 0` and `<= 1000000000`); `currency` and `type` are strictly allowlisted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: Missing `request.auth` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-user access (IDOR)**: User B reading/writing `/users/userA/transactions/tx1` -> `PERMISSION_DENIED`.
4. **Owner spoofing on create**: User A creating `/users/userA/people/p1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / ghost field injection**: Creating transaction with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **ID poisoning**: Creating document with ID `"../../etc/passwd"` or 200-char ID -> `PERMISSION_DENIED`.
7. **Invalid amount / negative debt**: Creating transaction with `amount: -50` or `amount: "100"` -> `PERMISSION_DENIED`.
8. **Invalid currency / type**: Creating transaction with `currency: "BTC"` or `type: "hack"` -> `PERMISSION_DENIED`.
9. **Orphaned transaction**: Creating transaction with nonexistent `personId` -> `PERMISSION_DENIED`.
10. **Immutable field mutation**: Updating transaction `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
11. **Terminal state bypass**: Updating a `'completed'` schedule back to `'pending'` or changing `amount` -> `PERMISSION_DENIED`.
12. **Client-forged timestamp**: Creating document with `createdAt: "2020-01-01T00:00:00Z"` instead of server `request.time` -> `PERMISSION_DENIED`.
