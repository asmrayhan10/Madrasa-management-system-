import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SEED_DATASET } from '../data/seedData.ts';
import type {
  AdmissionApplication,
  Attendance,
  AuditLog,
  Donation,
  DonationPledge,
  Donor,
  Enrollment,
  ExamMark,
  ExpenseVoucher,
  Fatwa,
  Guardian,
  HifzLog,
  HijriOffset,
  MmsDataset,
  MmsUser,
  Payment,
  PaymentMethod,
  PublicResult,
  PublicTransparencySummary,
  RoleId,
  Setting,
  SmsQueueEntry,
  Student,
  StudentInvoice,
} from '../types/mms.ts';
import {
  OperationType,
  SUPER_ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
} from './firebase.ts';

export const COLLECTION_NAMES: (keyof MmsDataset)[] = [
  'branches',
  'roles',
  'users',
  'departments',
  'classes_marhalas',
  'guardians',
  'students',
  'enrollments',
  'attendance',
  'hifz_logs',
  'fee_heads',
  'fund_accounts',
  'student_invoices',
  'payments',
  'donors',
  'donations',
  'audit_logs',
  'exams',
  'exam_subjects',
  'exam_marks',
  'notices',
  'fatwas',
  'settings',
  'sms_queue',
  'expense_vouchers',
  'admission_applications',
  'donation_pledges',
  'public_results',
  'public_transparency_summary',
];

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string | null,
): Promise<MmsUser> {
  const userPath = 'users';
  try {
    const ref = doc(db, userPath, uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as MmsUser;
    }

    const isSuper = email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
    const role_id: RoleId = isSuper ? 'super_admin' : 'student';
    const profile: MmsUser = {
      id: uid,
      branch_id: 'branch-dhaka-main',
      role_id,
      name_bn: displayName || (isSuper ? 'মুহতামিম (প্রশাসক)' : 'ব্যবহারকারী'),
      name_en: displayName || (isSuper ? 'Muhtamim (Admin)' : 'User'),
      email,
      is_demo_account: false,
      is_active: true,
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${userPath}/${uid}`);
  }
}

export async function checkIfDatabaseSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'branches', 'branch-dhaka-main'));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Explicit user-triggered batch seed across all 29 collections.
 * Writes an immutable audit_logs entry recording the seed action.
 */
export async function seedDatabaseToFirestore(): Promise<number> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to seed Firestore.');
  }

  let totalWritten = 0;
  try {
    const batch = writeBatch(db);
    for (const colName of COLLECTION_NAMES) {
      if (colName === 'audit_logs') continue; // Written separately below with current auth.uid
      const records = SEED_DATASET[colName];
      for (const record of records) {
        const ref = doc(db, colName, record.id);
        batch.set(ref, record);
        totalWritten += 1;
      }
    }

    const seedAuditId = `aud-seed-${Date.now()}`;
    const auditRef = doc(db, 'audit_logs', seedAuditId);
    batch.set(auditRef, {
      id: seedAuditId,
      branch_id: 'branch-dhaka-main',
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
      action: 'SEED',
      table_name: 'all_collections',
      record_id: 'initial-bd-seed',
      old_value: '{}',
      new_value: `{"records_written":${totalWritten},"collections":${COLLECTION_NAMES.length}}`,
      created_at: new Date().toISOString(),
    });
    totalWritten += 1;

    await batch.commit();
    return totalWritten;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

export async function fetchCollectionSafely<K extends keyof MmsDataset>(
  colName: K,
): Promise<MmsDataset[K]> {
  try {
    const q = query(collection(db, colName), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data()) as MmsDataset[K];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function updateHijriOffset(
  settingId: string,
  branchId: string,
  oldOffset: HijriOffset,
  newOffset: HijriOffset,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to update settings.');
  }
  const settingPath = `settings/${settingId}`;
  try {
    const updatedAt = new Date().toISOString();
    await updateDoc(doc(db, 'settings', settingId), {
      hijri_day_offset: newOffset,
      updated_at: updatedAt,
    });

    const auditId = `aud-hijri-${Date.now()}`;
    await setDoc(doc(db, 'audit_logs', auditId), {
      id: auditId,
      branch_id: branchId,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
      action: 'UPDATE',
      table_name: 'settings',
      record_id: settingId,
      old_value: `{"hijri_day_offset":${oldOffset}}`,
      new_value: `{"hijri_day_offset":${newOffset}}`,
      created_at: updatedAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, settingPath);
  }
}

export async function syncAttendanceAndSmsBatch(
  attendanceEntries: Attendance[],
  smsEntries: SmsQueueEntry[],
  branchId: string,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to sync attendance.');
  }
  if (attendanceEntries.length === 0 && smsEntries.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const att of attendanceEntries) {
      batch.set(doc(db, 'attendance', att.id), att);
    }
    for (const sms of smsEntries) {
      batch.set(doc(db, 'sms_queue', sms.id), sms);
    }
    const auditId = `aud-att-${Date.now()}`;
    batch.set(doc(db, 'audit_logs', auditId), {
      id: auditId,
      branch_id: branchId,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
      action: 'CREATE',
      table_name: 'attendance',
      record_id: `sync-${attendanceEntries.length}`,
      old_value: '{}',
      new_value: `{"attendance_synced":${attendanceEntries.length},"sms_queued":${smsEntries.length}}`,
      created_at: new Date().toISOString(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance_sms_sync');
  }
}

export async function saveHifzLogEntry(entry: HifzLog): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to save Hifz log.');
  }
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'hifz_logs', entry.id), entry);
    const auditId = `aud-hifz-${Date.now()}`;
    batch.set(doc(db, 'audit_logs', auditId), {
      id: auditId,
      branch_id: entry.branch_id,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
      action: 'CREATE',
      table_name: 'hifz_logs',
      record_id: entry.id,
      old_value: '{}',
      new_value: `{"student_id":"${entry.student_id}","para":${entry.para_number},"page":${entry.page_number},"status":"${entry.status}"}`,
      created_at: new Date().toISOString(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `hifz_logs/${entry.id}`);
  }
}

export async function saveExamMarksBatch(
  marks: ExamMark[],
  branchId: string,
  examId: string,
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Authentication required to submit exam marks.');
  }
  if (marks.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const mark of marks) {
      batch.set(doc(db, 'exam_marks', mark.id), mark);
    }
    const auditId = `aud-marks-${Date.now()}`;
    batch.set(doc(db, 'audit_logs', auditId), {
      id: auditId,
      branch_id: branchId,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
      action: 'CREATE',
      table_name: 'exam_marks',
      record_id: examId,
      old_value: '{}',
      new_value: `{"exam_id":"${examId}","marks_count":${marks.length}}`,
      created_at: new Date().toISOString(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'exam_marks_batch');
  }
}

export async function recordFeePaymentBatch(params: {
  payment: Payment;
  invoiceUpdate: Pick<StudentInvoice, 'id' | 'paid_bdt' | 'due_bdt' | 'status'>;
  fundId: string;
  newFundBalance: number;
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', params.payment.id), params.payment);
    batch.update(doc(db, 'student_invoices', params.invoiceUpdate.id), {
      paid_bdt: params.invoiceUpdate.paid_bdt,
      due_bdt: params.invoiceUpdate.due_bdt,
      status: params.invoiceUpdate.status,
    });
    batch.update(doc(db, 'fund_accounts', params.fundId), {
      balance_bdt: params.newFundBalance,
    });
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `payments/${params.payment.id}`);
  }
}

export async function applyInvoiceAdjustmentBatch(params: {
  invoiceId: string;
  waiver_bdt: number;
  fine_bdt: number;
  due_bdt: number;
  status: StudentInvoice['status'];
  adjustment_reason: string;
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'student_invoices', params.invoiceId), {
      waiver_bdt: params.waiver_bdt,
      fine_bdt: params.fine_bdt,
      due_bdt: params.due_bdt,
      status: params.status,
      adjustment_reason: params.adjustment_reason,
    });
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `student_invoices/${params.invoiceId}`);
  }
}

export async function voidPaymentBatch(params: {
  paymentId: string;
  voidReason: string;
  voidedAt: string;
  invoiceUpdate?: Pick<StudentInvoice, 'id' | 'paid_bdt' | 'due_bdt' | 'status'>;
  fundUpdate?: { id: string; balance_bdt: number };
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payments', params.paymentId), {
      is_voided: true,
      void_reason: params.voidReason,
      voided_at: params.voidedAt,
      voided_by: currentUser.uid,
      updated_at: params.voidedAt,
    });
    if (params.invoiceUpdate) {
      batch.update(doc(db, 'student_invoices', params.invoiceUpdate.id), {
        paid_bdt: params.invoiceUpdate.paid_bdt,
        due_bdt: params.invoiceUpdate.due_bdt,
        status: params.invoiceUpdate.status,
      });
    }
    if (params.fundUpdate) {
      batch.update(doc(db, 'fund_accounts', params.fundUpdate.id), {
        balance_bdt: params.fundUpdate.balance_bdt,
      });
    }
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${params.paymentId}`);
  }
}

