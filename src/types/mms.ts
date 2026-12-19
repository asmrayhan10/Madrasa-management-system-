export type Language = 'bn' | 'en';

export type RoleId =
  | 'super_admin'
  | 'nazim_accountant'
  | 'ustaz_teacher'
  | 'guardian'
  | 'student';

export type CurriculumType = 'qawmi' | 'alia' | 'both';
export type ClassSystemType = 'alia' | 'qawmi_befaq';
export type GradingScheme = 'gpa_5' | 'qawmi_division';
export type AttendanceType = 'class' | 'hostel_boarding';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';
export type HifzStatus = 'mumtaz' | 'jayyid_jiddan' | 'jayyid' | 'needs_revision';
export type FundType = 'general' | 'zakat' | 'sadaqah' | 'lillah_boarding' | 'construction';
export type PaymentMethod = 'cash' | 'bkash' | 'nagad' | 'bank';
export type AuditAction = 'CREATE' | 'UPDATE' | 'SOFT_DELETE' | 'VOID' | 'SEED' | 'LOGIN' | 'APPROVE';
export type ExamSystemType = 'alia_gpa' | 'qawmi_division';
export type HijriOffset = -1 | 0 | 1;

export interface SoftDeletable {
  is_deleted: boolean;
  deleted_at?: string | null;
  created_at: string;
}

export interface Branch extends SoftDeletable {
  id: string;
  code: string;
  name_bn: string;
  name_en: string;
  city: string;
  address_bn?: string;
  address_en?: string;
  phone?: string;
  is_main: boolean;
  updated_at?: string;
}

export interface Role {
  id: RoleId;
  name_bn: string;
  name_en: string;
  description_bn?: string;
  description_en?: string;
  level: number;
  permissions_summary: string[];
  is_deleted: boolean;
  created_at: string;
}

export interface MmsUser extends SoftDeletable {
  id: string;
  branch_id: string;
  role_id: RoleId;
  name_bn: string;
  name_en: string;
  email: string;
  phone?: string;
  is_demo_account: boolean;
  is_active: boolean;
  updated_at?: string;
}

export interface Department extends SoftDeletable {
  id: string;
  branch_id: string;
  code: string;
  name_bn: string;
  name_en: string;
  curriculum: CurriculumType;
  head_name_bn?: string;
}

export interface ClassMarhala extends SoftDeletable {
  id: string;
  branch_id: string;
  department_id: string;
  system_type: ClassSystemType;
  name_bn: string;
  name_en: string;
  level_order: number;
  grading_scheme: GradingScheme;
}

export interface Guardian extends SoftDeletable {
  id: string;
  branch_id: string;
  user_id?: string;
  name_bn: string;
  name_en: string;
  relation: string;
  phone: string;
  email?: string;
  address_bn?: string;
}

export interface Student extends SoftDeletable {
  id: string;
  branch_id: string;
  student_code: string;
  user_id?: string;
  guardian_id: string;
  guardian_user_id?: string;
  department_id: string;
  class_marhala_id: string;
  name_bn: string;
  name_en: string;
  gender: 'male' | 'female';
  blood_group?: string;
  is_boarding: boolean;
  is_lillah_scholarship: boolean;
  status: 'active' | 'inactive' | 'graduated' | 'transferred';
}

export interface Enrollment extends SoftDeletable {
  id: string;
  branch_id: string;
  student_id: string;
  guardian_user_id?: string;
  class_marhala_id: string;
  gregorian_year: string;
  hijri_year: string;
  roll_number: string;
  registration_number: string;
  status: 'enrolled' | 'promoted' | 'completed' | 'withdrawn';
}

export interface Attendance extends SoftDeletable {
  id: string;
  branch_id: string;
  student_id: string;
  class_marhala_id: string;
  date: string;
  type: AttendanceType;
  status: AttendanceStatus;
  recorded_by: string;
  remarks?: string;
}

export interface HifzLog extends SoftDeletable {
  id: string;
  branch_id: string;
  student_id: string;
  date: string;
  para_number: number;
  page_number: number;
  sabaq: string;
  sabaq_para: string;
  manzil_ampara: string;
  status: HifzStatus;
  ustaz_remarks?: string;
  ustaz_id: string;
}

export interface FeeHead extends SoftDeletable {
  id: string;
  branch_id: string;
  fund_account_id: string;
  code: string;
  name_bn: string;
  name_en: string;
  default_amount_bdt: number;
  frequency: 'monthly' | 'one_time' | 'per_exam' | 'annual';
}

export interface FundAccount extends SoftDeletable {
  id: string;
  branch_id: string;
  type: FundType;
  name_bn: string;
  name_en: string;
  balance_bdt: number;
  is_restricted: boolean;
}

