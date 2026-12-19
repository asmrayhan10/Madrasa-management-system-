import {
  Building2,
  ClipboardCheck,
  Database,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  TableProperties,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SCHEMA_REGISTRY } from '../data/schemaRegistry.ts';
import type { CsvImportRow } from '../lib/csvHelper.ts';
import { formatAdjustedHijriDate, formatGregorianDate } from '../lib/hijri.ts';
import { ROLE_LABELS, formatBdt, t } from '../lib/i18n.ts';
import type {
  AdmissionApplication,
  Attendance,
  Donation,
  Donor,
  ExamMark,
  ExpenseCategory,
  ExpenseVoucher,
  FundAccount,
  HifzLog,
  HijriOffset,
  Language,
  MmsDataset,
  MmsUser,
  Payment,
  PaymentMethod,
  RoleId,
  SchemaDomain,
  Setting,
  SmsQueueEntry,
  StudentInvoice,
} from '../types/mms.ts';
import { AccountantPanel } from './accountant/AccountantPanel.tsx';
import { MuhtamimPanel } from './muhtamim/MuhtamimPanel.tsx';
import type { PromotionExecutionPayload } from './muhtamim/PromotionWizardTab.tsx';
import { UstazPanel } from './ustaz/UstazPanel.tsx';

type NavSection = 'muhtamim' | 'accountant' | 'ustaz' | 'overview' | 'schema' | 'records' | 'rbac';

interface DashboardShellProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  mode: 'live' | 'preview';
  activeUser: MmsUser | null;
  activeRole: RoleId;
  onChangeRolePerspective: (role: RoleId) => void;
  canSwitchPerspective: boolean;
  dataset: MmsDataset;
  isSeededLive: boolean;
  isSeeding: boolean;
  isRefreshing: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  onSeedDatabase: () => Promise<void>;
  onRefreshData: () => Promise<void>;
  onUpdateHijriOffset: (offset: HijriOffset) => Promise<void>;
  onSyncAttendanceAndSms: (att: Attendance[], sms: SmsQueueEntry[]) => Promise<void>;
  onSaveHifzLog: (entry: HifzLog) => Promise<void>;
  onSubmitExamMarks: (marks: ExamMark[], examId: string) => Promise<void>;
  onRecordPayment: (params: {
    invoice: StudentInvoice;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
  }) => Promise<Payment>;
  onAdjustInvoice: (params: {
    invoice: StudentInvoice;
    waiverBdt: number;
    fineBdt: number;
    reason: string;
  }) => Promise<void>;
  onVoidPayment: (payment: Payment, reason: string) => Promise<void>;
  onEditPayment: (
    payment: Payment,
    updates: { amountBdt: number; method: PaymentMethod; referenceId: string; reason: string },
  ) => Promise<void>;
  onRecordDonation: (params: {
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
  }) => Promise<{ donation: Donation; donor?: Donor; fund: FundAccount }>;
  onRecordExpenseVoucher: (params: {
    fundId: string;
    category: ExpenseCategory;
    payeeName: string;
    descriptionBn: string;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
  }) => Promise<{ voucher: ExpenseVoucher; fund: FundAccount }>;
  onBulkImportCsv: (validRows: CsvImportRow[]) => Promise<number>;
  onSaveSettings: (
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
  ) => Promise<void>;
  onUpdateAdmissionStatus: (
    app: AdmissionApplication,
    status: AdmissionApplication['status'],
    reviewerNote: string,
  ) => Promise<void>;
  onExecutePromotion: (payload: PromotionExecutionPayload) => Promise<{
    promoted: number;
    graduated: number;
    dropped: number;
    held: number;
    carryForwardInvoices: number;
    carryForwardTotalBdt: number;
  }>;
  onOpenPublicSite?: () => void;
  onSignOut: () => void;
}

const DOMAIN_FILTERS: { id: SchemaDomain | 'all'; bn: string; en: string }[] = [
  { id: 'all', bn: 'সব (২৯)', en: 'All (29)' },
  { id: 'core', bn: 'মৌলিক ও RBAC', en: 'Core & RBAC' },
  { id: 'academic', bn: 'একাডেমিক ও হিফজ', en: 'Academic & Hifz' },
  { id: 'finance', bn: 'অর্থ ও স্বচ্ছতা', en: 'Finance & Audit' },
  { id: 'exams', bn: 'পরীক্ষা ও ফলাফল', en: 'Exams & Results' },
  { id: 'portal', bn: 'নোটিশ ও ফতোয়া', en: 'Notices & Fatwa' },
];

const INSPECTABLE_COLLECTIONS: { key: keyof MmsDataset; bn: string; en: string }[] = [
  { key: 'branches', bn: 'শাখা', en: 'Branches' },
  { key: 'departments', bn: 'বিভাগ', en: 'Departments' },
  { key: 'classes_marhalas', bn: 'শ্রেণি/মারহালা', en: 'Classes & Marhalas' },
  { key: 'students', bn: 'ছাত্র', en: 'Students' },
  { key: 'hifz_logs', bn: 'হিফজ লগ', en: 'Hifz Logs' },
  { key: 'fund_accounts', bn: 'তহবিল হিসাব', en: 'Fund Accounts' },
  { key: 'fee_heads', bn: 'ফি খাত', en: 'Fee Heads' },
  { key: 'expense_vouchers', bn: 'ব্যয় ভাউচার', en: 'Expense Vouchers' },
  { key: 'audit_logs', bn: 'অডিট লগ', en: 'Audit Logs' },
  { key: 'exam_marks', bn: 'ফলাফল', en: 'Exam Marks' },
  { key: 'fatwas', bn: 'ফতোয়া', en: 'Fatwas' },
  { key: 'notices', bn: 'নোটিশ', en: 'Notices' },
  { key: 'sms_queue', bn: 'এসএমএস কিউ', en: 'SMS Queue' },
];