export async function editPaymentBatch(params: {
  paymentId: string;
  amount_bdt: number;
  method: PaymentMethod;
  reference_id?: string;
  editReason: string;
  updatedAt: string;
  invoiceUpdate?: Pick<StudentInvoice, 'id' | 'paid_bdt' | 'due_bdt' | 'status'>;
  fundUpdate?: { id: string; balance_bdt: number };
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payments', params.paymentId), {
      amount_bdt: params.amount_bdt,
      method: params.method,
      reference_id: params.reference_id ?? '',
      edit_reason: params.editReason,
      updated_at: params.updatedAt,
    });
    if (params.invoiceUpdate) {
      batch.update(doc(db, 'student_invoices', params.invoiceUpdate.id), {
        paid_bdt: params.invoiceUpdate.paid_bdt,
        due_bdt: params.invoiceUpdate.due_bdt,
        status: params.invoiceUpdate.status,
      });
    }
    if (params.fundUpdate) {
      batch.update(doc(db, 'fund_accounts', params.fundUpdate.id), {
        balance_bdt: params.fundUpdate.balance_bdt,
      });
    }
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${params.paymentId}`);
  }
}

export async function recordDonationBatch(params: {
  newDonor?: Donor;
  donorUpdate?: { id: string; total_donated_bdt: number };
  donation: Donation;
  fundUpdate: { id: string; balance_bdt: number };
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    if (params.newDonor) {
      batch.set(doc(db, 'donors', params.newDonor.id), params.newDonor);
    } else if (params.donorUpdate) {
      batch.update(doc(db, 'donors', params.donorUpdate.id), {
        total_donated_bdt: params.donorUpdate.total_donated_bdt,
      });
    }
    batch.set(doc(db, 'donations', params.donation.id), params.donation);
    batch.update(doc(db, 'fund_accounts', params.fundUpdate.id), {
      balance_bdt: params.fundUpdate.balance_bdt,
    });
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `donations/${params.donation.id}`);
  }
}

export async function recordExpenseVoucherBatch(params: {
  voucher: ExpenseVoucher;
  fundUpdate?: { id: string; balance_bdt: number };
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'expense_vouchers', params.voucher.id), params.voucher);
    if (params.fundUpdate) {
      batch.update(doc(db, 'fund_accounts', params.fundUpdate.id), {
        balance_bdt: params.fundUpdate.balance_bdt,
      });
    }
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `expense_vouchers/${params.voucher.id}`);
  }
}

export async function bulkImportStudentsAndBalancesBatch(params: {
  guardians: Guardian[];
  students: Student[];
  enrollments: Enrollment[];
  invoices: StudentInvoice[];
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    for (const g of params.guardians) {
      batch.set(doc(db, 'guardians', g.id), g);
    }
    for (const s of params.students) {
      batch.set(doc(db, 'students', s.id), s);
    }
    for (const e of params.enrollments) {
      batch.set(doc(db, 'enrollments', e.id), e);
    }
    for (const inv of params.invoices) {
      batch.set(doc(db, 'student_invoices', inv.id), inv);
    }
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bulk_csv_import');
  }
}

/**
 * Fetches only public non-PII collections for the public-facing website.
 * Falls back gracefully to SEED_DATASET per collection if offline or unseeded.
 */
export async function fetchPublicWebsiteData(): Promise<Partial<MmsDataset>> {
  const result: Partial<MmsDataset> = {};
  const tasks: Array<Promise<void>> = [
    getDocs(query(collection(db, 'branches'), where('is_deleted', '==', false), limit(20)))
      .then((snap) => {
        if (!snap.empty) result.branches = snap.docs.map((d) => d.data()) as MmsDataset['branches'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'departments'), where('is_deleted', '==', false), limit(20)))
      .then((snap) => {
        if (!snap.empty) result.departments = snap.docs.map((d) => d.data()) as MmsDataset['departments'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'classes_marhalas'), where('is_deleted', '==', false), limit(40)))
      .then((snap) => {
        if (!snap.empty) result.classes_marhalas = snap.docs.map((d) => d.data()) as MmsDataset['classes_marhalas'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'fee_heads'), where('is_deleted', '==', false), limit(30)))
      .then((snap) => {
        if (!snap.empty) result.fee_heads = snap.docs.map((d) => d.data()) as MmsDataset['fee_heads'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'notices'), where('is_public', '==', true), limit(30)))
      .then((snap) => {
        if (!snap.empty) result.notices = snap.docs.map((d) => d.data()) as MmsDataset['notices'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'fatwas'), where('is_public', '==', true), limit(30)))
      .then((snap) => {
        if (!snap.empty) result.fatwas = snap.docs.map((d) => d.data()) as MmsDataset['fatwas'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'settings'), limit(10)))
      .then((snap) => {
        if (!snap.empty) result.settings = snap.docs.map((d) => d.data()) as MmsDataset['settings'];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'public_results'), where('is_published', '==', true), limit(50)))
      .then((snap) => {
        if (!snap.empty) result.public_results = snap.docs.map((d) => d.data()) as PublicResult[];
      })
      .catch(() => {}),
    getDocs(query(collection(db, 'public_transparency_summary'), where('is_public', '==', true), limit(20)))
      .then((snap) => {
        if (!snap.empty) result.public_transparency_summary = snap.docs.map((d) => d.data()) as PublicTransparencySummary[];
      })
      .catch(() => {}),
  ];
  await Promise.all(tasks);
  return result;
}

export async function submitAdmissionApplication(app: AdmissionApplication): Promise<void> {
  try {
    await setDoc(doc(db, 'admission_applications', app.id), {
      ...app,
      status: 'pending',
      is_deleted: false,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admission_applications/${app.id}`);
  }
}

