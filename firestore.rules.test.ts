/**
 * Declarative security test cases mirroring security_spec.md ("Dirty Dozen").
 * Verified conceptually against firestore.rules and ESLint security-rules plugin.
 */

export interface RuleTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: RuleTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Audit Log',
    collection: 'audit_logs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().user_id must strictly equal request.auth.uid.',
  },
  {
    id: 2,
    name: 'Audit Log Tampering (Update)',
    collection: 'audit_logs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow update: if false enforces strict immutability (BD 2026 policy).',
  },
  {
    id: 3,
    name: 'Audit Log Destruction (Delete)',
    collection: 'audit_logs',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow delete: if false prevents deletion even by Super Admin.',
  },
  {
    id: 4,
    name: 'Self-Role Escalation',
    collection: 'users',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-admin users cannot modify role_id or branch_id on their profile.',
  },
  {
    id: 5,
    name: 'Unverified Admin Email Spoof',
    collection: 'branches',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isSuperAdminEmail() requires request.auth.token.email_verified == true.',
  },
  {
    id: 6,
    name: 'Shadow Field Injection',
    collection: 'branches',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidBranch() enforces keys().hasOnly() to block ghost fields.',
  },
  {
    id: 7,
    name: 'ID Poisoning',
    collection: 'students',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId() limits ID length <= 128 and regex ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 8,
    name: 'Invalid Hijri Day Offset',
    collection: 'settings',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidSetting() restricts hijri_day_offset to [-1, 0, 1].',
  },
  {
    id: 9,
    name: 'Unauthorized Financial Write',
    collection: 'payments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only isFinanceStaff() (super_admin or nazim_accountant) can record payments.',
  },
  {
    id: 10,
    name: 'PII Blanket Read on Guardians',
    collection: 'guardians',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'Students and unauthenticated callers are blocked from listing guardians.',
  },
  {
    id: 11,
    name: 'Value Poisoning on Fund Account',
    collection: 'fund_accounts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidFundAccount() enforces balance_bdt is number.',
  },
  {
    id: 12,
    name: 'Private Notice Leak',
    collection: 'notices',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    rationale: 'Public reads require existing().is_public == true.',
  },
];