export function DashboardShell({
  lang,
  onChangeLang,
  mode,
  activeUser,
  activeRole,
  onChangeRolePerspective,
  canSwitchPerspective,
  dataset,
  isSeededLive,
  isSeeding,
  isRefreshing,
  statusMessage,
  errorMessage,
  onSeedDatabase,
  onRefreshData,
  onUpdateHijriOffset,
  onSyncAttendanceAndSms,
  onSaveHifzLog,
  onSubmitExamMarks,
  onRecordPayment,
  onAdjustInvoice,
  onVoidPayment,
  onEditPayment,
  onRecordDonation,
  onRecordExpenseVoucher,
  onBulkImportCsv,
  onSaveSettings,
  onUpdateAdmissionStatus,
  onExecutePromotion,
  onOpenPublicSite,
  onSignOut,
}: DashboardShellProps) {
  const canAccessMuhtamimPanel = activeRole === 'super_admin';

  const canAccessAccountantPanel =
    activeRole === 'nazim_accountant' || activeRole === 'super_admin';

  const canAccessUstazPanel =
    activeRole === 'ustaz_teacher' ||
    activeRole === 'super_admin' ||
    activeRole === 'nazim_accountant';

  const [section, setSection] = useState<NavSection>(() =>
    activeRole === 'super_admin'
      ? 'muhtamim'
      : activeRole === 'nazim_accountant'
        ? 'accountant'
        : activeRole === 'ustaz_teacher'
          ? 'ustaz'
          : 'overview',
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
  const [domainFilter, setDomainFilter] = useState<SchemaDomain | 'all'>('all');
  const [schemaQuery, setSchemaQuery] = useState('');
  const [activeCollection, setActiveCollection] = useState<keyof MmsDataset>('classes_marhalas');

  useEffect(() => {
    if (activeRole === 'super_admin') {
      setSection('muhtamim');
    } else if (activeRole === 'nazim_accountant') {
      setSection('accountant');
    } else if (activeRole === 'ustaz_teacher') {
      setSection('ustaz');
    } else if (
      (!canAccessMuhtamimPanel && section === 'muhtamim') ||
      (!canAccessUstazPanel && section === 'ustaz') ||
      (!canAccessAccountantPanel && section === 'accountant')
    ) {
      setSection('overview');
    }
  }, [activeRole, canAccessMuhtamimPanel, canAccessUstazPanel, canAccessAccountantPanel]);

  const mainSetting = useMemo(() => {
    const targetBranch = selectedBranchId === 'all' ? 'branch-dhaka-main' : selectedBranchId;
    return dataset.settings.find((s) => s.branch_id === targetBranch) ?? dataset.settings[0];
  }, [dataset.settings, selectedBranchId]);

  const hijriOffset: HijriOffset = mainSetting?.hijri_day_offset ?? 0;
  const adjustedHijriDate = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianDate = formatGregorianDate(lang);

  const filteredSchema = useMemo(() => {
    const q = schemaQuery.trim().toLowerCase();
    return SCHEMA_REGISTRY.filter((table) => {
      if (domainFilter !== 'all' && table.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        table.name.toLowerCase().includes(q) ||
        table.label_bn.toLowerCase().includes(q) ||
        table.label_en.toLowerCase().includes(q) ||
        table.keyFields.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [domainFilter, schemaQuery]);

  const filterByBranch = <T extends { branch_id?: string }>(rows: T[]): T[] => {
    if (selectedBranchId === 'all') return rows;
    return rows.filter((r) => !r.branch_id || r.branch_id === selectedBranchId);
  };

  const totalFundBalance = useMemo(() => {
    return filterByBranch(dataset.fund_accounts).reduce(
      (sum, f) => sum + (f.is_deleted ? 0 : f.balance_bdt),
      0,
    );
  }, [dataset.fund_accounts, selectedBranchId]);

  const activeStudentsCount = useMemo(() => {
    return filterByBranch(dataset.students).filter((s) => !s.is_deleted).length;
  }, [dataset.students, selectedBranchId]);

  const roleAccessibleTables = useMemo(() => {
    return SCHEMA_REGISTRY.filter((table) => table.allowedRoles.includes(activeRole));
  }, [activeRole]);

  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
    ...(canAccessMuhtamimPanel
      ? [
          {
            id: 'muhtamim' as NavSection,
            label: lang === 'bn' ? 'মুহতামিম প্যানেল' : 'Muhtamim Panel',
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(canAccessAccountantPanel
      ? [
          {
            id: 'accountant' as NavSection,
            label: lang === 'bn' ? 'নাজিম ও হিসাব প্যানেল' : 'Accountant Panel',
            icon: Landmark,
          },
        ]
      : []),
    ...(canAccessUstazPanel
      ? [
          {
            id: 'ustaz' as NavSection,
            label: lang === 'bn' ? 'উস্তায প্যানেল' : 'Ustaz Panel',
            icon: ClipboardCheck,
          },
        ]
      : []),
    { id: 'overview', label: t(lang, 'navOverview'), icon: LayoutDashboard },
    { id: 'schema', label: t(lang, 'navSchema'), icon: Database },
    { id: 'records', label: t(lang, 'navRecords'), icon: TableProperties },
    { id: 'rbac', label: t(lang, 'navRbac'), icon: ShieldCheck },
  ];

  const activeSectionLabel =
    navItems.find((n) => n.id === section)?.label ?? t(lang, 'navOverview');

  const canViewCollection = (colName: keyof MmsDataset) => {
    const meta = SCHEMA_REGISTRY.find((s) => s.name === colName);
    if (!meta) return true;
    return meta.allowedRoles.includes(activeRole);
  };

  const renderRecordsTable = () => {
    if (!canViewCollection(activeCollection)) {
      return (
        <div className="p-10 text-center bg-white border border-[#DCE3DF] rounded-xl">
          <ShieldCheck className="w-6 h-6 text-[#9B6A26] mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-[#111C18]">
            {t(lang, 'permissionDeniedNote')}
          </p>
          <p className="mt-1 text-xs text-[#4B6159]">
            {lang === 'bn' ? ROLE_LABELS[activeRole].bn : ROLE_LABELS[activeRole].en}
          </p>
        </div>
      );
    }

    const rows = filterByBranch(
      dataset[activeCollection] as unknown as Array<Record<string, unknown>>,
    );
    if (rows.length === 0) {
      return (
        <div className="p-10 text-center bg-white border border-[#DCE3DF] rounded-xl text-sm text-[#4B6159]">
          {t(lang, 'emptyState')}
        </div>
      );
    }

    const renderHeadersAndRows = () => {
      switch (activeCollection) {
        case 'branches':
          return {
            headers: [lang === 'bn' ? 'কোড' : 'Code', lang === 'bn' ? 'শাখার নাম' : 'Branch Name', lang === 'bn' ? 'শহর' : 'City', lang === 'bn' ? 'ফোন' : 'Phone'],
            cells: (r: Record<string, unknown>) => [
              String(r.code ?? ''),
              String(lang === 'bn' ? r.name_bn : r.name_en),
              String(r.city ?? ''),
              String(r.phone ?? '—'),
            ],
          };
        case 'departments':
          return {
            headers: [lang === 'bn' ? 'কোড' : 'Code', lang === 'bn' ? 'বিভাগ' : 'Department', lang === 'bn' ? 'কারিকুলাম' : 'Curriculum', lang === 'bn' ? 'বিভাগীয় প্রধান' : 'Head'],
            cells: (r: Record<string, unknown>) => [
              String(r.code ?? ''),
              String(lang === 'bn' ? r.name_bn : r.name_en),
              String(r.curriculum ?? ''),
              String(r.head_name_bn ?? '—'),
            ],
          };
        case 'classes_marhalas':
          return {
            headers: [lang === 'bn' ? 'শ্রেণি / মারহালা' : 'Class / Marhala', lang === 'bn' ? 'পদ্ধতি' : 'System', lang === 'bn' ? 'গ্রেডিং স্কিম' : 'Grading', lang === 'bn' ? 'ক্রম' : 'Order'],
            cells: (r: Record<string, unknown>) => [
              String(lang === 'bn' ? r.name_bn : r.name_en),
              r.system_type === 'alia' ? (lang === 'bn' ? 'আলিয়া' : 'Alia') : (lang === 'bn' ? 'কওমি / বেফাক' : 'Qawmi / Befaq'),
              r.grading_scheme === 'gpa_5' ? 'GPA-5 / Letter' : (lang === 'bn' ? 'মুমতাজ / মেধাক্রম' : 'Division / Merit'),
              String(r.level_order ?? ''),
            ],
          };
        case 'students':
          return {
            headers: [lang === 'bn' ? 'কোড' : 'Code', lang === 'bn' ? 'ছাত্রের নাম' : 'Student Name', lang === 'bn' ? 'আবাসিক' : 'Boarding', lang === 'bn' ? 'লিল্লাহ বৃত্তি' : 'Lillah'],
            cells: (r: Record<string, unknown>) => [
              String(r.student_code ?? ''),
              String(lang === 'bn' ? r.name_bn : r.name_en),
              r.is_boarding ? (lang === 'bn' ? 'হ্যাঁ (হোস্টেল)' : 'Yes (Hostel)') : (lang === 'bn' ? 'না (অনাবাসিক)' : 'Day Scholar'),
              r.is_lillah_scholarship ? (lang === 'bn' ? 'হ্যাঁ' : 'Yes') : (lang === 'bn' ? 'না' : 'No'),
            ],
          };
        case 'hifz_logs':
          return {
            headers: [lang === 'bn' ? 'তারিখ' : 'Date', lang === 'bn' ? 'পারা / পৃষ্ঠা' : 'Para / Page', lang === 'bn' ? 'সবক' : 'Sabaq', lang === 'bn' ? 'মঞ্জিল / আমপারা' : 'Manzil / Ampara', lang === 'bn' ? 'মান' : 'Status'],
            cells: (r: Record<string, unknown>) => [
              String(r.date ?? ''),
              `${String(r.para_number ?? '')} / ${String(r.page_number ?? '')}`,
              String(r.sabaq ?? ''),
              String(r.manzil_ampara ?? ''),
              String(r.status ?? ''),
            ],
          };
        case 'fund_accounts':
          return {
            headers: [lang === 'bn' ? 'তহবিলের নাম' : 'Fund Account', lang === 'bn' ? 'ধরন' : 'Type', lang === 'bn' ? 'সংরক্ষিত' : 'Restricted', lang === 'bn' ? 'স্থিতি (BDT)' : 'Balance (BDT)'],
            cells: (r: Record<string, unknown>) => [
              String(lang === 'bn' ? r.name_bn : r.name_en),
              String(r.type ?? ''),
              r.is_restricted ? (lang === 'bn' ? 'হ্যাঁ (শরঈ পৃথক)' : 'Yes (Segregated)') : (lang === 'bn' ? 'সাধারণ' : 'General'),
              formatBdt(Number(r.balance_bdt ?? 0), lang),
            ],
          };
        case 'fee_heads':
          return {
            headers: [lang === 'bn' ? 'কোড' : 'Code', lang === 'bn' ? 'ফি খাত' : 'Fee Head', lang === 'bn' ? 'পর্যায়' : 'Frequency', lang === 'bn' ? 'পরিমাণ (BDT)' : 'Amount (BDT)'],
            cells: (r: Record<string, unknown>) => [
              String(r.code ?? ''),
              String(lang === 'bn' ? r.name_bn : r.name_en),
              String(r.frequency ?? ''),
              formatBdt(Number(r.default_amount_bdt ?? 0), lang),
            ],
          };
        case 'audit_logs':
          return {
            headers: [lang === 'bn' ? 'সময়' : 'Timestamp', lang === 'bn' ? 'কাজ' : 'Action', lang === 'bn' ? 'টেবিল' : 'Table', lang === 'bn' ? 'রেকর্ড আইডি' : 'Record ID', lang === 'bn' ? 'নতুন মান' : 'New Value'],
            cells: (r: Record<string, unknown>) => [
              String(r.created_at ?? '').slice(0, 19).replace('T', ' '),
              String(r.action ?? ''),
              String(r.table_name ?? ''),
              String(r.record_id ?? ''),
              String(r.new_value ?? '—'),
            ],
          };
        case 'exam_marks':
          return {
            headers: [lang === 'bn' ? 'ছাত্র আইডি' : 'Student', lang === 'bn' ? 'পদ্ধতি' : 'System', lang === 'bn' ? 'নম্বর' : 'Marks', lang === 'bn' ? 'গ্রেড / বিভাগ' : 'Grade / Division'],
            cells: (r: Record<string, unknown>) => [
              String(r.student_id ?? ''),
              r.system_type === 'alia_gpa' ? 'Alia GPA-5' : 'Qawmi Division',
              String(r.marks_obtained ?? ''),
              r.system_type === 'alia_gpa'
                ? `${String(r.letter_grade ?? '')} (GPA ${String(r.gpa_point ?? '')})`
                : `${String(r.qawmi_division ?? '')} · #${String(r.merit_position ?? '')}`,
            ],
          };
        case 'fatwas':
          return {
            headers: [lang === 'bn' ? 'ফতোয়া নং' : 'Fatwa No', lang === 'bn' ? 'প্রশ্ন' : 'Question', lang === 'bn' ? 'উত্তর' : 'Answer', lang === 'bn' ? 'অবস্থা' : 'Status'],
            cells: (r: Record<string, unknown>) => [
              String(r.fatwa_number ?? ''),
              String(lang === 'bn' ? r.question_bn : r.question_en ?? r.question_bn),
              String(lang === 'bn' ? r.answer_bn : r.answer_en ?? r.answer_bn),
              String(r.status ?? ''),
            ],
          };
        case 'notices':
          return {
            headers: [lang === 'bn' ? 'তারিখ' : 'Date', lang === 'bn' ? 'শিরোনাম' : 'Title', lang === 'bn' ? 'ধরন' : 'Category', lang === 'bn' ? 'দৃশ্যমানতা' : 'Visibility'],
            cells: (r: Record<string, unknown>) => [
              String(r.published_at ?? ''),
              String(lang === 'bn' ? r.title_bn : r.title_en),
              String(r.category ?? ''),
              r.is_public ? (lang === 'bn' ? 'পাবলিক' : 'Public') : (lang === 'bn' ? 'অভ্যন্তরীণ' : 'Internal'),
            ],
          };
        case 'sms_queue':
          return {
            headers: [lang === 'bn' ? 'তারিখ' : 'Date', lang === 'bn' ? 'অভিভাবক ফোন' : 'Phone', lang === 'bn' ? 'বার্তা' : 'Message', lang === 'bn' ? 'অবস্থা' : 'Status'],
            cells: (r: Record<string, unknown>) => [
              String(r.date ?? ''),
              String(r.guardian_phone ?? ''),
              String(r.message_bn ?? ''),
              String(r.status ?? ''),
            ],
          };
        case 'expense_vouchers':
          return {
            headers: [lang === 'bn' ? 'ভাউচার নং' : 'Voucher', lang === 'bn' ? 'প্রাপক' : 'Payee', lang === 'bn' ? 'খাত' : 'Category', lang === 'bn' ? 'অবস্থা' : 'Status', lang === 'bn' ? 'পরিমাণ (BDT)' : 'Amount (BDT)'],
            cells: (r: Record<string, unknown>) => [
              String(r.voucher_number ?? ''),
              String(r.payee_name ?? ''),
              String(r.category ?? ''),
              String(r.status ?? ''),
              formatBdt(Number(r.amount_bdt ?? 0), lang),
            ],
          };
        default:
          return {
            headers: ['ID', lang === 'bn' ? 'শাখা' : 'Branch'],
            cells: (r: Record<string, unknown>) => [String(r.id ?? ''), String(r.branch_id ?? '—')],
          };
      }
    };

    const config = renderHeadersAndRows();

    return (
      <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DCE3DF] bg-[#F8FAF9]">
                {config.headers.map((header, idx) => (
                  <th
                    key={header}
                    className={`px-4 py-3 text-xs font-semibold text-[#4B6159] whitespace-nowrap ${
                      idx === config.headers.length - 1 &&
                      (activeCollection === 'fund_accounts' || activeCollection === 'fee_heads' || activeCollection === 'expense_vouchers')
                        ? 'text-right'
                        : ''
                    }`}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0]">
              {rows.map((row, rowIdx) => {
                const cells = config.cells(row);
                return (
                  <tr key={String(row.id ?? rowIdx)} className="hover:bg-[#F9FBFA] transition-colors">
                    {cells.map((cell, cellIdx) => (
                      <td
                        key={`${String(row.id ?? rowIdx)}-${cellIdx}`}
                        className={`px-4 py-3 text-sm text-[#111C18] ${
                          cellIdx === 0 || activeCollection === 'audit_logs' ? 'font-mono text-xs tabular-nums' : 'tabular-nums'
                        } ${
                          cellIdx === cells.length - 1 &&
                          (activeCollection === 'fund_accounts' || activeCollection === 'fee_heads' || activeCollection === 'expense_vouchers')
                            ? 'text-right font-mono'
                            : ''
                        } max-w-xs truncate`}
                        title={cell}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className={`min-h-screen bg-[#F6F8F7] flex flex-col lg:flex-row ${lang === 'en' ? 'lang-en' : ''}`}>
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-40 bg-black/45"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar (Slide-over drawer on mobile, static on desktop) */}
      <aside
        className={`no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 fixed lg:static inset-y-0 left-0 z-50 w-[260px] shrink-0 bg-[#10241D] text-[#EEF4F1] flex flex-col justify-between transition-transform duration-200`}
      >
        <div>
          <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {mainSetting?.logo_url && mainSetting.logo_url.startsWith('https://') ? (
                <img
                  src={mainSetting.logo_url}
                  alt=""
                  className="w-6 h-6 rounded bg-white object-contain p-0.5 shrink-0"
                />
              ) : (
                <Building2 className="w-5 h-5 text-[#D4B47C] shrink-0" aria-hidden="true" />
              )}
              <span className="text-base font-semibold tracking-tight whitespace-nowrap truncate">
                {lang === 'bn'
                  ? mainSetting?.institution_name_bn || t(lang, 'brand')
                  : mainSetting?.institution_name_en || t(lang, 'brand')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center text-[#C7D8D1] hover:text-white rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-white/12 text-white'
                      : 'text-[#B9CBC4] hover:text-white hover:bg-white/6'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Branch Context */}
          <div className="px-4 py-4 mx-3 mt-4 border-t border-white/10">
            <label htmlFor="branch-select" className="block text-xs text-[#9AB3AA] mb-2">
              {lang === 'bn' ? 'সক্রিয় শাখা' : 'Active Branch'}
            </label>
            <select
              id="branch-select"
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-xs bg-[#173329] text-white border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4B47C]"
            >
              <option value="all">{t(lang, 'allBranches')}</option>
              {dataset.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {lang === 'bn' ? branch.name_bn : branch.name_en}
                </option>
              ))}
            </select>

            {canSwitchPerspective && (
              <div className="mt-4">
                <label htmlFor="role-perspective" className="block text-xs text-[#9AB3AA] mb-2">
                  {t(lang, 'switchPerspective')}
                </label>
                <select
                  id="role-perspective"
                  value={activeRole}
                  onChange={(e) => onChangeRolePerspective(e.target.value as RoleId)}
                  className="w-full min-h-[44px] px-3 py-2 text-xs bg-[#173329] text-white border border-white/15 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#D4B47C]"
                >
                  {(Object.keys(ROLE_LABELS) as RoleId[]).map((roleId) => (
                    <option key={roleId} value={roleId}>
                      {lang === 'bn' ? ROLE_LABELS[roleId].shortBn : ROLE_LABELS[roleId].shortEn}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Session Footer */}
        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs text-[#C7D8D1]">
            <p className="font-medium text-white truncate">
              {activeUser ? (lang === 'bn' ? activeUser.name_bn : activeUser.name_en) : ROLE_LABELS[activeRole].bn}
            </p>
            <p className="mt-0.5 text-[#9AB3AA] font-mono text-[11px] truncate">
              {mode === 'live' ? t(lang, 'liveMode') : t(lang, 'previewMode')} · {lang === 'bn' ? ROLE_LABELS[activeRole].shortBn : ROLE_LABELS[activeRole].shortEn}
            </p>
          </div>
          {onOpenPublicSite && (
            <button
              type="button"
              onClick={onOpenPublicSite}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#D4B47C] border border-[#D4B47C]/30 hover:bg-white/8 rounded-lg transition-colors whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'পাবলিক ওয়েবসাইট' : 'Public Website'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E5ECE9] bg-white/8 hover:bg-white/14 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{mode === 'live' ? t(lang, 'signOut') : t(lang, 'backToLogin')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Compact on mobile, single row) */}
        <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#DCE3DF] px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#111C18] hover:bg-[#F3F6F4] rounded-lg shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-[#111C18] whitespace-nowrap truncate">
              {activeSectionLabel}
            </h1>
            <span className="hidden md:inline text-[#B3C2BC]" aria-hidden="true">/</span>
            <span className="hidden md:inline text-xs text-[#4B6159] font-mono tabular-nums whitespace-nowrap">
              {adjustedHijriDate} · {gregorianDate}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center p-1 bg-[#EDF1EF] rounded-lg" role="group" aria-label="Language switch">
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'bn' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'
                }`}
              >
                EN
              </button>
            </div>

            {mode === 'live' && (
              <button
                type="button"
                onClick={onRefreshData}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="hidden sm:inline">{t(lang, 'refreshData')}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {statusMessage && (
            <div className="px-4 py-3 text-sm bg-[#ECF5F1] border border-[#C2DCD0] text-[#0D4D38] rounded-lg">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="px-4 py-3 text-sm bg-[#FDF2F2] border border-[#F5C6C6] text-[#9B1C1C] rounded-lg">
              {errorMessage}
            </div>
          )}

          {/* MUHTAMIM / SUPER ADMIN PANEL SECTION */}
          {section === 'muhtamim' && canAccessMuhtamimPanel && (
            <MuhtamimPanel
              lang={lang}
              branchId={selectedBranchId}
              hijriOffset={hijriOffset}
              setting={mainSetting}
              dataset={dataset}
              onUpdateHijriOffset={onUpdateHijriOffset}
              onSaveSettings={onSaveSettings}
              onUpdateAdmissionStatus={onUpdateAdmissionStatus}
              onExecutePromotion={onExecutePromotion}
            />
          )}

          {/* ACCOUNTANT / NAZIM PANEL SECTION */}
          {section === 'accountant' && canAccessAccountantPanel && (
            <AccountantPanel
              lang={lang}
              branchId={selectedBranchId}
              actorId={activeUser?.id ?? 'demo-nazim'}
              dataset={dataset}
              setting={mainSetting}
              onRecordPayment={onRecordPayment}
              onAdjustInvoice={onAdjustInvoice}
              onVoidPayment={onVoidPayment}
              onEditPayment={onEditPayment}
              onRecordDonation={onRecordDonation}
              onRecordExpenseVoucher={onRecordExpenseVoucher}
              onBulkImport={onBulkImportCsv}
            />
          )}

          {/* USTAZ PANEL SECTION */}
          {section === 'ustaz' && canAccessUstazPanel && (
            <UstazPanel
              lang={lang}
              branchId={selectedBranchId}
              actorId={activeUser?.id ?? 'demo-ustaz'}
              mode={mode}
              activeRole={activeRole}
              dataset={dataset}
              onSyncAttendanceAndSms={onSyncAttendanceAndSms}
              onSaveHifzLog={onSaveHifzLog}
              onSubmitExamMarks={onSubmitExamMarks}
            />
          )}

          {/* OVERVIEW SECTION */}
          {section === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
                  <p className="text-xs text-[#4B6159]">{t(lang, 'totalCollections')}</p>
                  <p className="mt-2 text-2xl font-semibold text-[#111C18] font-mono tabular-nums">
                    {SCHEMA_REGISTRY.length}
                  </p>
                  <p className="mt-1 text-xs text-[#647B72]">
                    {roleAccessibleTables.length} {lang === 'bn' ? 'টি এই রোলে দৃশ্যমান' : 'accessible in role'}
                  </p>
                </div>

                <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
                  <p className="text-xs text-[#4B6159]">{t(lang, 'totalBranches')}</p>
                  <p className="mt-2 text-2xl font-semibold text-[#111C18] font-mono tabular-nums">
                    {dataset.branches.filter((b) => !b.is_deleted).length}
                  </p>
                  <p className="mt-1 text-xs text-[#647B72]">
                    {lang === 'bn' ? 'সকল টেবিলে branch_id প্রস্তুত' : 'branch_id ready across tables'}
                  </p>
                </div>

                <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
                  <p className="text-xs text-[#4B6159]">{t(lang, 'totalStudents')}</p>
                  <p className="mt-2 text-2xl font-semibold text-[#111C18] font-mono tabular-nums">
                    {activeStudentsCount}
                  </p>
                  <p className="mt-1 text-xs text-[#647B72]">
                    {dataset.classes_marhalas.length} {lang === 'bn' ? 'টি আলিয়া ও কওমি শ্রেণি' : 'Alia & Qawmi classes'}
                  </p>
                </div>

                <div className="bg-white border border-[#DCE3DF] rounded-xl p-5">
                  <p className="text-xs text-[#4B6159]">{t(lang, 'totalFundBalance')}</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0F5C43] font-mono tabular-nums">
                    {canViewCollection('fund_accounts')
                      ? formatBdt(totalFundBalance, lang)
                      : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#647B72]">
                    {canViewCollection('fund_accounts')
                      ? (lang === 'bn' ? '৫টি পৃথক তহবিল (যাকাত/লিল্লাহসহ)' : '5 segregated Islamic funds')
                      : t(lang, 'permissionDeniedNote')}
                  </p>
                </div>
              </div>

              {/* Controls Row: Seed Database + Hijri Moon Sighting Offset */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-white border border-[#DCE3DF] rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#111C18]">
                      {lang === 'bn' ? 'ডেটাবেস প্রস্তুতকরণ ও বাংলাদেশি নমুনা তথ্য' : 'Database Setup & Seed Controls'}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#4B6159] leading-relaxed">
                      {lang === 'bn'
                        ? 'আলিয়া ও কওমি/বেফাক শ্রেণি, হিফজ লগ, যাকাত/সাদাকাহ/লিল্লাহ তহবিল, ব্যয় ভাউচার, দারুল ইফতা ফতোয়া, ভর্তি আবেদন, অনুদান অঙ্গীকার ও বাংলাদেশ ২০২৬ অডিট লগসহ ২৯টি কালেকশনে নমুনা তথ্য সংরক্ষণ করুন।'
                        : 'Populate all 29 collections with realistic Bangladeshi Alia & Qawmi/Befaq classes, Hifz logs, segregated funds, expense vouchers, Fatwa Q&A, public admissions/results, and an immutable BD 2026 audit trail.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#EEF2F0]">
                    {mode === 'live' && activeRole === 'super_admin' ? (
                      <button
                        type="button"
                        onClick={onSeedDatabase}
                        disabled={isSeeding}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                      >
                        {isSeeding ? t(lang, 'seeding') : isSeededLive ? t(lang, 'seedButton') : t(lang, 'seedButton')}
                      </button>
                    ) : (
                      <span className="text-xs text-[#4B6159]">
                        {t(lang, 'seedAdminOnly')}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => setSection('schema')}
                      className="px-4 py-2 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-lg transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'navSchema')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection('records')}
                      className="px-4 py-2 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-lg transition-colors whitespace-nowrap"
                    >
                      {t(lang, 'navRecords')}
                    </button>
                  </div>
                </div>

                {/* Hijri Day Offset Setting (-1, 0, +1) */}
                <div className="lg:col-span-5 bg-white border border-[#DCE3DF] rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#111C18]">
                      {t(lang, 'hijriOffsetLabel')}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#4B6159]">
                      {lang === 'bn'
                        ? 'বাংলাদেশে স্থানীয় চাঁদ দেখার ভিত্তিতে হিজরি তারিখ সমন্বয় করুন।'
                        : 'Adjust Hijri calendar date for local moon sighting in Bangladesh.'}
                    </p>
                  </div>

                  <div>
                    <p className="text-lg font-semibold text-[#0F5C43] font-mono tabular-nums">
                      {adjustedHijriDate}
                    </p>
                    <div className="mt-3 flex items-center gap-1 p-1 bg-[#EDF1EF] rounded-lg w-fit">
                      {([-1, 0, 1] as HijriOffset[]).map((val) => (
                        <button
                          key={val}
                          type="button"
                          disabled={mode === 'live' && activeRole !== 'super_admin'}
                          onClick={() => onUpdateHijriOffset(val)}
                          className={`px-3.5 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-50 ${
                            hijriOffset === val
                              ? 'bg-white text-[#111C18] shadow-xs'
                              : 'text-[#4B6159] hover:text-[#111C18]'
                          }`}
                        >
                          {val > 0 ? `+${val}` : val} {t(lang, 'hijriDay')}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Schema Summary List */}
              <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#EEF2F0] flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#111C18]">
                    {lang === 'bn' ? 'সক্রিয় ভূমিকার অনুমতিপ্রাপ্ত কালেকশন' : 'Collections Accessible to Active Role'}
                  </h2>
                  <span className="text-xs text-[#4B6159] font-mono tabular-nums">
                    {lang === 'bn' ? ROLE_LABELS[activeRole].bn : ROLE_LABELS[activeRole].en}
                  </span>
                </div>
                <div className="divide-y divide-[#EEF2F0]">
                  {roleAccessibleTables.slice(0, 8).map((table) => (
                    <div
                      key={table.name}
                      className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-[#F9FBFA]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#111C18]">
                            {lang === 'bn' ? table.label_bn : table.label_en}
                          </span>
                          <span className="text-xs font-mono text-[#5B7068]">
                            {table.name}
                          </span>
                        </div>
                        <p className="text-xs text-[#4B6159] truncate">
                          {lang === 'bn' ? table.description_bn : table.description_en}
                        </p>
                      </div>
                      <span className="text-xs text-[#5B7068] font-mono tabular-nums shrink-0">
                        {table.immutable
                          ? t(lang, 'immutable')
                          : table.hasSoftDelete
                            ? t(lang, 'softDelete')
                            : 'config'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* SCHEMA REGISTRY SECTION */}
          {section === 'schema' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECEA] rounded-lg">
                  {DOMAIN_FILTERS.map((df) => (
                    <button
                      key={df.id}
                      type="button"
                      onClick={() => setDomainFilter(df.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        domainFilter === df.id
                          ? 'bg-white text-[#111C18] shadow-xs'
                          : 'text-[#4B6159] hover:text-[#111C18]'
                      }`}
                    >
                      {lang === 'bn' ? df.bn : df.en}
                    </button>
                  ))}
                </div>

                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-[#6B8078] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    value={schemaQuery}
                    onChange={(e) => setSchemaQuery(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE3DF] bg-[#F8FAF9]">
                        <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                          {lang === 'bn' ? 'টেবিল / কালেকশন' : 'Table / Collection'}
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                          {lang === 'bn' ? 'মূল ফিল্ড' : 'Key Fields'}
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#4B6159] whitespace-nowrap">
                          {lang === 'bn' ? 'বৈশিষ্ট্য' : 'Safeguards'}
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-[#4B6159] text-right whitespace-nowrap">
                          {lang === 'bn' ? 'ফিল্ড সংখ্যা' : 'Fields'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F0]">
                      {filteredSchema.map((table) => (
                        <tr key={table.name} className="hover:bg-[#F9FBFA] transition-colors">
                          <td className="px-4 py-3.5 align-top">
                            <p className="text-sm font-medium text-[#111C18]">
                              {lang === 'bn' ? table.label_bn : table.label_en}
                            </p>
                            <p className="text-xs font-mono text-[#0F5C43] mt-0.5">
                              {table.name}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="text-xs font-mono text-[#3E524B]">
                              {table.keyFields.join(', ')}
                            </p>
                            <p className="text-xs text-[#647B72] mt-1">
                              {lang === 'bn' ? table.description_bn : table.description_en}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs text-[#4B6159] whitespace-nowrap">
                            {[
                              table.hasBranchId ? 'branch_id' : null,
                              table.hasSoftDelete ? 'soft_delete' : null,
                              table.immutable ? 'immutable' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'global'}
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs font-mono tabular-nums text-right text-[#111C18]">
                            {table.fieldCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SEEDED RECORDS EXPLORER */}
          {section === 'records' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECEA] rounded-lg">
                {INSPECTABLE_COLLECTIONS.map((col) => (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => setActiveCollection(col.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      activeCollection === col.key
                        ? 'bg-white text-[#111C18] shadow-xs'
                        : 'text-[#4B6159] hover:text-[#111C18]'
                    }`}
                  >
                    {lang === 'bn' ? col.bn : col.en}
                  </button>
                ))}
              </div>
              {renderRecordsTable()}
            </div>
          )}

          {/* RBAC MATRIX SECTION */}
          {section === 'rbac' && (
            <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EEF2F0]">
                <h2 className="text-base font-semibold text-[#111C18]">
                  {lang === 'bn' ? 'ভূমিকা-ভিত্তিক প্রবেশাধিকার ম্যাট্রিক্স (RBAC)' : 'Role-Based Access Control Matrix'}
                </h2>
                <p className="mt-1 text-xs text-[#4B6159]">
                  {lang === 'bn'
                    ? 'সার্ভার-সাইড Firestore Security Rules দ্বারা যাচাইকৃত ও সুরক্ষিত।'
                    : 'Enforced server-side via hardened Firestore Security Rules.'}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DCE3DF] bg-[#F8FAF9]">
                      <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                        {lang === 'bn' ? 'কালেকশন' : 'Collection'}
                      </th>
                      {(Object.keys(ROLE_LABELS) as RoleId[]).map((roleId) => (
                        <th key={roleId} className="px-4 py-3 text-xs font-semibold text-[#4B6159] text-center whitespace-nowrap">
                          {lang === 'bn' ? ROLE_LABELS[roleId].shortBn : ROLE_LABELS[roleId].shortEn}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0]">
                    {SCHEMA_REGISTRY.map((table) => (
                      <tr key={table.name} className="hover:bg-[#F9FBFA]">
                        <td className="px-4 py-2.5 text-xs font-mono text-[#111C18] whitespace-nowrap">
                          {table.name}
                        </td>
                        {(Object.keys(ROLE_LABELS) as RoleId[]).map((roleId) => {
                          const allowed = table.allowedRoles.includes(roleId);
                          return (
                            <td
                              key={`${table.name}-${roleId}`}
                              className={`px-4 py-2.5 text-xs text-center font-medium ${
                                allowed ? 'text-[#0F5C43]' : 'text-[#A0B0A9]'
                              }`}
                            >
                              {allowed ? (lang === 'bn' ? 'অনুমোদিত' : 'Allow') : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
