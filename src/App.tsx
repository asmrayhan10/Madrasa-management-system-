/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { DashboardShell } from './components/DashboardShell.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { AboutPage, DepartmentsPage } from './components/public/AboutAndDepartmentsPage.tsx';
import { AdmissionPage } from './components/public/AdmissionPage.tsx';
import { DonatePage } from './components/public/DonatePage.tsx';
import { ContactPage, FatwaPage } from './components/public/FatwaAndContactPage.tsx';
import { HomePage } from './components/public/HomePage.tsx';
import { PublicLayout, type PublicRoute } from './components/public/PublicLayout.tsx';
import { NoticesPage, ResultsPage } from './components/public/ResultsAndNoticesPage.tsx';
import { SEED_DATASET } from './data/seedData.ts';
import {
  SUPER_ADMIN_EMAIL,
  auth,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase.ts';
import { t } from './lib/i18n.ts';
import type { CsvImportRow } from './lib/csvHelper.ts';
import type { PromotionExecutionPayload } from './components/muhtamim/PromotionWizardTab.tsx';
import {
  COLLECTION_NAMES,
  applyInvoiceAdjustmentBatch,
  bulkImportStudentsAndBalancesBatch,
  checkIfDatabaseSeeded,
  editPaymentBatch,
  ensureUserProfile,
  fetchCollectionSafely,
  fetchPublicWebsiteData,
  promoteStudentsBatch,
  recordDonationBatch,
  recordExpenseVoucherBatch,
  recordFeePaymentBatch,
  saveExamMarksBatch,
  saveHifzLogEntry,
  seedDatabaseToFirestore,
  submitAdmissionApplication,
  submitDonationPledge,
  submitPublicFatwaQuestion,
  syncAttendanceAndSmsBatch,
  updateAdmissionStatusBatch,
  updateHijriOffset,
  updateInstitutionSettingsBatch,
  voidPaymentBatch,
} from './lib/mmsService.ts';
import type {
  AdmissionApplication,
  Attendance,
  AuditLog,
  Donation,
  DonationPledge,
  Donor,
  Enrollment,
  ExamMark,
  ExpenseCategory,
  ExpenseVoucher,
  Fatwa,
  FundAccount,
  Guardian,
  HifzLog,
  HijriOffset,
  Language,
  MmsDataset,
  MmsUser,
  Payment,
  PaymentMethod,
  RoleId,
  Setting,
  SmsQueueEntry,
  Student,
  StudentInvoice,
} from './types/mms.ts';

const PUBLIC_ROUTES: PublicRoute[] = [
  '/',
  '/about',
  '/departments',
  '/admission',
  '/results',
  '/notices',
  '/donate',
  '/fatwa',
  '/contact',
];

function normalizePath(raw: string): string {
  const cleaned = raw.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

function assignCollection<K extends keyof MmsDataset>(
  target: MmsDataset,
  key: K,
  value: MmsDataset[K],
): void {
  target[key] = value;
}

function AppContent() {
  const [pathname, setPathname] = useState<string>(() => normalizePath(window.location.pathname));
  const [lang, setLang] = useState<Language>('bn');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<MmsUser | null>(null);
  const [previewRole, setPreviewRole] = useState<RoleId | null>(null);
  const [rolePerspective, setRolePerspective] = useState<RoleId | null>(null);

  const [dataset, setDataset] = useState<MmsDataset>(SEED_DATASET);
  const [publicDataLoading, setPublicDataLoading] = useState(true);
  const [isSeededLive, setIsSeededLive] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const navigateTo = useCallback((targetPath: string) => {
    const normalized = normalizePath(targetPath);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPathname(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync HTML lang attribute with toggle
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Run startup Firestore connection check before loading non-PII public collections
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const reachable = await testConnection();
        if (!active || !reachable) return;
        const publicData = await fetchPublicWebsiteData();
        if (!active || Object.keys(publicData).length === 0) return;
        if (publicData.branches && publicData.branches.length > 0) {
          setIsSeededLive(true);
        }
        setDataset((prev) => ({
          ...prev,
          ...publicData,
        }));
      } finally {
        if (active) setPublicDataLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadLiveDataset = useCallback(async (role: RoleId) => {
    setIsRefreshing(true);
    setErrorMessage(null);
    try {
      const seeded = await checkIfDatabaseSeeded();
      setIsSeededLive(seeded);
      if (!seeded) {
        setDataset(SEED_DATASET);
        return;
      }

      const nextData: MmsDataset = { ...SEED_DATASET };
      const allowedKeys: (keyof MmsDataset)[] =
        role === 'super_admin'
          ? COLLECTION_NAMES
          : role === 'nazim_accountant'
            ? [
                'branches',
                'roles',
                'departments',
                'classes_marhalas',
                'guardians',
                'students',
                'enrollments',
                'attendance',
                'fee_heads',
                'fund_accounts',
                'student_invoices',
                'payments',
                'donors',
                'donations',
                'audit_logs',
                'exams',
                'notices',
                'fatwas',
                'settings',
                'sms_queue',
                'expense_vouchers',
                'admission_applications',
                'donation_pledges',
                'public_results',
                'public_transparency_summary',
              ]
            : role === 'ustaz_teacher'
              ? [
                  'branches',
                  'roles',
                  'departments',
                  'classes_marhalas',
                  'guardians',
                  'students',
                  'enrollments',
                  'attendance',
                  'hifz_logs',
                  'exams',
                  'exam_subjects',
                  'exam_marks',
                  'notices',
                  'fatwas',
                  'settings',
                  'sms_queue',
                  'public_results',
                ]
              : [
                  'branches',
                  'roles',
                  'departments',
                  'classes_marhalas',
                  'notices',
                  'fatwas',
                  'public_results',
                  'public_transparency_summary',
                ];

      await Promise.all(
        allowedKeys.map(async (key) => {
          const rows = await fetchCollectionSafely(key);
          if (rows && rows.length > 0) {
            assignCollection(nextData, key, rows);
          }
        }),
      );
      setDataset(nextData);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to load Firestore records.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        try {
          const profile = await ensureUserProfile(
            user.uid,
            user.email ?? '',
            user.displayName,
          );
          setUserProfile(profile);
          setPreviewRole(null);
          setRolePerspective(profile.role_id);
          await loadLiveDataset(profile.role_id);
          if (normalizePath(window.location.pathname) === '/login') {
            navigateTo('/dashboard');
          }
        } catch (error) {
          setErrorMessage(error instanceof Error ? error.message : 'Failed to initialize user profile.');
        }
      } else {
        setUserProfile(null);
        setRolePerspective(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadLiveDataset, navigateTo]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in failed.';
      setAuthError(message);
    }
  };

  const handleSignOut = async () => {
    setStatusMessage(null);
    setErrorMessage(null);
    if (firebaseUser) {
      await signOutUser();
    }
    setPreviewRole(null);
    setRolePerspective(null);
    navigateTo('/login');
  };

  const handleSeedDatabase = async () => {
    setIsSeeding(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      await seedDatabaseToFirestore();
      setIsSeededLive(true);
      setStatusMessage(t(lang, 'seededSuccess'));
      if (userProfile) {
        await loadLiveDataset(userProfile.role_id);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to seed database.');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleUpdateHijriOffset = async (newOffset: HijriOffset) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const targetSetting = dataset.settings[0];
    if (!targetSetting) return;

    // Optimistic preview update in local state
    setDataset((prev) => ({
      ...prev,
      settings: prev.settings.map((s) =>
        s.id === targetSetting.id ? { ...s, hijri_day_offset: newOffset } : s,
      ),
    }));

    if (firebaseUser && isSeededLive && userProfile?.role_id === 'super_admin') {
      try {
        await updateHijriOffset(
          targetSetting.id,
          targetSetting.branch_id,
          targetSetting.hijri_day_offset,
          newOffset,
        );
        setStatusMessage(
          lang === 'bn'
            ? `হিজরি দিন সমন্বয় (${newOffset}) সংরক্ষিত এবং অডিট লগে নথিভুক্ত হয়েছে।`
            : `Hijri day offset (${newOffset}) saved and recorded in audit_logs.`,
        );
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Failed to update Hijri offset.');
      }
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] flex items-center justify-center p-6">
        <p className="text-sm text-[#4B6159]">লোড হচ্ছে · Loading...</p>
      </div>
    );
  }

  const isLive = Boolean(firebaseUser && userProfile);
  const isPreview = Boolean(!isLive && previewRole);

  const handleSubmitAdmission = async (app: AdmissionApplication): Promise<void> => {
    if (isSeededLive) {
      try {
        await submitAdmissionApplication(app);
      } catch {
        // Keep printable tracking slip working even if rules reject preview/offline state
      }
    }
    setDataset((prev) => ({
      ...prev,
      admission_applications: [app, ...prev.admission_applications],
    }));
  };

  const handleSubmitDonationPledge = async (
    pledge: DonationPledge,
  ): Promise<{ persistedLive: boolean }> => {
    let persistedLive = false;
    if (isSeededLive) {
      try {
        await submitDonationPledge(pledge);
        persistedLive = true;
      } catch {
        persistedLive = false;
      }
    }
    setDataset((prev) => ({
      ...prev,
      donation_pledges: [pledge, ...prev.donation_pledges],
    }));
    return { persistedLive };
  };

  const handleSubmitPublicFatwa = async (
    fatwa: Fatwa,
  ): Promise<{ persistedLive: boolean }> => {
    let persistedLive = false;
    if (isSeededLive) {
      try {
        await submitPublicFatwaQuestion(fatwa);
        persistedLive = true;
      } catch {
        persistedLive = false;
      }
    }
    setDataset((prev) => ({
      ...prev,
      fatwas: [fatwa, ...prev.fatwas],
    }));
    return { persistedLive };
  };

  const openPortal = () => {
    if (isLive || isPreview) {
      navigateTo('/dashboard');
    } else {
      navigateTo('/login');
    }
  };

  // Management Login Route (only when signed out / not previewing)
  if (pathname === '/login' && !isLive && !isPreview) {
    return (
      <LoginScreen
        lang={lang}
        onChangeLang={setLang}
        onGoogleSignIn={handleGoogleSignIn}
        onSelectDemoPreview={(role) => {
          setPreviewRole(role);
          setRolePerspective(role);
          navigateTo('/dashboard');
        }}
        onBackToPublicSite={() => navigateTo('/')}
        authError={authError}
      />
    );
  }

  // Public Website Routes (default '/', plus /about, /departments, /admission, /results, /notices, /donate, /fatwa, /contact)
  const isDashboardPath = pathname === '/dashboard' || (pathname === '/login' && (isLive || isPreview));
  if (!isDashboardPath) {
    const publicRoute: PublicRoute = PUBLIC_ROUTES.includes(pathname as PublicRoute)
      ? (pathname as PublicRoute)
      : '/';
    const mainBranch = dataset.branches.find((b) => b.is_main && !b.is_deleted) ?? dataset.branches[0];
    const mainSetting = dataset.settings.find((s) => s.branch_id === mainBranch?.id) ?? dataset.settings[0];
    const hijriOffset: HijriOffset = mainSetting?.hijri_day_offset ?? 0;

    return (
      <PublicLayout
        route={publicRoute}
        lang={lang}
        hijriOffset={hijriOffset}
        mainBranch={mainBranch}
        mainSetting={mainSetting}
        onChangeLang={setLang}
        onNavigate={(next) => navigateTo(next)}
        onOpenPortal={openPortal}
      >
        {publicRoute === '/' && (
          <HomePage
            lang={lang}
            hijriOffset={hijriOffset}
            mainSetting={mainSetting}
            departments={dataset.departments}
            publicNotices={dataset.notices}
            transparencySummaries={dataset.public_transparency_summary}
            onNavigate={(next) => navigateTo(next)}
          />
        )}
        {publicRoute === '/about' && (
          <AboutPage lang={lang} onNavigate={(next) => navigateTo(next)} />
        )}
        {publicRoute === '/departments' && (
          <DepartmentsPage
            lang={lang}
            departments={dataset.departments}
            classes={dataset.classes_marhalas}
            feeHeads={dataset.fee_heads}
            onNavigate={(next) => navigateTo(next)}
          />
        )}
        {publicRoute === '/admission' && (
          <AdmissionPage
            lang={lang}
            hijriOffset={hijriOffset}
            branches={dataset.branches}
            departments={dataset.departments}
            classes={dataset.classes_marhalas}
            feeHeads={dataset.fee_heads}
            onSubmitAdmission={handleSubmitAdmission}
          />
        )}
        {publicRoute === '/results' && (
          <ResultsPage
            lang={lang}
            hijriOffset={hijriOffset}
            branches={dataset.branches}
            classes={dataset.classes_marhalas}
            publicResults={dataset.public_results}
            isLoading={publicDataLoading}
          />
        )}
        {publicRoute === '/notices' && (
          <NoticesPage
            lang={lang}
            hijriOffset={hijriOffset}
            notices={dataset.notices}
            isLoading={publicDataLoading}
          />
        )}
        {publicRoute === '/donate' && (
          <DonatePage
            lang={lang}
            hijriOffset={hijriOffset}
            branches={dataset.branches}
            transparencySummaries={dataset.public_transparency_summary}
            isLoading={publicDataLoading}
            onSubmitPledge={handleSubmitDonationPledge}
          />
        )}
        {publicRoute === '/fatwa' && (
          <FatwaPage
            lang={lang}
            hijriOffset={hijriOffset}
            branches={dataset.branches}
            fatwas={dataset.fatwas}
            isLoading={publicDataLoading}
            onSubmitFatwa={handleSubmitPublicFatwa}
          />
        )}
        {publicRoute === '/contact' && (
          <ContactPage lang={lang} branches={dataset.branches} mainSetting={mainSetting} />
        )}
      </PublicLayout>
    );
  }

  // Guard /dashboard for unauthenticated visitors
  if (!isLive && !isPreview) {
    return (
      <LoginScreen
        lang={lang}
        onChangeLang={setLang}
        onGoogleSignIn={handleGoogleSignIn}
        onSelectDemoPreview={(role) => {
          setPreviewRole(role);
          setRolePerspective(role);
          navigateTo('/dashboard');
        }}
        onBackToPublicSite={() => navigateTo('/')}
        authError={authError}
      />
    );
  }

  const effectiveRole: RoleId = rolePerspective ?? userProfile?.role_id ?? previewRole ?? 'student';
  const effectiveUser: MmsUser | null =
    isLive
      ? userProfile
      : SEED_DATASET.users.find((u) => u.role_id === effectiveRole) ?? null;

  const canSwitchPerspective =
    isPreview ||
    userProfile?.role_id === 'super_admin' ||
    (firebaseUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase());

  const handleSyncAttendanceAndSms = async (
    attEntries: Attendance[],
    smsEntries: SmsQueueEntry[],
  ) => {
    const canLiveWrite =
      Boolean(firebaseUser && isSeededLive && userProfile) &&
      (userProfile?.role_id === 'super_admin' ||
        userProfile?.role_id === 'nazim_accountant' ||
        userProfile?.role_id === 'ustaz_teacher');

    if (canLiveWrite) {
      await syncAttendanceAndSmsBatch(
        attEntries,
        smsEntries,
        attEntries[0]?.branch_id ?? userProfile?.branch_id ?? 'branch-dhaka-main',
      );
    }

    setDataset((prev) => ({
      ...prev,
      attendance: [
        ...prev.attendance.filter((a) => !attEntries.some((n) => n.id === a.id)),
        ...attEntries,
      ],
      sms_queue: [
        ...prev.sms_queue.filter((s) => !smsEntries.some((n) => n.id === s.id)),
        ...smsEntries,
      ],
    }));
  };

  const handleSaveHifzLog = async (entry: HifzLog) => {
    const canLiveWrite =
      Boolean(firebaseUser && isSeededLive && userProfile) &&
      (userProfile?.role_id === 'super_admin' ||
        userProfile?.role_id === 'nazim_accountant' ||
        userProfile?.role_id === 'ustaz_teacher');

    if (canLiveWrite) {
      await saveHifzLogEntry(entry);
    }

    setDataset((prev) => ({
      ...prev,
      hifz_logs: [entry, ...prev.hifz_logs.filter((h) => h.id !== entry.id)],
    }));
  };

  const handleSubmitExamMarks = async (marks: ExamMark[], examId: string) => {
    const canLiveWrite =
      Boolean(firebaseUser && isSeededLive && userProfile) &&
      (userProfile?.role_id === 'super_admin' ||
        userProfile?.role_id === 'nazim_accountant' ||
        userProfile?.role_id === 'ustaz_teacher');

    if (canLiveWrite) {
      await saveExamMarksBatch(
        marks,
        marks[0]?.branch_id ?? userProfile?.branch_id ?? 'branch-dhaka-main',
        examId,
      );
    }

    setDataset((prev) => ({
      ...prev,
      exam_marks: [
        ...prev.exam_marks.filter((m) => !marks.some((n) => n.id === m.id)),
        ...marks,
      ],
    }));
  };

  const canLiveFinanceWrite =
    Boolean(firebaseUser && isSeededLive && userProfile) &&
    (userProfile?.role_id === 'super_admin' || userProfile?.role_id === 'nazim_accountant');

  const actorUid = userProfile?.id ?? effectiveUser?.id ?? 'demo-nazim';
  const actorEmail = userProfile?.email ?? effectiveUser?.email ?? 'nazim.demo@darululum-bd.edu.bd';

  const makeAuditLog = (
    branchId: string,
    action: AuditLog['action'],
    tableName: string,
    recordId: string,
    oldObj: Record<string, unknown>,
    newObj: Record<string, unknown>,
  ): AuditLog => ({
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    branch_id: branchId,
    user_id: actorUid,
    user_email: actorEmail,
    action,
    table_name: tableName,
    record_id: recordId,
    old_value: JSON.stringify(oldObj).slice(0, 1990),
    new_value: JSON.stringify(newObj).slice(0, 1990),
    created_at: new Date().toISOString(),
  });

  const handleRecordPayment = async (params: {
    invoice: StudentInvoice;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
  }): Promise<Payment> => {
    const { invoice, amountBdt, method, referenceId } = params;
    const nowIso = new Date().toISOString();
    const feeHead = dataset.fee_heads.find((f) => f.id === invoice.fee_head_id);
    const fundId = feeHead?.fund_account_id ?? 'fund-general';
    const fund = dataset.fund_accounts.find((f) => f.id === fundId);
    const nextReceiptNum = `RCP-${new Date().getFullYear()}-${String(dataset.payments.length + 1).padStart(3, '0')}`;

    const payment: Payment = {
      id: `pay-${Date.now()}`,
      branch_id: invoice.branch_id,
      invoice_id: invoice.id,
      student_id: invoice.student_id,
      fund_account_id: fundId,
      receipt_number: nextReceiptNum,
      amount_bdt: amountBdt,
      method,
      reference_id: referenceId || undefined,
      collected_by: actorUid,
      paid_at: nowIso,
      is_voided: false,
      is_deleted: false,
      created_at: nowIso,
    };

    const newPaid = invoice.paid_bdt + amountBdt;
    const newDue = Math.max(0, invoice.due_bdt - amountBdt);
    const newStatus: StudentInvoice['status'] = newDue === 0 ? 'paid' : 'partial';
    const newFundBalance = (fund?.balance_bdt ?? 0) + amountBdt;

    const auditLog = makeAuditLog(
      invoice.branch_id,
      'CREATE',
      'payments',
      payment.id,
      { invoice_due_bdt: invoice.due_bdt },
      { receipt_number: nextReceiptNum, amount_bdt: amountBdt, method, reference_id: referenceId || null, invoice_id: invoice.id },
    );

    if (canLiveFinanceWrite) {
      await recordFeePaymentBatch({
        payment,
        invoiceUpdate: { id: invoice.id, paid_bdt: newPaid, due_bdt: newDue, status: newStatus },
        fundId,
        newFundBalance,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      payments: [payment, ...prev.payments],
      student_invoices: prev.student_invoices.map((inv) =>
        inv.id === invoice.id ? { ...inv, paid_bdt: newPaid, due_bdt: newDue, status: newStatus } : inv,
      ),
      fund_accounts: prev.fund_accounts.map((f) =>
        f.id === fundId ? { ...f, balance_bdt: newFundBalance } : f,
      ),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));

    return payment;
  };

  const handleAdjustInvoice = async (params: {
    invoice: StudentInvoice;
    waiverBdt: number;
    fineBdt: number;
    reason: string;
  }): Promise<void> => {
    const { invoice, waiverBdt, fineBdt, reason } = params;
    const netTotal = Math.max(0, invoice.amount_bdt - waiverBdt + fineBdt);
    const newDue = Math.max(0, netTotal - invoice.paid_bdt);
    const newStatus: StudentInvoice['status'] =
      newDue === 0 && waiverBdt >= invoice.amount_bdt
        ? 'waived'
        : newDue === 0
          ? 'paid'
          : invoice.paid_bdt > 0
            ? 'partial'
            : 'unpaid';

    const auditLog = makeAuditLog(
      invoice.branch_id,
      'UPDATE',
      'student_invoices',
      invoice.id,
      { waiver_bdt: invoice.waiver_bdt ?? 0, fine_bdt: invoice.fine_bdt ?? 0, due_bdt: invoice.due_bdt },
      { waiver_bdt: waiverBdt, fine_bdt: fineBdt, due_bdt: newDue, reason },
    );

    if (canLiveFinanceWrite) {
      await applyInvoiceAdjustmentBatch({
        invoiceId: invoice.id,
        waiver_bdt: waiverBdt,
        fine_bdt: fineBdt,
        due_bdt: newDue,
        status: newStatus,
        adjustment_reason: reason,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      student_invoices: prev.student_invoices.map((inv) =>
        inv.id === invoice.id
          ? {
              ...inv,
              waiver_bdt: waiverBdt,
              fine_bdt: fineBdt,
              due_bdt: newDue,
              status: newStatus,
              adjustment_reason: reason,
            }
          : inv,
      ),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));
  };

  const handleVoidPayment = async (payment: Payment, reason: string): Promise<void> => {
    const nowIso = new Date().toISOString();
    const invoice = dataset.student_invoices.find((i) => i.id === payment.invoice_id);
    const fund = dataset.fund_accounts.find((f) => f.id === payment.fund_account_id);

    const invoiceUpdate = invoice
      ? (() => {
          const newPaid = Math.max(0, invoice.paid_bdt - payment.amount_bdt);
          const netTotal = Math.max(0, invoice.amount_bdt - (invoice.waiver_bdt ?? 0) + (invoice.fine_bdt ?? 0));
          const newDue = Math.max(0, netTotal - newPaid);
          const newStatus: StudentInvoice['status'] =
            newPaid === 0 ? 'unpaid' : newDue === 0 ? 'paid' : 'partial';
          return { id: invoice.id, paid_bdt: newPaid, due_bdt: newDue, status: newStatus };
        })()
      : undefined;

    const fundUpdate = fund
      ? { id: fund.id, balance_bdt: Math.max(0, fund.balance_bdt - payment.amount_bdt) }
      : undefined;

    const auditLog = makeAuditLog(
      payment.branch_id,
      'VOID',
      'payments',
      payment.id,
      { receipt_number: payment.receipt_number, amount_bdt: payment.amount_bdt, method: payment.method, is_voided: false },
      { receipt_number: payment.receipt_number, is_voided: true, void_reason: reason },
    );

    if (canLiveFinanceWrite) {
      await voidPaymentBatch({
        paymentId: payment.id,
        voidReason: reason,
        voidedAt: nowIso,
        invoiceUpdate,
        fundUpdate,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === payment.id
          ? { ...p, is_voided: true, void_reason: reason, voided_at: nowIso, voided_by: actorUid, updated_at: nowIso }
          : p,
      ),
      student_invoices: invoiceUpdate
        ? prev.student_invoices.map((inv) =>
            inv.id === invoiceUpdate.id ? { ...inv, ...invoiceUpdate } : inv,
          )
        : prev.student_invoices,
      fund_accounts: fundUpdate
        ? prev.fund_accounts.map((f) =>
            f.id === fundUpdate.id ? { ...f, balance_bdt: fundUpdate.balance_bdt } : f,
          )
        : prev.fund_accounts,
      audit_logs: [auditLog, ...prev.audit_logs],
    }));
  };

  const handleEditPayment = async (
    payment: Payment,
    updates: { amountBdt: number; method: PaymentMethod; referenceId: string; reason: string },
  ): Promise<void> => {
    const nowIso = new Date().toISOString();
    const delta = updates.amountBdt - payment.amount_bdt;
    const invoice = dataset.student_invoices.find((i) => i.id === payment.invoice_id);
    const fund = dataset.fund_accounts.find((f) => f.id === payment.fund_account_id);

    const invoiceUpdate = invoice
      ? (() => {
          const newPaid = Math.max(0, invoice.paid_bdt + delta);
          const netTotal = Math.max(0, invoice.amount_bdt - (invoice.waiver_bdt ?? 0) + (invoice.fine_bdt ?? 0));
          const newDue = Math.max(0, netTotal - newPaid);
          const newStatus: StudentInvoice['status'] =
            newDue === 0 ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';
          return { id: invoice.id, paid_bdt: newPaid, due_bdt: newDue, status: newStatus };
        })()
      : undefined;

    const fundUpdate = fund
      ? { id: fund.id, balance_bdt: Math.max(0, fund.balance_bdt + delta) }
      : undefined;

    const auditLog = makeAuditLog(
      payment.branch_id,
      'UPDATE',
      'payments',
      payment.id,
      { amount_bdt: payment.amount_bdt, method: payment.method, reference_id: payment.reference_id ?? '' },
      { amount_bdt: updates.amountBdt, method: updates.method, reference_id: updates.referenceId, edit_reason: updates.reason },
    );

    if (canLiveFinanceWrite) {
      await editPaymentBatch({
        paymentId: payment.id,
        amount_bdt: updates.amountBdt,
        method: updates.method,
        reference_id: updates.referenceId,
        editReason: updates.reason,
        updatedAt: nowIso,
        invoiceUpdate,
        fundUpdate,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === payment.id
          ? {
              ...p,
              amount_bdt: updates.amountBdt,
              method: updates.method,
              reference_id: updates.referenceId || undefined,
              edit_reason: updates.reason,
              updated_at: nowIso,
            }
          : p,
      ),
      student_invoices: invoiceUpdate
        ? prev.student_invoices.map((inv) =>
            inv.id === invoiceUpdate.id ? { ...inv, ...invoiceUpdate } : inv,
          )
        : prev.student_invoices,
      fund_accounts: fundUpdate
        ? prev.fund_accounts.map((f) =>
            f.id === fundUpdate.id ? { ...f, balance_bdt: fundUpdate.balance_bdt } : f,
          )
        : prev.fund_accounts,
      audit_logs: [auditLog, ...prev.audit_logs],
    }));
  };

  const handleRecordDonation = async (params: {
    donorId?: string;
    newDonorNameBn?: string;
    newDonorNameEn?: string;
    newDonorPhone?: string;
    fundId: string;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
    purposeBn: string;
    isAnonymous: boolean;
  }): Promise<{ donation: Donation; donor?: Donor; fund: FundAccount }> => {
    const nowIso = new Date().toISOString();
    const fund = dataset.fund_accounts.find((f) => f.id === params.fundId) ?? dataset.fund_accounts[0];
    const prefix =
      fund.type === 'zakat'
        ? 'ZKT'
        : fund.type === 'lillah_boarding'
          ? 'LIL'
          : fund.type === 'sadaqah'
            ? 'SDQ'
            : fund.type === 'construction'
              ? 'CON'
              : 'DON';
    const receiptNumber = `${prefix}-${new Date().getFullYear()}-${String(dataset.donations.length + 101).padStart(3, '0')}`;

    let resolvedDonor: Donor | undefined = params.donorId
      ? dataset.donors.find((d) => d.id === params.donorId)
      : undefined;
    let newDonor: Donor | undefined;
    let donorUpdate: { id: string; total_donated_bdt: number } | undefined;

    if (!resolvedDonor) {
      newDonor = {
        id: `dnr-${Date.now()}`,
        branch_id: fund.branch_id,
        name_bn: params.isAnonymous ? 'গোপন দাতা' : params.newDonorNameBn || 'সম্মানিত দাতা',
        name_en: params.isAnonymous ? 'Anonymous Donor' : params.newDonorNameEn || 'Patron Donor',
        phone: params.newDonorPhone || undefined,
        donor_type: 'individual',
        total_donated_bdt: params.amountBdt,
        is_deleted: false,
        created_at: nowIso,
      };
      resolvedDonor = newDonor;
    } else {
      donorUpdate = {
        id: resolvedDonor.id,
        total_donated_bdt: resolvedDonor.total_donated_bdt + params.amountBdt,
      };
    }

    const donation: Donation = {
      id: `don-${Date.now()}`,
      branch_id: fund.branch_id,
      donor_id: resolvedDonor.id,
      fund_account_id: fund.id,
      receipt_number: receiptNumber,
      amount_bdt: params.amountBdt,
      method: params.method,
      reference_id: params.referenceId || undefined,
      purpose_bn: params.purposeBn,
      is_anonymous: params.isAnonymous,
      recorded_by: actorUid,
      donated_at: nowIso,
      is_deleted: false,
      created_at: nowIso,
    };

    const fundUpdate = { id: fund.id, balance_bdt: fund.balance_bdt + params.amountBdt };
    const auditLog = makeAuditLog(
      fund.branch_id,
      'CREATE',
      'donations',
      donation.id,
      { fund_balance_bdt: fund.balance_bdt },
      { receipt_number: receiptNumber, fund_type: fund.type, amount_bdt: params.amountBdt, method: params.method },
    );

    if (canLiveFinanceWrite) {
      await recordDonationBatch({ newDonor, donorUpdate, donation, fundUpdate, auditLog });
    }

    setDataset((prev) => ({
      ...prev,
      donors: newDonor
        ? [newDonor, ...prev.donors]
        : donorUpdate
          ? prev.donors.map((d) =>
              d.id === donorUpdate.id ? { ...d, total_donated_bdt: donorUpdate.total_donated_bdt } : d,
            )
          : prev.donors,
      donations: [donation, ...prev.donations],
      fund_accounts: prev.fund_accounts.map((f) =>
        f.id === fundUpdate.id ? { ...f, balance_bdt: fundUpdate.balance_bdt } : f,
      ),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));

    return { donation, donor: resolvedDonor, fund: { ...fund, balance_bdt: fundUpdate.balance_bdt } };
  };

  const handleRecordExpenseVoucher = async (params: {
    fundId: string;
    category: ExpenseCategory;
    payeeName: string;
    descriptionBn: string;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
  }): Promise<{ voucher: ExpenseVoucher; fund: FundAccount }> => {
    const nowIso = new Date().toISOString();
    const fund = dataset.fund_accounts.find((f) => f.id === params.fundId) ?? dataset.fund_accounts[0];
    const voucherNumber = `VCH-${new Date().getFullYear()}-${String(dataset.expense_vouchers.length + 1).padStart(3, '0')}`;

    const voucher: ExpenseVoucher = {
      id: `exp-${Date.now()}`,
      branch_id: fund.branch_id,
      fund_account_id: fund.id,
      voucher_number: voucherNumber,
      category: params.category,
      payee_name: params.payeeName,
      description_bn: params.descriptionBn,
      amount_bdt: params.amountBdt,
      method: params.method,
      reference_id: params.referenceId || undefined,
      status: 'approved',
      recorded_by: actorUid,
      vouchered_at: nowIso,
      is_deleted: false,
      created_at: nowIso,
    };

    const fundUpdate = { id: fund.id, balance_bdt: Math.max(0, fund.balance_bdt - params.amountBdt) };
    const auditLog = makeAuditLog(
      fund.branch_id,
      'CREATE',
      'expense_vouchers',
      voucher.id,
      { fund_balance_bdt: fund.balance_bdt },
      { voucher_number: voucherNumber, fund_type: fund.type, amount_bdt: params.amountBdt, category: params.category },
    );

    if (canLiveFinanceWrite) {
      await recordExpenseVoucherBatch({ voucher, fundUpdate, auditLog });
    }

    setDataset((prev) => ({
      ...prev,
      expense_vouchers: [voucher, ...prev.expense_vouchers],
      fund_accounts: prev.fund_accounts.map((f) =>
        f.id === fundUpdate.id ? { ...f, balance_bdt: fundUpdate.balance_bdt } : f,
      ),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));

    return { voucher, fund: { ...fund, balance_bdt: fundUpdate.balance_bdt } };
  };

  const handleBulkImportCsv = async (validRows: CsvImportRow[]): Promise<number> => {
    const nowIso = new Date().toISOString();
    const targetBranch = userProfile?.branch_id ?? 'branch-dhaka-main';
    const stamp = Date.now();

    const guardians: Guardian[] = [];
    const students: Student[] = [];
    const enrollments: Enrollment[] = [];
    const invoices: StudentInvoice[] = [];

    validRows.forEach((row, idx) => {
      const cls = dataset.classes_marhalas.find((c) => c.id === row.class_marhala_id);
      const deptId = cls?.department_id ?? 'dept-hifz';
      const branchId = cls?.branch_id ?? targetBranch;
      const gId = `grd-csv-${stamp}-${idx}`;
      const sId = `stu-csv-${stamp}-${idx}`;
      const eId = `enr-csv-${stamp}-${idx}`;

      guardians.push({
        id: gId,
        branch_id: branchId,
        name_bn: row.guardian_name_bn,
        name_en: row.guardian_name_bn,
        relation: 'পিতা / অভিভাবক',
        phone: row.guardian_phone,
        is_deleted: false,
        created_at: nowIso,
      });

      students.push({
        id: sId,
        branch_id: branchId,
        student_code: row.student_code,
        guardian_id: gId,
        department_id: deptId,
        class_marhala_id: row.class_marhala_id,
        name_bn: row.name_bn,
        name_en: row.name_en,
        gender: 'male',
        is_boarding: row.is_boarding,
        is_lillah_scholarship: row.is_lillah_scholarship,
        status: 'active',
        is_deleted: false,
        created_at: nowIso,
      });

      enrollments.push({
        id: eId,
        branch_id: branchId,
        student_id: sId,
        class_marhala_id: row.class_marhala_id,
        gregorian_year: '2026',
        hijri_year: '1447-1448',
        roll_number: row.roll_number,
        registration_number: `IMP-${stamp.toString().slice(-4)}-${idx + 1}`,
        status: 'enrolled',
        is_deleted: false,
        created_at: nowIso,
      });

      if (row.opening_due_bdt > 0) {
        invoices.push({
          id: `inv-csv-${stamp}-${idx}`,
          branch_id: branchId,
          student_id: sId,
          enrollment_id: eId,
          fee_head_id: row.is_boarding ? 'fee-boarding' : 'fee-tuition',
          invoice_number: `INV-CSV-${stamp.toString().slice(-4)}-${idx + 1}`,
          billing_month: row.billing_month,
          amount_bdt: row.opening_due_bdt,
          waiver_bdt: 0,
          fine_bdt: 0,
          paid_bdt: 0,
          due_bdt: row.opening_due_bdt,
          status: 'unpaid',
          due_date: nowIso.slice(0, 10),
          is_deleted: false,
          created_at: nowIso,
        });
      }
    });

    const auditLog = makeAuditLog(
      targetBranch,
      'CREATE',
      'students',
      `csv-import-${validRows.length}`,
      {},
      { students_imported: students.length, opening_invoices_created: invoices.length },
    );

    if (canLiveFinanceWrite) {
      await bulkImportStudentsAndBalancesBatch({ guardians, students, enrollments, invoices, auditLog });
    }

    setDataset((prev) => ({
      ...prev,
      guardians: [...guardians, ...prev.guardians],
      students: [...students, ...prev.students],
      enrollments: [...enrollments, ...prev.enrollments],
      student_invoices: [...invoices, ...prev.student_invoices],
      audit_logs: [auditLog, ...prev.audit_logs],
    }));

    return students.length;
  };

  const canLiveSuperAdminWrite =
    Boolean(firebaseUser && isSeededLive && userProfile) &&
    userProfile?.role_id === 'super_admin';

  const handleSaveSettings = async (
    settingId: string,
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
      >
    >,
  ): Promise<void> => {
    const existingSetting = dataset.settings.find((s) => s.id === settingId);
    const updatedAt = new Date().toISOString();
    const payload = { ...updates, updated_at: updatedAt };

    const auditLog = makeAuditLog(
      existingSetting?.branch_id ?? 'branch-dhaka-main',
      'UPDATE',
      'settings',
      settingId,
      existingSetting
        ? {
            institution_name_en: existingSetting.institution_name_en,
            affiliation_type: existingSetting.affiliation_type ?? 'both',
            hijri_day_offset: existingSetting.hijri_day_offset,
          }
        : {},
      {
        institution_name_en: updates.institution_name_en ?? existingSetting?.institution_name_en ?? '',
        affiliation_type: updates.affiliation_type ?? existingSetting?.affiliation_type ?? 'both',
        hijri_day_offset: updates.hijri_day_offset ?? existingSetting?.hijri_day_offset ?? 0,
      },
    );

    if (canLiveSuperAdminWrite) {
      await updateInstitutionSettingsBatch({ settingId, updates: payload, auditLog });
    }

    setDataset((prev) => ({
      ...prev,
      settings: prev.settings.map((s) => (s.id === settingId ? { ...s, ...payload } : s)),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));
  };

  const handleUpdateAdmissionStatus = async (
    app: AdmissionApplication,
    status: AdmissionApplication['status'],
    reviewerNote: string,
  ): Promise<void> => {
    const updatedAt = new Date().toISOString();
    const auditLog = makeAuditLog(
      app.branch_id,
      status === 'approved' ? 'APPROVE' : 'UPDATE',
      'admission_applications',
      app.id,
      { tracking_id: app.tracking_id, status: app.status },
      { tracking_id: app.tracking_id, status, reviewer_note: reviewerNote },
    );

    if (canLiveSuperAdminWrite || canLiveFinanceWrite) {
      await updateAdmissionStatusBatch({
        appId: app.id,
        status,
        reviewerNote,
        updatedAt,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      admission_applications: prev.admission_applications.map((item) =>
        item.id === app.id
          ? { ...item, status, reviewer_note: reviewerNote, updated_at: updatedAt }
          : item,
      ),
      audit_logs: [auditLog, ...prev.audit_logs],
    }));
  };

  const handleExecutePromotion = async (payload: PromotionExecutionPayload) => {
    const nowIso = new Date().toISOString();
    const stamp = Date.now();
    const targetClass = dataset.classes_marhalas.find((c) => c.id === payload.targetClassId);
    const branchId = targetClass?.branch_id ?? userProfile?.branch_id ?? 'branch-dhaka-main';

    const studentUpdates: Array<{
      id: string;
      department_id?: string;
      class_marhala_id?: string;
      status?: Student['status'];
    }> = [];
    const oldEnrollmentUpdates: Array<{
      id: string;
      status: Enrollment['status'];
    }> = [];
    const newEnrollments: Enrollment[] = [];
    const carryForwardInvoices: StudentInvoice[] = [];

    let promoted = 0;
    let graduated = 0;
    let dropped = 0;
    let held = 0;
    let carryForwardTotalBdt = 0;

    payload.decisions.forEach((dec, idx) => {
      const stu = dataset.students.find((s) => s.id === dec.studentId);
      if (!stu) return;

      const oldEnrollment = dataset.enrollments.find(
        (e) =>
          !e.is_deleted &&
          e.student_id === stu.id &&
          e.class_marhala_id === payload.sourceClassId,
      );

      if (dec.action === 'promote') {
        promoted += 1;
        studentUpdates.push({
          id: stu.id,
          class_marhala_id: payload.targetClassId,
          department_id: targetClass?.department_id ?? stu.department_id,
          status: 'active',
        });
        if (oldEnrollment) {
          oldEnrollmentUpdates.push({ id: oldEnrollment.id, status: 'promoted' });
        }
        const newEnrId = `enr-prm-${stamp}-${idx}`;
        newEnrollments.push({
          id: newEnrId,
          branch_id: stu.branch_id,
          student_id: stu.id,
          guardian_user_id: stu.guardian_user_id,
          class_marhala_id: payload.targetClassId,
          gregorian_year: payload.targetGregorianYear,
          hijri_year: payload.targetHijriYear,
          roll_number: String(idx + 1).padStart(2, '0'),
          registration_number:
            oldEnrollment?.registration_number ?? `REG-${payload.targetGregorianYear}-${idx + 1}`,
          status: 'enrolled',
          is_deleted: false,
          created_at: nowIso,
        });

        if (payload.carryForwardUnpaid && dec.unpaidDueBdt > 0) {
          carryForwardTotalBdt += dec.unpaidDueBdt;
          carryForwardInvoices.push({
            id: `inv-cf-${stamp}-${idx}`,
            branch_id: stu.branch_id,
            student_id: stu.id,
            enrollment_id: newEnrId,
            fee_head_id: 'fee-tuition',
            invoice_number: `INV-CF-${payload.targetGregorianYear}-${stamp.toString().slice(-3)}-${idx + 1}`,
            billing_month: `${payload.targetGregorianYear}-01`,
            hijri_month: payload.targetHijriYear,
            amount_bdt: dec.unpaidDueBdt,
            waiver_bdt: 0,
            fine_bdt: 0,
            adjustment_reason: `Carry forward from ${payload.sourceGregorianYear}`,
            paid_bdt: 0,
            due_bdt: dec.unpaidDueBdt,
            status: 'unpaid',
            due_date: `${payload.targetGregorianYear}-01-15`,
            is_deleted: false,
            created_at: nowIso,
          });
        }
      } else if (dec.action === 'graduate') {
        graduated += 1;
        studentUpdates.push({ id: stu.id, status: 'graduated' });
        if (oldEnrollment) {
          oldEnrollmentUpdates.push({ id: oldEnrollment.id, status: 'completed' });
        }
      } else if (dec.action === 'dropout') {
        dropped += 1;
        studentUpdates.push({ id: stu.id, status: 'transferred' });
        if (oldEnrollment) {
          oldEnrollmentUpdates.push({ id: oldEnrollment.id, status: 'withdrawn' });
        }
      } else {
        held += 1;
      }
    });

    const auditLog = makeAuditLog(
      branchId,
      'UPDATE',
      'enrollments',
      `promotion-${payload.sourceClassId}-${payload.targetGregorianYear}`,
      { source_class: payload.sourceClassId, source_year: payload.sourceGregorianYear },
      {
        target_class: payload.targetClassId,
        target_year: payload.targetGregorianYear,
        promoted,
        graduated,
        dropped,
        held,
        carry_forward_bdt: carryForwardTotalBdt,
      },
    );

    if (canLiveSuperAdminWrite) {
      await promoteStudentsBatch({
        studentUpdates,
        oldEnrollmentUpdates,
        newEnrollments,
        carryForwardInvoices,
        auditLog,
      });
    }

    setDataset((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        const upd = studentUpdates.find((u) => u.id === s.id);
        return upd ? { ...s, ...upd } : s;
      }),
      enrollments: [
        ...newEnrollments,
        ...prev.enrollments.map((e) => {
          const upd = oldEnrollmentUpdates.find((u) => u.id === e.id);
          return upd ? { ...e, status: upd.status } : e;
        }),
      ],
      student_invoices: [...carryForwardInvoices, ...prev.student_invoices],
      audit_logs: [auditLog, ...prev.audit_logs],
    }));

    return {
      promoted,
      graduated,
      dropped,
      held,
      carryForwardInvoices: carryForwardInvoices.length,
      carryForwardTotalBdt,
    };
  };

  return (
    <DashboardShell
      lang={lang}
      onChangeLang={setLang}
      mode={isLive ? 'live' : 'preview'}
      activeUser={effectiveUser}
      activeRole={effectiveRole}
      onChangeRolePerspective={setRolePerspective}
      canSwitchPerspective={canSwitchPerspective}
      dataset={dataset}
      isSeededLive={isSeededLive}
      isSeeding={isSeeding}
      isRefreshing={isRefreshing}
      statusMessage={statusMessage}
      errorMessage={errorMessage}
      onSeedDatabase={handleSeedDatabase}
      onRefreshData={() => loadLiveDataset(userProfile?.role_id ?? effectiveRole)}
      onUpdateHijriOffset={handleUpdateHijriOffset}
      onSyncAttendanceAndSms={handleSyncAttendanceAndSms}
      onSaveHifzLog={handleSaveHifzLog}
      onSubmitExamMarks={handleSubmitExamMarks}
      onRecordPayment={handleRecordPayment}
      onAdjustInvoice={handleAdjustInvoice}
      onVoidPayment={handleVoidPayment}
      onEditPayment={handleEditPayment}
      onRecordDonation={handleRecordDonation}
      onRecordExpenseVoucher={handleRecordExpenseVoucher}
      onBulkImportCsv={handleBulkImportCsv}
      onSaveSettings={handleSaveSettings}
      onUpdateAdmissionStatus={handleUpdateAdmissionStatus}
      onExecutePromotion={handleExecutePromotion}
      onOpenPublicSite={() => navigateTo('/')}
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
