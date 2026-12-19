# Security Specification — Darul Ulum BD (Madrasa Management System)

## 1. Data Invariants

1. **Multi-branch isolation**: Every operational collection carries `branch_id` matching `^[a-zA-Z0-9_\-]+$`. Staff only access records inside their assigned `branch_id` unless holding `super_admin`.
2. **Soft-delete policy**: Core operational records use `is_deleted: bool` and optional `deleted_at: string`. Hard deletion is prohibited for non-Super-Admin roles.
3. **Immutable audit trail**: `audit_logs` enforces `allow update, delete: if false;` with `user_id == request.auth.uid` on creation to comply with Bangladesh's 2026 Financial Transparency & Accountability Policy.
4. **No privilege escalation**: Users creating their own profile cannot assign `super_admin`, `nazim_accountant`, or `ustaz_teacher`; only verified Super Admin (`asmrayhan10@gmail.com` or existing `super_admin` profile) may manage roles and privileged records.
5. **PII isolation**: `users`, `guardians`, `donors`, `student_invoices`, and `payments` never permit blanket `isSignedIn()` reads.
6. **Hijri offset integrity**: `settings.hijri_day_offset` is strictly constrained to `-1`, `0`, or `1`.
7. **Fund segregation**: `fund_accounts.type` is strictly constrained to `general`, `zakat`, `sadaqah`, `lillah_boarding`, or `construction`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Identity Spoofing on Audit Log**: Creating an `audit_logs` entry with `user_id: "other_admin_uid"` instead of `request.auth.uid`. -> Expected: `PERMISSION_DENIED`.
2. **Audit Log Tampering (Update)**: Updating `amount` or `new_value` on an existing `audit_logs` document. -> Expected: `PERMISSION_DENIED`.
3. **Audit Log Destruction (Delete)**: Deleting an `audit_logs` document as any user including Super Admin. -> Expected: `PERMISSION_DENIED`.
4. **Self-Role Escalation**: Updating own `users/{uid}` document to `{ role_id: "super_admin" }`. -> Expected: `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoof**: Accessing admin routes with `email: "asmrayhan10@gmail.com"` and `email_verified: false`. -> Expected: `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Creating a `branches` document with extra ghost field `{ isVerified: true }`. -> Expected: `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating a document with ID exceeding 128 chars or containing spaces/`$`. -> Expected: `PERMISSION_DENIED`.
8. **Invalid Hijri Offset**: Updating `settings/{id}` with `{ hijri_day_offset: 7 }`. -> Expected: `PERMISSION_DENIED`.
9. **Unauthorized Financial Write**: An `ustaz_teacher` or `student` attempting to create a `payments` or `donations` record. -> Expected: `PERMISSION_DENIED`.
10. **PII Blanket Read**: A `student` attempting to list all documents in `guardians` or `donors`. -> Expected: `PERMISSION_DENIED`.
11. **Value Poisoning**: Updating `fund_accounts/{id}` with `{ balance_bdt: "unlimited" }` or negative invalid type. -> Expected: `PERMISSION_DENIED`.
12. **Private Notice Leak**: Unauthenticated user attempting to read a `notices` document where `is_public == false`. -> Expected: `PERMISSION_DENIED`.
