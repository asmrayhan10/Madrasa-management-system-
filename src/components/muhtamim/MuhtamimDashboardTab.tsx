import { ArrowRight, Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { formatBdt } from '../../lib/i18n.ts';
import type {
  AdmissionApplication,
  HijriOffset,
  Language,
  MmsDataset,
} from '../../types/mms.ts';

interface MuhtamimDashboardTabProps {
  lang: Language;
  branchId: string;
  hijriOffset: HijriOffset;
  dataset: MmsDataset;
  onUpdateAdmissionStatus: (
    app: AdmissionApplication,
    status: AdmissionApplication['status'],
    reviewerNote: string,
  ) => Promise<void>;
  onJumpToTab: (tab: 'cards' | 'promotion' | 'settings') => void;
}

export function MuhtamimDashboardTab({
  lang,
  branchId,
  hijriOffset,
  dataset,
  onUpdateAdmissionStatus,
  onJumpToTab,
}: MuhtamimDashboardTabProps) {
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const inBranch = <T extends { branch_id?: string }>(rows: T[]): T[] =>
    branchId === 'all' ? rows : rows.filter((r) => !r.branch_id || r.branch_id === branchId);

  // 1. Today's Attendance % (falls back cleanly to latest recorded date if today has none)
  const attendanceStats = useMemo(() => {
    const activeAtt = inBranch(dataset.attendance).filter((a) => !a.is_deleted);
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayRows = activeAtt.filter((a) => a.date === todayIso);
    const latestDate = activeAtt.reduce<string>((max, r) => (r.date > max ? r.date : max), '');
    const targetRows = todayRows.length > 0 ? todayRows : activeAtt.filter((a) => rDateEq(a.date, latestDate));
    const total = targetRows.length;
    const presentOrLate = targetRows.filter((a) => a.status === 'present' || a.status === 'late').length;
    const absent = targetRows.filter((a) => a.status === 'absent').length;
    const leave = targetRows.filter((a) => a.status === 'leave').length;
    const pct = total > 0 ? Math.round((presentOrLate / total) * 100) : 0;
    return {
      date: todayRows.length > 0 ? todayIso : latestDate || todayIso,
      isToday: todayRows.length > 0,
      total,
      presentOrLate,
      absent,
      leave,
      pct,
    };
  }, [dataset.attendance, branchId]);

  // 2. Monthly Fee Collection (Cash vs Bank/MFS)
  const monthlyCollection = useMemo(() => {
    const validPayments = inBranch(dataset.payments).filter((p) => !p.is_deleted && !p.is_voided);
    const currentMonth = new Date().toISOString().slice(0, 7);
    const thisMonthRows = validPayments.filter((p) => (p.paid_at || '').slice(0, 7) === currentMonth);
    const sourceRows = thisMonthRows.length > 0 ? thisMonthRows : validPayments;
    const cash = sourceRows
      .filter((p) => p.method === 'cash')
      .reduce((sum, p) => sum + p.amount_bdt, 0);
    const digitalOrBank = sourceRows
      .filter((p) => p.method === 'bkash' || p.method === 'nagad' || p.method === 'bank')
      .reduce((sum, p) => sum + p.amount_bdt, 0);
    const total = cash + digitalOrBank;
    const cashPct = total > 0 ? Math.round((cash / total) * 100) : 0;
    const digitalPct = total > 0 ? 100 - cashPct : 0;
    return {
      monthLabel: currentMonth,
      txCount: sourceRows.length,
      cash,
      digitalOrBank,
      total,
      cashPct,
      digitalPct,
    };
  }, [dataset.payments, branchId]);

  // 3. Fund Balances (Zakat, Lillah Boarding, Construction, General, Sadaqah)
  const fundSummary = useMemo(() => {
    const activeFunds = inBranch(dataset.fund_accounts).filter((f) => !f.is_deleted);
    const byType = (type: string) =>
      activeFunds.filter((f) => f.type === type).reduce((sum, f) => sum + f.balance_bdt, 0);
    const zakat = byType('zakat');
    const lillah = byType('lillah_boarding');
    const construction = byType('construction');
    const general = byType('general');
    const sadaqah = byType('sadaqah');
    const grandTotal = activeFunds.reduce((sum, f) => sum + f.balance_bdt, 0);
    return { zakat, lillah, construction, general, sadaqah, grandTotal };
  }, [dataset.fund_accounts, branchId]);

  // 4. Pending Online Admissions
  const pendingAdmissions = useMemo(() => {
    return inBranch(dataset.admission_applications)
      .filter((a) => !a.is_deleted && (a.status === 'pending' || a.status === 'under_review'))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [dataset.admission_applications, branchId]);

  // 5. Latest Immutable Audit Logs
  const recentAuditLogs = useMemo(() => {
    return inBranch(dataset.audit_logs)
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 8);
  }, [dataset.audit_logs, branchId]);

  const classMap = useMemo(() => {
    const m = new Map<string, { bn: string; en: string }>();
    dataset.classes_marhalas.forEach((c) => m.set(c.id, { bn: c.name_bn, en: c.name_en }));
    return m;
  }, [dataset.classes_marhalas]);

  const handleAdmissionAction = async (
    app: AdmissionApplication,
    status: 'approved' | 'rejected',
  ) => {
    setBusyAppId(app.id);
    setActionNotice(null);
    try {
      const note =
        status === 'approved'
          ? lang === 'bn'
            ? 'মুহতামিম প্যানেল থেকে অনুমোদিত'
            : 'Approved via Muhtamim panel'
          : lang === 'bn'
            ? 'মুহতামিম প্যানেল থেকে বাতিল'
            : 'Rejected via Muhtamim panel';
      await onUpdateAdmissionStatus(app, status, note);
      setActionNotice(
        lang === 'bn'
          ? `${app.tracking_id} — ${status === 'approved' ? 'অনুমোদিত' : 'বাতিল'} এবং অডিট লগে সংরক্ষিত।`
          : `${app.tracking_id} marked ${status} and logged to audit_logs.`,
      );
    } finally {
      setBusyAppId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#DCE3DF] pb-4">
        <div>
          <p className="text-xs font-medium text-[#0F5C43]">
            {lang === 'bn' ? 'মুহতামিম ও সুপার অ্যাডমিন সারসংক্ষেপ' : 'Muhtamim Executive Overview'}
          </p>
          <h2 className="mt-0.5 text-xl sm:text-2xl font-bold text-[#111C18]">
            {lang === 'bn' ? 'দৈনিক প্রতিষ্ঠান পরিচালনা ও তহবিল পর্যবেক্ষণ' : 'Daily Operations & Financial Snapshot'}
          </h2>
        </div>
        <p className="text-xs font-mono tabular-nums text-[#5B7068]">
          {formatAdjustedHijriDate(hijriOffset, lang)} · {formatGregorianDate(lang)}
        </p>
      </div>

      {actionNotice && (
        <div className="px-4 py-3 text-xs font-medium rounded-lg bg-[#ECF5F1] border border-[#BFD9CC] text-[#0F4A36]">
          {actionNotice}
        </div>
      )}

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Attendance % */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs text-[#4B6159]">
              {lang === 'bn' ? 'আজকের হাজিরা হার' : "Today's Attendance"}
            </p>
            <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#0F5C43]">
              {attendanceStats.pct}%
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="h-2 bg-[#EEF2F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F5C43] rounded-full transition-all"
                style={{ width: `${attendanceStats.pct}%` }}
              />
            </div>
            <p className="text-xs text-[#5B7068] tabular-nums">
              {attendanceStats.presentOrLate}/{attendanceStats.total}{' '}
              {lang === 'bn' ? 'উপস্থিত' : 'present'} · {attendanceStats.absent}{' '}
              {lang === 'bn' ? 'অনুপস্থিত' : 'absent'} · {attendanceStats.leave}{' '}
              {lang === 'bn' ? 'ছুটি' : 'leave'}
            </p>
          </div>
        </div>

        {/* Monthly Fee Collection */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs text-[#4B6159]">
              {lang === 'bn'
                ? `মাসিক ফি আদায় (${monthlyCollection.monthLabel})`
                : `Monthly Fees (${monthlyCollection.monthLabel})`}
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#111C18]">
              {formatBdt(monthlyCollection.total, lang)}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="h-2 bg-[#EEF2F0] rounded-full overflow-hidden flex">
              <div
                className="h-full bg-[#B77942]"
                style={{ width: `${monthlyCollection.cashPct}%` }}
                title="Cash"
              />
              <div
                className="h-full bg-[#0F5C43]"
                style={{ width: `${monthlyCollection.digitalPct}%` }}
                title="Bank / MFS"
              />
            </div>
            <p className="text-xs text-[#5B7068] font-mono tabular-nums">
              {lang === 'bn' ? 'নগদ: ' : 'Cash: '}
              {formatBdt(monthlyCollection.cash, lang)} · Bank/MFS:{' '}
              {formatBdt(monthlyCollection.digitalOrBank, lang)}
            </p>
          </div>
        </div>

        {/* Grand Total Segregated Funds */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs text-[#4B6159]">
              {lang === 'bn' ? 'সকল তহবিলের মোট স্থিতি' : 'Total Fund Balances'}
            </p>
            <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#0F5C43]">
              {formatBdt(fundSummary.grandTotal, lang)}
            </p>
          </div>
          <p className="text-xs text-[#5B7068] tabular-nums">
            {lang === 'bn' ? 'সাধারণ: ' : 'General: '}
            <span className="font-mono">{formatBdt(fundSummary.general, lang)}</span> ·{' '}
            {lang === 'bn' ? 'সাদাকাহ: ' : 'Sadaqah: '}
            <span className="font-mono">{formatBdt(fundSummary.sadaqah, lang)}</span>
          </p>
        </div>

        {/* Pending Online Admissions */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-xs text-[#4B6159]">
              {lang === 'bn' ? 'অপেক্ষমাণ অনলাইন ভর্তি' : 'Pending Online Admissions'}
            </p>
            <p className="mt-1.5 text-3xl font-bold font-mono tabular-nums text-[#9B6A26]">
              {pendingAdmissions.length}
            </p>
          </div>
          <p className="text-xs text-[#5B7068] tabular-nums">
            {lang === 'bn' ? 'মোট আবেদন: ' : 'Total applications: '}
            {dataset.admission_applications.filter((a) => !a.is_deleted).length} ·{' '}
            {lang === 'bn' ? 'সক্রিয় ছাত্র: ' : 'Active students: '}
            {inBranch(dataset.students).filter((s) => !s.is_deleted && s.status === 'active').length}
          </p>
        </div>
      </section>

      {/* Segregated Fund Breakdown Row (Zakat / Lillah Boarding / Construction) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#10241D] text-white rounded-xl p-5">
          <p className="text-xs text-[#D4B47C]">
            {lang === 'bn' ? 'যাকাত তহবিল · তামলীক সংরক্ষিত' : 'Zakat Fund · Restricted'}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {formatBdt(fundSummary.zakat, lang)}
          </p>
        </div>
        <div className="bg-[#10241D] text-white rounded-xl p-5">
          <p className="text-xs text-[#D4B47C]">
            {lang === 'bn' ? 'লিল্লাহ বোর্ডিং · এতিম ও আবাসন' : 'Lillah Boarding Fund'}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {formatBdt(fundSummary.lillah, lang)}
          </p>
        </div>
        <div className="bg-[#10241D] text-white rounded-xl p-5">
          <p className="text-xs text-[#D4B47C]">
            {lang === 'bn' ? 'মসজিদ ও ভবন নির্মাণ তহবিল' : 'Construction Fund'}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {formatBdt(fundSummary.construction, lang)}
          </p>
        </div>
      </section>

      {/* Quick Utility Shortcuts */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onJumpToTab('cards')}
          className="text-left p-4 bg-white border border-[#DCE3DF] hover:border-[#0F5C43] rounded-xl transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'আইডি ও প্রবেশপত্র প্রিন্ট' : 'ID & Admit Card Sheet'}
            </p>
            <p className="text-xs text-[#5B7068]">
              {lang === 'bn' ? 'প্রতি A4 পাতায় ৮টি আইডি কার্ড' : '8 cards per A4 page with QR'}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0F5C43] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onJumpToTab('promotion')}
          className="text-left p-4 bg-white border border-[#DCE3DF] hover:border-[#0F5C43] rounded-xl transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'বর্ষসমাপ্তি প্রমোশন উইজার্ড' : 'Year-End Promotion Wizard'}
            </p>
            <p className="text-xs text-[#5B7068]">
              {lang === 'bn' ? 'বকেয়াসহ পরবর্তী শ্রেণিতে উত্তীর্ণ' : 'Promote students & carry forward dues'}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0F5C43] shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onJumpToTab('settings')}
          className="text-left p-4 bg-white border border-[#DCE3DF] hover:border-[#0F5C43] rounded-xl transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'প্রতিষ্ঠান ও হিজরি সেটিংস' : 'Institution & Hijri Settings'}
            </p>
            <p className="text-xs text-[#5B7068] font-mono tabular-nums">
              hijri_day_offset: {hijriOffset > 0 ? `+${hijriOffset}` : hijriOffset}
            </p>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0F5C43] shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Pending Admissions Review + Immutable Audit Logs Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Pending Admissions */}
        <section className="xl:col-span-5 bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EAEFEA] flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[#111C18]">
              {lang === 'bn' ? 'অপেক্ষমাণ অনলাইন ভর্তি আবেদন' : 'Pending Online Admissions'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#9B6A26] font-semibold">
              {pendingAdmissions.length}
            </span>
          </div>

          {pendingAdmissions.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#5B7068]">
              {lang === 'bn'
                ? 'এই মুহূর্তে কোনো অপেক্ষমাণ ভর্তি আবেদন নেই।'
                : 'No pending admission applications right now.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EAEFEA]">
              {pendingAdmissions.slice(0, 6).map((app) => {
                const cls = classMap.get(app.class_marhala_id);
                const busy = busyAppId === app.id;
                return (
                  <div key={app.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#111C18] truncate">
                          {lang === 'bn' ? app.student_name_bn : app.student_name_en}
                        </p>
                        <p className="text-xs text-[#5B7068] tabular-nums">
                          <span className="font-mono text-[#0F5C43]">{app.tracking_id}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{cls ? (lang === 'bn' ? cls.bn : cls.en) : app.class_marhala_id}</span>
                        </p>
                        <p className="text-xs text-[#5B7068] font-mono tabular-nums mt-0.5">
                          {app.guardian_phone} · {app.payment_method.toUpperCase()}: {app.transaction_id}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-[#111C18] tabular-nums shrink-0">
                        {formatBdt(app.fee_amount_bdt, lang)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdmissionAction(app, 'approved')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-lg transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {lang === 'bn' ? 'অনুমোদন' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAdmissionAction(app, 'rejected')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#912020] border border-[#EBC6C6] hover:bg-[#FDF2F2] disabled:opacity-50 rounded-lg transition-colors"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        {lang === 'bn' ? 'বাতিল' : 'Reject'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Immutable Audit Logs Feed */}
        <section className="xl:col-span-7 bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EAEFEA] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#111C18]">
                {lang === 'bn' ? 'সর্বশেষ অডিট লগ (অপরিবর্তনীয়)' : 'Latest Immutable audit_logs'}
              </h3>
              <p className="text-xs text-[#5B7068]">
                {lang === 'bn'
                  ? 'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা নীতিমালা অনুযায়ী সংরক্ষিত'
                  : 'Append-only accountability trail (BD 2026 policy)'}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#5B7068]">
              {dataset.audit_logs.length} {lang === 'bn' ? 'এন্ট্রি' : 'total'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F4F7F5] text-[#425951] border-b border-[#E1E8E4]">
                <tr>
                  <th className="py-2.5 px-4">{lang === 'bn' ? 'সময়' : 'Timestamp'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
                  <th className="py-2.5 px-3">{lang === 'bn' ? 'টেবিল / রেকর্ড' : 'Table / Record'}</th>
                  <th className="py-2.5 px-4">{lang === 'bn' ? 'ব্যবহারকারী' : 'Actor'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {recentAuditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#5B7068] whitespace-nowrap">
                      {log.created_at.slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-[#0F5C43] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-3 min-w-[160px]">
                      <span className="font-mono text-[#111C18]">{log.table_name}</span>
                      <span className="text-[#8DA299] mx-1">/</span>
                      <span className="font-mono text-[#5B7068]">{log.record_id}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#4B6159] truncate max-w-[180px]">
                      {log.user_email || log.user_id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

function rDateEq(a: string, b: string): boolean {
  return Boolean(b) && a === b;
}