export interface StudentInvoice extends SoftDeletable {
  id: string;
  branch_id: string;
  student_id: string;
  enrollment_id: string;
  fee_head_id: string;
  invoice_number: string;
  billing_month: string;
  hijri_month?: string;
  amount_bdt: number;
  waiver_bdt?: number;
  fine_bdt?: number;
  adjustment_reason?: string;
  paid_bdt: number;
  due_bdt: number;
  status: 'unpaid' | 'partial' | 'paid' | 'waived';
  due_date: string;
}

export interface Payment extends SoftDeletable {
  id: string;
  branch_id: string;
  invoice_id: string;
  student_id: string;
  fund_account_id: string;
  receipt_number: string;
  amount_bdt: number;
  method: PaymentMethod;
  reference_id?: string;
  collected_by: string;
  paid_at: string;
  is_voided?: boolean;
  void_reason?: string;
  voided_at?: string;
  voided_by?: string;
  edit_reason?: string;
  updated_at?: string;
}

export interface Donor extends SoftDeletable {
  id: string;
  branch_id: string;
  name_bn: string;
  name_en: string;
  phone?: string;
  email?: string;
  donor_type: 'individual' | 'institution' | 'monthly_patron';
  total_donated_bdt: number;
}

export interface Donation extends SoftDeletable {
  id: string;
  branch_id: string;
  donor_id: string;
  fund_account_id: string;
  receipt_number: string;
  amount_bdt: number;
  method: PaymentMethod;
  reference_id?: string;
  purpose_bn?: string;
  purpose_en?: string;
  is_anonymous: boolean;
  recorded_by: string;
  donated_at: string;
}

export interface AuditLog {
  id: string;
  branch_id: string;
  user_id: string;
  user_email?: string;
  action: AuditAction;
  table_name: string;
  record_id: string;
  old_value?: string;
  new_value?: string;
  created_at: string;
}

export interface Exam extends SoftDeletable {
  id: string;
  branch_id: string;
  name_bn: string;
  name_en: string;
  system_type: ExamSystemType;
  gregorian_year: string;
  hijri_year: string;
  start_date?: string;
  end_date?: string;
  status: 'scheduled' | 'ongoing' | 'published';
}

export interface ExamSubject extends SoftDeletable {
  id: string;
  branch_id: string;
  exam_id: string;
  class_marhala_id: string;
  code: string;
  name_bn: string;
  name_en: string;
  full_marks: number;
  pass_marks: number;
}

export interface ExamMark extends SoftDeletable {
  id: string;
  branch_id: string;
  exam_id: string;
  exam_subject_id: string;
  student_id: string;
  marks_obtained: number;
  system_type: ExamSystemType;
  letter_grade?: string;
  gpa_point?: number;
  qawmi_division?: string;
  merit_position?: number;
}

export interface Notice extends SoftDeletable {
  id: string;
  branch_id: string;
  title_bn: string;
  title_en: string;
  body_bn: string;
  body_en: string;
  category: 'admission' | 'exam' | 'holiday' | 'finance' | 'general';
  is_public: boolean;
  published_at: string;
  author_id: string;
  attachment_label?: string;
  attachment_url?: string;
}

export interface Fatwa extends SoftDeletable {
  id: string;
  branch_id: string;
  fatwa_number: string;
  category: string;
  question_bn: string;
  question_en?: string;
  answer_bn: string;
  answer_en?: string;
  asker_name?: string;
  mufti_id?: string;
  status: 'pending' | 'answered' | 'published';
  is_public: boolean;
  published_at?: string;
}

export type AffiliationType = 'alia' | 'qawmi' | 'both';

export interface Setting {
  id: string;
  branch_id: string;
  institution_name_bn: string;
  institution_name_en: string;
  eiin_or_befaq_code?: string;
  address_bn?: string;
  address_en?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  affiliation_type?: AffiliationType;
  hijri_day_offset: HijriOffset;
  current_gregorian_year: string;
  current_hijri_year: string;
  currency: string;
  transparency_policy_year: number;
  updated_at: string;
}

export type SmsQueueStatus = 'queued' | 'sent' | 'failed';

export interface SmsQueueEntry extends SoftDeletable {
  id: string;
  branch_id: string;
  student_id: string;
  guardian_id: string;
  guardian_phone: string;
  date: string;
  attendance_type: AttendanceType;
  message_bn: string;
  status: SmsQueueStatus;
  created_by: string;
}

export type ExpenseCategory =
  | 'salary'
  | 'food_boarding'
  | 'utilities'
  | 'construction'
  | 'zakat_stipend'
  | 'maintenance'
  | 'other';

export type ExpenseVoucherStatus = 'approved' | 'pending' | 'voided';

