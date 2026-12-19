import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatBdt } from '../../lib/i18n.ts';
import type { Language, MmsDataset } from '../../types/mms.ts';

export type PromotionAction = 'promote' | 'graduate' | 'dropout' | 'hold';

export interface PromotionExecutionPayload {
  sourceClassId: string;
  sourceGregorianYear: string;
  targetClassId: string;
  targetGregorianYear: string;
  targetHijriYear: string;
  carryForwardUnpaid: boolean;
  decisions: Array<{
    studentId: string;
    action: PromotionAction;
    unpaidDueBdt: number;
  }>;
}

interface PromotionWizardTabProps {
  lang: Language;
  branchId: string;
  dataset: MmsDataset;
  onExecutePromotion: (payload: PromotionExecutionPayload) => Promise<{
    promoted: number;
    graduated: number;
    dropped: number;
    held: number;
    carryForwardInvoices: number;
    carryForwardTotalBdt: number;
  }>;
}

export function PromotionWizardTab({
  lang,
  branchId,
  dataset,
  onExecutePromotion,
}: PromotionWizardTabProps) {
  const classes = useMemo(
    () =>
      dataset.classes_marhalas.filter(
        (c) => !c.is_deleted && (branchId === 'all' || c.branch_id === branchId),
      ),
    [dataset.classes_marhalas, branchId],
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sourceClassId, setSourceClassId] = useState<string>(classes[0]?.id ?? '');
  const [sourceGregorianYear, setSourceGregorianYear] = useState<string>('2026');
  const [targetClassId, setTargetClassId] = useState<string>(classes[1]?.id ?? classes[0]?.id ?? '');
  const [targetGregorianYear, setTargetGregorianYear] = useState<string>('2027');
  const [targetHijriYear, setTargetHijriYear] = useState<string>('1448-1449');
  const [carryForwardUnpaid, setCarryForwardUnpaid] = useState<boolean>(true);
  const [decisions, setDecisions] = useState<Record<string, PromotionAction>>({});
  const [executing, setExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summaryResult, setSummaryResult] = useState<{
    promoted: number;
    graduated: number;
    dropped: number;
    held: number;
    carryForwardInvoices: number;
    carryForwardTotalBdt: number;
  } | null>(null);

  useEffect(() => {
    if (!classes.some((c) => c.id === sourceClassId) && classes[0]) {
      setSourceClassId(classes[0].id);
    }
    if (!classes.some((c) => c.id === targetClassId) && classes[0]) {
      setTargetClassId(classes[1]?.id ?? classes[0].id);
    }
  }, [classes, sourceClassId, targetClassId]);

  const dueByStudent = useMemo(() => {
    const map = new Map<string, number>();
    dataset.student_invoices
      .filter((inv) => !inv.is_deleted && inv.due_bdt > 0)
      .forEach((inv) => {
        map.set(inv.student_id, (map.get(inv.student_id) ?? 0) + inv.due_bdt);
      });
    return map;
  }, [dataset.student_invoices]);

  const rollByStudent = useMemo(() => {
    const map = new Map<string, string>();
    dataset.enrollments
      .filter((e) => !e.is_deleted)
      .forEach((e) => {
        map.set(e.student_id, e.roll_number);
      });
    return map;
  }, [dataset.enrollments]);

  const sourceStudents = useMemo(() => {
    return dataset.students.filter(
      (s) =>
        !s.is_deleted &&
        s.status === 'active' &&
        s.class_marhala_id === sourceClassId &&
        (branchId === 'all' || s.branch_id === branchId),
    );
  }, [dataset.students, sourceClassId, branchId]);

  // Initialize default decisions whenever source class changes
  useEffect(() => {
    const next: Record<string, PromotionAction> = {};
    const defaultAction: PromotionAction =
      sourceClassId === 'cls-takmil' || sourceClassId === 'cls-alim-12' ? 'graduate' : 'promote';
    sourceStudents.forEach((s) => {
      next[s.id] = defaultAction;
    });
    setDecisions(next);
  }, [sourceClassId, sourceStudents.length]);

  const sourceClass = classes.find((c) => c.id === sourceClassId);
  const targetClass = classes.find((c) => c.id === targetClassId);

  const tally = useMemo(() => {
    let promoted = 0;
    let graduated = 0;
    let dropped = 0;
    let held = 0;
    let carryDueTotal = 0;
    sourceStudents.forEach((s) => {
      const act = decisions[s.id] ?? 'promote';
      const due = dueByStudent.get(s.id) ?? 0;
      if (act === 'promote') {
        promoted += 1;
        if (carryForwardUnpaid) carryDueTotal += due;
      } else if (act === 'graduate') {
        graduated += 1;
      } else if (act === 'dropout') {
        dropped += 1;
      } else {
        held += 1;
      }
    });
    return { promoted, graduated, dropped, held, carryDueTotal };
  }, [sourceStudents, decisions, dueByStudent, carryForwardUnpaid]);

  const setAllActions = (action: PromotionAction) => {
    const next: Record<string, PromotionAction> = {};
    sourceStudents.forEach((s) => {
      next[s.id] = action;
    });
    setDecisions(next);
  };

  const handleConfirm = async () => {
    setErrorMsg(null);
    if (sourceStudents.length === 0) {
      setErrorMsg(
        lang === 'bn'
          ? 'প্রমোশনের জন্য নির্বাচিত শ্রেণিতে কোনো সক্রিয় ছাত্র নেই।'
          : 'No active students found in the source class.',
      );
      return;
    }

    if (tally.promoted > 0 && !targetClassId) {
      setErrorMsg(
        lang === 'bn'
          ? 'উত্তীর্ণ ছাত্রদের জন্য গন্তব্য শ্রেণি নির্বাচন করুন।'
          : 'Please select a target class for promoted students.',
      );
      return;
    }

    setExecuting(true);
    try {
      const result = await onExecutePromotion({
        sourceClassId,
        sourceGregorianYear: sourceGregorianYear.trim(),
        targetClassId,
        targetGregorianYear: targetGregorianYear.trim(),
        targetHijriYear: targetHijriYear.trim(),
        carryForwardUnpaid,
        decisions: sourceStudents.map((s) => ({
          studentId: s.id,
          action: decisions[s.id] ?? 'promote',
          unpaidDueBdt: dueByStudent.get(s.id) ?? 0,
        })),
      });
      setSummaryResult(result);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Promotion failed.');
    } finally {
      setExecuting(false);
    }
  };

  if (summaryResult) {
    return (
      <div className="bg-white border border-[#BFD9CC] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#0F5C43] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-xl font-bold text-[#111C18]">
              {lang === 'bn' ? 'বর্ষসমাপ্তি প্রমোশন সম্পন্ন হয়েছে' : 'Year-End Promotion Completed'}
            </h2>
            <p className="mt-1 text-sm text-[#4B6159]">
              {lang === 'bn'
                ? 'সকল পরিবর্তন নতুন ভর্তি রেকর্ড, বকেয়া ইনভয়েস ও অপরিবর্তনীয় অডিট লগে সংরক্ষিত হয়েছে।'
                : 'All enrollment updates, carry-forward dues, and immutable audit logs have been recorded.'}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-[#EAEFEA]">
          <div>
            <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'উত্তীর্ণ' : 'Promoted'}</dt>
            <dd className="text-2xl font-bold font-mono tabular-nums text-[#0F5C43] mt-1">
              {summaryResult.promoted}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'সমাপ্ত / ফারেগ' : 'Graduated'}</dt>
            <dd className="text-2xl font-bold font-mono tabular-nums text-[#111C18] mt-1">
              {summaryResult.graduated}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাড়পত্র / ঝরে পড়া' : 'Dropped / Transferred'}</dt>
            <dd className="text-2xl font-bold font-mono tabular-nums text-[#9B6A26] mt-1">
              {summaryResult.dropped}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'স্থানান্তরিত বকেয়া' : 'Carried Forward'}</dt>
            <dd className="text-xl font-bold font-mono tabular-nums text-[#111C18] mt-1">
              {formatBdt(summaryResult.carryForwardTotalBdt, lang)}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={() => {
            setSummaryResult(null);
            setStep(1);
          }}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
        >
          {lang === 'bn' ? 'আরেকটি শ্রেণির প্রমোশন করুন' : 'Promote Another Class'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Steps */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#111C18]">
            {lang === 'bn' ? 'বর্ষসমাপ্তি প্রমোশন উইজার্ড' : 'Year-End Promotion Wizard'}
          </h2>
          <p className="text-xs text-[#5B7068] mt-0.5">
            {lang === 'bn'
              ? 'উৎস শ্রেণি থেকে গন্তব্য শ্রেণিতে ছাত্রদের উত্তীর্ণ করুন, ফারেগ/ছাড়পত্র চিহ্নিত করুন এবং বকেয়া ফি স্থানান্তর করুন।'
              : 'Select source and target classes, mark graduates or dropouts, and carry forward unpaid fee balances.'}
          </p>
        </div>

        <ol className="flex items-center gap-2 text-xs font-medium shrink-0">
          {[
            { id: 1, bn: '১. শ্রেণি ও সেশন', en: '1. Classes & Session' },
            { id: 2, bn: '২. ছাত্র যাচাই', en: '2. Review Students' },
            { id: 3, bn: '৩. নিশ্চিতকরণ', en: '3. Confirm' },
          ].map((s) => (
            <li
              key={s.id}
              className={`px-3 py-1.5 rounded-lg border whitespace-nowrap ${
                step === s.id
                  ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                  : step > s.id
                    ? 'bg-[#EEF6F2] text-[#0F5C43] border-[#C6DFD3]'
                    : 'bg-[#F8FAF9] text-[#647B72] border-[#DCE3DF]'
              }`}
            >
              {lang === 'bn' ? s.bn : s.en}
            </li>
          ))}
        </ol>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F2CACA] text-xs text-[#912020]">
          {errorMsg}
        </div>
      )}

      {/* Step 1: Source & Target Selection */}
      {step === 1 && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#111C18] border-b border-[#EAEFEA] pb-2">
                {lang === 'bn' ? 'উৎস শ্রেণি ও বর্তমান সেশন' : 'Source Class & Current Session'}
              </h3>
              <div>
                <label htmlFor="promo-src-class" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'বর্তমান শ্রেণি / মারহালা' : 'Source Class / Marhala'}
                </label>
                <select
                  id="promo-src-class"
                  value={sourceClassId}
                  onChange={(e) => setSourceClassId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.name_bn : c.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="promo-src-year" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'বর্তমান শিক্ষাবর্ষ (গ্রেগরিয়ান)' : 'Source Gregorian Year'}
                </label>
                <input
                  id="promo-src-year"
                  type="text"
                  value={sourceGregorianYear}
                  onChange={(e) => setSourceGregorianYear(e.target.value)}
                  className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-[#111C18] border-b border-[#EAEFEA] pb-2">
                {lang === 'bn' ? 'গন্তব্য শ্রেণি ও পরবর্তী সেশন' : 'Target Class & Next Session'}
              </h3>
              <div>
                <label htmlFor="promo-dst-class" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'পরবর্তী শ্রেণি / মারহালা' : 'Target Class / Marhala'}
                </label>
                <select
                  id="promo-dst-class"
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.name_bn : c.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="promo-dst-gyear" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                    {lang === 'bn' ? 'নতুন ইংরেজি বর্ষ' : 'Target Year (CE)'}
                  </label>
                  <input
                    id="promo-dst-gyear"
                    type="text"
                    value={targetGregorianYear}
                    onChange={(e) => setTargetGregorianYear(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="promo-dst-hyear" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                    {lang === 'bn' ? 'নতুন হিজরি বর্ষ' : 'Target Year (AH)'}
                  </label>
                  <input
                    id="promo-dst-hyear"
                    type="text"
                    value={targetHijriYear}
                    onChange={(e) => setTargetHijriYear(e.target.value)}
                    className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-4 rounded-lg bg-[#F4F7F5] border border-[#DDE6E1] text-xs text-[#243730] cursor-pointer">
            <input
              type="checkbox"
              checked={carryForwardUnpaid}
              onChange={(e) => setCarryForwardUnpaid(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#0F5C43]"
            />
            <span>
              <strong className="block text-sm text-[#111C18]">
                {lang === 'bn'
                  ? 'বকেয়া ফি পরবর্তী সেশনে স্থানান্তর (Carry Forward) করুন'
                  : 'Carry forward unpaid fee balances into the next session'}
              </strong>
              {lang === 'bn'
                ? 'উত্তীর্ণ ছাত্রদের পূর্বের অপরিশোধিত বকেয়া নতুন সেশনের ইনভয়েস হিসেবে স্বয়ংক্রিয়ভাবে যুক্ত হবে।'
                : 'Creates an opening carry-forward invoice for each promoted student who has an unpaid balance.'}
            </span>
          </label>

          <div className="flex items-center justify-between pt-2 border-t border-[#EAEFEA]">
            <p className="text-xs text-[#5B7068] tabular-nums">
              {lang === 'bn'
                ? `নির্বাচিত শ্রেণিতে সক্রিয় ছাত্র: ${sourceStudents.length} জন`
                : `Active students in source class: ${sourceStudents.length}`}
            </p>
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={sourceStudents.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-lg transition-colors"
            >
              {lang === 'bn' ? 'পরবর্তী ধাপ: ছাত্র তালিকা' : 'Next: Review Students'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Preview Students & Mark Decisions */}
      {step === 2 && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EAEFEA] flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[#111C18]">
              {sourceClass ? (lang === 'bn' ? sourceClass.name_bn : sourceClass.name_en) : ''} →{' '}
              {targetClass ? (lang === 'bn' ? targetClass.name_bn : targetClass.name_en) : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAllActions('promote')}
                className="px-3 py-1.5 text-xs font-medium text-[#0F5C43] border border-[#BFD9CC] hover:bg-[#EEF6F2] rounded-lg"
              >
                {lang === 'bn' ? 'সবাইকে উত্তীর্ণ' : 'All Promote'}
              </button>
              <button
                type="button"
                onClick={() => setAllActions('graduate')}
                className="px-3 py-1.5 text-xs font-medium text-[#2A3F37] border border-[#CFD9D4] hover:bg-[#F3F6F4] rounded-lg"
              >
                {lang === 'bn' ? 'সবাইকে ফারেগ/সমাপ্ত' : 'All Graduate'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F7F5] text-xs font-semibold text-[#3B5149] border-b border-[#DCE3DF]">
                <tr>
                  <th className="py-3 px-4">{lang === 'bn' ? 'ছাত্র ও আইডি' : 'Student & ID'}</th>
                  <th className="py-3 px-3">{lang === 'bn' ? 'রোল' : 'Roll'}</th>
                  <th className="py-3 px-3 text-right">{lang === 'bn' ? 'বকেয়া ফি (৳)' : 'Unpaid Due (৳)'}</th>
                  <th className="py-3 px-4">{lang === 'bn' ? 'সিদ্ধান্ত' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {sourceStudents.map((stu) => {
                  const due = dueByStudent.get(stu.id) ?? 0;
                  const act = decisions[stu.id] ?? 'promote';
                  return (
                    <tr key={stu.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#111C18]">
                          {lang === 'bn' ? stu.name_bn : stu.name_en}
                        </p>
                        <p className="text-xs font-mono text-[#5B7068]">{stu.student_code}</p>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-[#354B43]">
                        {rollByStudent.get(stu.id) ?? '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {due > 0 ? (
                          <span className="text-[#9B3B1E] font-semibold">{formatBdt(due, lang)}</span>
                        ) : (
                          <span className="text-[#5B7068]">{formatBdt(0, lang)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              { id: 'promote', bn: 'উত্তীর্ণ', en: 'Promote' },
                              { id: 'graduate', bn: 'ফারেগ', en: 'Graduate' },
                              { id: 'dropout', bn: 'ছাড়পত্র', en: 'Dropout' },
                              { id: 'hold', bn: 'অপরিবর্তিত', en: 'Hold' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                setDecisions((prev) => ({ ...prev, [stu.id]: opt.id }))
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                                act === opt.id
                                  ? opt.id === 'promote'
                                    ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                                    : opt.id === 'graduate'
                                      ? 'bg-[#10241D] text-white border-[#10241D]'
                                      : opt.id === 'dropout'
                                        ? 'bg-[#912020] text-white border-[#912020]'
                                        : 'bg-[#5B7068] text-white border-[#5B7068]'
                                  : 'bg-white text-[#4B6159] border-[#CFD9D4] hover:border-[#0F5C43]'
                              }`}
                            >
                              {lang === 'bn' ? opt.bn : opt.en}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-4 bg-[#F7FAF8] border-t border-[#DCE3DF] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#2A3F37] bg-white border border-[#CFD9D4] rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'পূর্বের ধাপ' : 'Back'}
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
            >
              {lang === 'bn' ? 'পরবর্তী ধাপ: সারসংক্ষেপ' : 'Next: Confirm Summary'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Confirmation */}
      {step === 3 && (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-6">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#111C18]">
              {lang === 'bn' ? 'প্রমোশন কার্যক্রমের চূড়ান্ত সারসংক্ষেপ' : 'Confirm Year-End Promotion Summary'}
            </h3>
            <p className="text-xs text-[#5B7068]">
              {lang === 'bn'
                ? `${sourceGregorianYear} → ${targetGregorianYear} (${targetHijriYear} হিজরি) · নিশ্চিত করলে একটি অপরিবর্তনীয় অডিট লগ তৈরি হবে।`
                : `${sourceGregorianYear} → ${targetGregorianYear} (${targetHijriYear} AH) · Executing writes an immutable audit_logs entry.`}
            </p>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F4F7F5] border border-[#DCE3DF]">
            <div>
              <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'উত্তীর্ণ' : 'Promoted'}</dt>
              <dd className="text-2xl font-bold font-mono tabular-nums text-[#0F5C43] mt-1">{tally.promoted}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ফারেগ / সমাপ্ত' : 'Graduated'}</dt>
              <dd className="text-2xl font-bold font-mono tabular-nums text-[#111C18] mt-1">{tally.graduated}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাড়পত্র / ঝরে পড়া' : 'Dropout'}</dt>
              <dd className="text-2xl font-bold font-mono tabular-nums text-[#912020] mt-1">{tally.dropped}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'স্থানান্তরযোগ্য বকেয়া' : 'Due Carry-Forward'}</dt>
              <dd className="text-xl font-bold font-mono tabular-nums text-[#111C18] mt-1">
                {formatBdt(tally.carryDueTotal, lang)}
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EAEFEA]">
            <button
              type="button"
              disabled={executing}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#2A3F37] bg-white border border-[#CFD9D4] rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {lang === 'bn' ? 'সংশোধন করুন' : 'Edit List'}
            </button>
            <button
              type="button"
              disabled={executing}
              onClick={handleConfirm}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
            >
              {executing
                ? lang === 'bn'
                  ? 'সম্পন্ন হচ্ছে...'
                  : 'Processing...'
                : lang === 'bn'
                  ? 'প্রমোশন নিশ্চিত ও কার্যকর করুন'
                  : 'Execute Promotion Batch'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