export async function submitDonationPledge(pledge: DonationPledge): Promise<void> {
  try {
    await setDoc(doc(db, 'donation_pledges', pledge.id), {
      ...pledge,
      status: 'pending_verification',
      is_deleted: false,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `donation_pledges/${pledge.id}`);
  }
}

export async function submitPublicFatwaQuestion(fatwa: Fatwa): Promise<void> {
  try {
    await setDoc(doc(db, 'fatwas', fatwa.id), {
      ...fatwa,
      answer_bn: '',
      status: 'pending',
      is_public: false,
      is_deleted: false,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `fatwas/${fatwa.id}`);
  }
}

export async function updateAdmissionStatusBatch(params: {
  appId: string;
  status: AdmissionApplication['status'];
  reviewerNote?: string;
  updatedAt: string;
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'admission_applications', params.appId), {
      status: params.status,
      reviewer_note: params.reviewerNote ?? '',
      updated_at: params.updatedAt,
    });
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admission_applications/${params.appId}`);
  }
}

export async function promoteStudentsBatch(params: {
  studentUpdates: Array<{
    id: string;
    department_id?: string;
    class_marhala_id?: string;
    status?: Student['status'];
  }>;
  oldEnrollmentUpdates: Array<{
    id: string;
    status: Enrollment['status'];
  }>;
  newEnrollments: Enrollment[];
  carryForwardInvoices: StudentInvoice[];
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    for (const s of params.studentUpdates) {
      const payload: Record<string, string> = {};
      if (s.department_id) payload.department_id = s.department_id;
      if (s.class_marhala_id) payload.class_marhala_id = s.class_marhala_id;
      if (s.status) payload.status = s.status;
      if (Object.keys(payload).length > 0) {
        batch.update(doc(db, 'students', s.id), payload);
      }
    }
    for (const e of params.oldEnrollmentUpdates) {
      batch.update(doc(db, 'enrollments', e.id), { status: e.status });
    }
    for (const ne of params.newEnrollments) {
      batch.set(doc(db, 'enrollments', ne.id), ne);
    }
    for (const inv of params.carryForwardInvoices) {
      batch.set(doc(db, 'student_invoices', inv.id), inv);
    }
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'year_end_promotion_batch');
  }
}

export async function updateInstitutionSettingsBatch(params: {
  settingId: string;
  updates: Partial<
    Pick<
      Setting,
      | 'institution_name_bn'
      | 'institution_name_en'
      | 'eiin_or_befaq_code'
      | 'address_bn'
      | 'address_en'
      | 'phone'
      | 'email'
      | 'logo_url'
      | 'affiliation_type'
      | 'hijri_day_offset'
      | 'current_gregorian_year'
      | 'current_hijri_year'
      | 'updated_at'
    >
  >;
  auditLog: AuditLog;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'settings', params.settingId), params.updates);
    batch.set(doc(db, 'audit_logs', params.auditLog.id), {
      ...params.auditLog,
      user_id: currentUser.uid,
      user_email: currentUser.email ?? '',
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `settings/${params.settingId}`);
  }
}