export interface ExpenseVoucher extends SoftDeletable {
  id: string;
  branch_id: string;
  fund_account_id: string;
  voucher_number: string;
  category: ExpenseCategory;
  payee_name: string;
  description_bn: string;
  description_en?: string;
  amount_bdt: number;
  method: PaymentMethod;
  reference_id?: string;
  status: ExpenseVoucherStatus;
  void_reason?: string;
  recorded_by: string;
  vouchered_at: string;
}

export type SchemaDomain = 'core' | 'academic' | 'finance' | 'exams' | 'portal';

export interface TableSchemaMeta {
  name: string;
  label_bn: string;
  label_en: string;
  domain: SchemaDomain;
  hasBranchId: boolean;
  hasSoftDelete: boolean;
  immutable?: boolean;
  fieldCount: number;
  keyFields: string[];
  description_bn: string;
  description_en: string;
  allowedRoles: RoleId[];
}

export type AdmissionStatus = 'pending' | 'under_review' | 'approved' | 'rejected';

export interface AdmissionApplication extends SoftDeletable {
  id: string;
  tracking_id: string;
  branch_id: string;
  department_id: string;
  class_marhala_id: string;
  student_name_bn: string;
  student_name_en: string;
  date_of_birth: string;
  gender: 'male' | 'female';
  previous_institution?: string;
  is_boarding: boolean;
  guardian_name_bn: string;
  guardian_relation: string;
  guardian_phone: string;
  guardian_address_bn: string;
  photo_filename?: string;
  payment_method: PaymentMethod;
  transaction_id: string;
  fee_amount_bdt: number;
  status: AdmissionStatus;
  reviewer_note?: string;
  hijri_date_label?: string;
  gregorian_year: string;
  updated_at?: string;
}

export type DonationPledgeStatus = 'pending_verification' | 'verified' | 'rejected';

export interface DonationPledge extends SoftDeletable {
  id: string;
  receipt_number: string;
  branch_id: string;
  fund_type: FundType;
  donor_name: string;
  donor_phone?: string;
  is_anonymous: boolean;
  amount_bdt: number;
  method: 'bkash' | 'nagad' | 'bank';
  reference_id: string;
  purpose_note?: string;
  status: DonationPledgeStatus;
  verified_by?: string;
  updated_at?: string;
}

export type TcStatus = 'not_issued' | 'verified_issued' | 'revoked';

export interface PublicResultSubject {
  code: string;
  name_bn: string;
  name_en: string;
  full_marks: number;
  marks_obtained: number;
  grade_or_division: string;
}

export interface PublicResult {
  id: string;
  branch_id: string;
  student_name_bn: string;
  student_name_en: string;
  father_name_bn?: string;
  class_marhala_id: string;
  exam_name_bn: string;
  exam_name_en: string;
  gregorian_year: string;
  hijri_year: string;
  roll_number: string;
  registration_number: string;
  system_type: ExamSystemType;
  overall_result_bn: string;
  overall_result_en: string;
  gpa_or_division: string;
  total_marks: number;
  total_full_marks: number;
  merit_position?: number;
  subjects_summary: string;
  tc_number?: string;
  tc_status?: TcStatus;
  tc_issue_date?: string;
  tc_remarks_bn?: string;
  is_published: boolean;
  is_deleted: boolean;
  created_at: string;
}

export interface PublicTransparencySummary {
  id: string;
  branch_id: string;
  fiscal_year: string;
  fund_type: FundType;
  fund_name_bn: string;
  fund_name_en: string;
  total_income_bdt: number;
  total_expense_bdt: number;
  closing_balance_bdt: number;
  beneficiary_count?: number;
  audit_note_bn?: string;
  audit_note_en?: string;
  is_public: boolean;
  updated_at: string;
}

export interface MmsDataset {
  branches: Branch[];
  roles: Role[];
  users: MmsUser[];
  departments: Department[];
  classes_marhalas: ClassMarhala[];
  guardians: Guardian[];
  students: Student[];
  enrollments: Enrollment[];
  attendance: Attendance[];
  hifz_logs: HifzLog[];
  fee_heads: FeeHead[];
  fund_accounts: FundAccount[];
  student_invoices: StudentInvoice[];
  payments: Payment[];
  donors: Donor[];
  donations: Donation[];
  audit_logs: AuditLog[];
  exams: Exam[];
  exam_subjects: ExamSubject[];
  exam_marks: ExamMark[];
  notices: Notice[];
  fatwas: Fatwa[];
  settings: Setting[];
  sms_queue: SmsQueueEntry[];
  expense_vouchers: ExpenseVoucher[];
  admission_applications: AdmissionApplication[];
  donation_pledges: DonationPledge[];
  public_results: PublicResult[];
  public_transparency_summary: PublicTransparencySummary[];
}
