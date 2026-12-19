import { Ban, Pencil, Printer, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBdt } from '../../lib/i18n.ts';
import {
  PAYMENT_METHOD_LABELS,
  buildFeePaymentReceipt,
  type ReceiptDocument,
} from '../../lib/receiptBuilder.ts';
import type {
  Language,
  MmsDataset,
  Payment,
  PaymentMethod,
  Setting,
  StudentInvoice,
} from '../../types/mms.ts';

interface FeeCollectionTabProps {
  lang: Language;
  branchId: string;
  actorId: string;
  dataset: MmsDataset;
  setting?: Setting;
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
  onOpenReceipt: (receipt: ReceiptDocument) => void;
}

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];

export function FeeCollectionTab({
  lang,
  branchId,
  dataset,
  setting,
  onRecordPayment,
  onAdjustInvoice,
  onVoidPayment,
  onEditPayment,
  onOpenReceipt,
}: FeeCollectionTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payRef, setPayRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Adjustment (waiver/fine) modal state
  const [adjustingInvoice, setAdjustingInvoice] = useState<StudentInvoice | null>(null);
  const [waiverInput, setWaiverInput] = useState('0');
  const [fineInput, setFineInput] = useState('0');
  const [adjustReason, setAdjustReason] = useState('');

  // Mandatory-reason Void / Edit modal state
  const [actionModal, setActionModal] = useState<{
    mode: 'void' | 'edit';
    payment: Payment;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editMethod, setEditMethod] = useState<PaymentMethod>('cash');
  const [editRef, setEditRef] = useState('');

  const scopedStudents = useMemo(() => {
    const active = dataset.students.filter((s) => !s.is_deleted);
    return branchId === 'all' ? active : active.filter((s) => s.branch_id === branchId);
  }, [dataset.students, branchId]);

  const enrichedStudents = useMemo(() => {
    return scopedStudents.map((student) => {
      const guardian = dataset.guardians.find((g) => g.id === student.guardian_id);
      const enrollment = dataset.enrollments.find((e) => e.student_id === student.id && !e.is_deleted);
      const cls = dataset.classes_marhalas.find((c) => c.id === student.class_marhala_id);
      const invoices = dataset.student_invoices.filter(
        (inv) => inv.student_id === student.id && !inv.is_deleted,
      );
      const totalDue = invoices.reduce((sum, inv) => sum + inv.due_bdt, 0);
      return { student, guardian, enrollment, cls, invoices, totalDue };
    });
  }, [scopedStudents, dataset.guardians, dataset.enrollments, dataset.classes_marhalas, dataset.student_invoices]);

  const matchingStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrichedStudents;
    return enrichedStudents.filter(({ student, guardian, enrollment }) => {
      return (
        student.name_bn.toLowerCase().includes(q) ||
        student.name_en.toLowerCase().includes(q) ||
        student.student_code.toLowerCase().includes(q) ||
        (enrollment?.roll_number ?? '').toLowerCase().includes(q) ||
        (guardian?.phone ?? '').toLowerCase().includes(q) ||
        (guardian?.name_bn ?? '').toLowerCase().includes(q)
      );
    });
  }, [enrichedStudents, searchQuery]);

  const activeEntry =
    enrichedStudents.find((e) => e.student.id === selectedStudentId) ?? matchingStudents[0] ?? null;

  const activeInvoice =
    activeEntry?.invoices.find((i) => i.id === selectedInvoiceId) ??
    activeEntry?.invoices.find((i) => i.due_bdt > 0) ??
    activeEntry?.invoices[0] ??
    null;

  const scopedPayments = useMemo(() => {
    const list = dataset.payments.filter((p) => !p.is_deleted);
    const filtered = branchId === 'all' ? list : list.filter((p) => p.branch_id === branchId);
    return [...filtered].sort((a, b) => (b.paid_at || '').localeCompare(a.paid_at || ''));
  }, [dataset.payments, branchId]);

  const handleSelectInvoice = (inv: StudentInvoice) => {
    setSelectedInvoiceId(inv.id);
    setPayAmount(inv.due_bdt > 0 ? String(inv.due_bdt) : '');
    setFeedback(null);
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!activeInvoice) {
      setFeedback({ type: 'err', text: lang === 'bn' ? 'একটি ইনভয়েস নির্বাচন করুন।' : 'Select an invoice first.' });
      return;
    }
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ type: 'err', text: lang === 'bn' ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid BDT amount.' });
      return;
    }
    if (amt > activeInvoice.due_bdt) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? `বকেয়া টাকার (${formatBdt(activeInvoice.due_bdt, 'bn')}) চেয়ে বেশি আদায় করা যাবে না।`
            : `Amount cannot exceed due balance (${formatBdt(activeInvoice.due_bdt, 'en')}).`,
      });
      return;
    }
    if (payMethod !== 'cash' && payRef.trim().length < 3) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? 'বিকাশ, নগদ বা ব্যাংক পেমেন্টের জন্য TrxID / রেফারেন্স নম্বর আবশ্যক।'
            : 'Reference / TrxID is required for bKash, Nagad, or Bank payments.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payment = await onRecordPayment({
        invoice: activeInvoice,
        amountBdt: Math.round(amt),
        method: payMethod,
        referenceId: payRef.trim(),
      });
      setPayAmount('');
      setPayRef('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? `পেমেন্ট গৃহীত (${payment.receipt_number}) এবং অডিট লগে সংরক্ষিত।`
            : `Payment recorded (${payment.receipt_number}) and logged to audit_logs.`,
      });
      const feeHead = dataset.fee_heads.find((f) => f.id === activeInvoice.fee_head_id);
      const fund = dataset.fund_accounts.find((f) => f.id === payment.fund_account_id);
      onOpenReceipt(
        buildFeePaymentReceipt({
          payment,
          invoice: {
            ...activeInvoice,
            paid_bdt: activeInvoice.paid_bdt + payment.amount_bdt,
            due_bdt: Math.max(0, activeInvoice.due_bdt - payment.amount_bdt),
          },
          student: activeEntry?.student,
          feeHead,
          fund,
          setting,
        }),
      );
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Payment failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openAdjustModal = (inv: StudentInvoice) => {
    setAdjustingInvoice(inv);
    setWaiverInput(String(inv.waiver_bdt ?? 0));
    setFineInput(String(inv.fine_bdt ?? 0));
    setAdjustReason(inv.adjustment_reason ?? '');
    setFeedback(null);
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingInvoice) return;
    const w = Math.max(0, Math.round(Number(waiverInput) || 0));
    const f = Math.max(0, Math.round(Number(fineInput) || 0));
    if (adjustReason.trim().length < 5) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? 'ছাড় বা জরিমানা সমন্বয়ের জন্য কমপক্ষে ৫ অক্ষরের কারণ লিখুন।'
            : 'Please provide at least 5 characters explaining the waiver/fine adjustment.',
      });
      return;
    }
    setSubmitting(true);
    try {
      await onAdjustInvoice({
        invoice: adjustingInvoice,
        waiverBdt: w,
        fineBdt: f,
        reason: adjustReason.trim(),
      });
      setAdjustingInvoice(null);
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? 'ছাড় / জরিমানা হালনাগাদ এবং অডিট লগে সংরক্ষিত হয়েছে।'
            : 'Waiver / fine adjustment saved and recorded in audit_logs.',
      });
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Adjustment failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openVoidOrEdit = (mode: 'void' | 'edit', payment: Payment) => {
    setActionModal({ mode, payment });
    setActionReason('');
    setEditAmount(String(payment.amount_bdt));
    setEditMethod(payment.method);
    setEditRef(payment.reference_id ?? '');
    setFeedback(null);
  };

  const handleConfirmVoidOrEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    const reason = actionReason.trim();
    if (reason.length < 5) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? 'বাংলাদেশ ২০২৬ স্বচ্ছতা নীতিমালা অনুযায়ী বাতিল বা সম্পাদনার কারণ (কমপক্ষে ৫ অক্ষর) লেখা বাধ্যতামূলক।'
            : 'A mandatory reason (min 5 characters) is required for any void or edit per BD 2026 policy.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (actionModal.mode === 'void') {
        await onVoidPayment(actionModal.payment, reason);
        setFeedback({
          type: 'ok',
          text:
            lang === 'bn'
              ? `রশিদ ${actionModal.payment.receipt_number} বাতিল (VOID) ও অপরিবর্তনীয় অডিট লগে সংরক্ষিত।`
              : `Receipt ${actionModal.payment.receipt_number} voided with immutable audit log.`,
        });
      } else {
        const amt = Number(editAmount);
        if (!Number.isFinite(amt) || amt <= 0) {
          setFeedback({ type: 'err', text: lang === 'bn' ? 'সঠিক পরিমাণ লিখুন।' : 'Enter a valid amount.' });
          setSubmitting(false);
          return;
        }
        await onEditPayment(actionModal.payment, {
          amountBdt: Math.round(amt),
          method: editMethod,
          referenceId: editRef.trim(),
          reason,
        });
        setFeedback({
          type: 'ok',
          text:
            lang === 'bn'
              ? `রশিদ ${actionModal.payment.receipt_number} সম্পাদিত ও অডিট লগে নথিভুক্ত।`
              : `Receipt ${actionModal.payment.receipt_number} updated with immutable audit log.`,
        });
      }
      setActionModal(null);
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Action failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 text-sm rounded-lg border ${
            feedback.type === 'ok'
              ? 'bg-[#ECF5F1] border-[#C2DCD0] text-[#0D4D38]'
              : 'bg-[#FDF2F2] border-[#F5C6C6] text-[#9B1C1C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Search + Collection Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Student Lookup by Name / Roll / Code / Phone */}
        <section className="lg:col-span-5 bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#EEF2F0]">
            <label htmlFor="fee-student-search" className="block text-xs font-semibold text-[#111C18] mb-2">
              {lang === 'bn'
                ? 'ছাত্র খুঁজুন (নাম / কোড / রোল / অভিভাবকের ফোন)'
                : 'Search Student (Name / Code / Roll / Phone)'}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B8078] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="fee-student-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: DUB-26-003, রোল 12, 01711...' : 'e.g. DUB-26-003, roll 12, 01711...'}
                className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
              />
            </div>
          </div>

          <div className="divide-y divide-[#EEF2F0] max-h-[380px] overflow-y-auto">
            {matchingStudents.length === 0 ? (
              <p className="p-6 text-sm text-center text-[#5B7068]">
                {lang === 'bn' ? 'কোনো ছাত্র পাওয়া যায়নি।' : 'No matching students found.'}
              </p>
            ) : (
              matchingStudents.map(({ student, guardian, enrollment, cls, totalDue }) => {
                const isSelected = activeEntry?.student.id === student.id;
                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(student.id);
                      setSelectedInvoiceId('');
                      setPayAmount('');
                      setFeedback(null);
                    }}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#ECF5F1]' : 'hover:bg-[#F9FBFA]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#111C18] truncate">
                        {lang === 'bn' ? student.name_bn : student.name_en}
                      </p>
                      <p className="text-xs text-[#4B6159] font-mono tabular-nums truncate mt-0.5">
                        {student.student_code}
                        {enrollment ? ` · Roll ${enrollment.roll_number}` : ''}
                        {cls ? ` · ${lang === 'bn' ? cls.name_bn : cls.name_en}` : ''}
                      </p>
                      {guardian?.phone && (
                        <p className="text-[11px] text-[#647B72] font-mono tabular-nums">
                          {guardian.phone}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-xs font-mono font-semibold tabular-nums ${totalDue > 0 ? 'text-[#9B1C1C]' : 'text-[#0F5C43]'}`}>
                        {totalDue > 0 ? formatBdt(totalDue, lang) : lang === 'bn' ? 'পরিশোধিত' : 'Clear'}
                      </p>
                      <p className="text-[10px] text-[#647B72]">
                        {totalDue > 0 ? (lang === 'bn' ? 'বকেয়া' : 'Due') : ''}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Invoices + Payment Collection Form */}
        <section className="lg:col-span-7 bg-white border border-[#DCE3DF] rounded-xl p-5 space-y-5">
          {activeEntry ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EEF2F0]">
                <div>
                  <h2 className="text-base font-semibold text-[#111C18]">
                    {lang === 'bn' ? activeEntry.student.name_bn : activeEntry.student.name_en}
                  </h2>
                  <p className="text-xs text-[#4B6159] mt-0.5 tabular-nums">
                    <span className="font-mono">{activeEntry.student.student_code}</span>
                    {activeEntry.guardian ? ` · ${activeEntry.guardian.name_bn} (${activeEntry.guardian.phone})` : ''}
                    {activeEntry.student.is_lillah_scholarship
                      ? lang === 'bn'
                        ? ' · লিল্লাহ বৃত্তিপ্রাপ্ত'
                        : ' · Lillah Scholarship'
                      : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#4B6159]">
                    {lang === 'bn' ? 'মোট বকেয়া' : 'Total Outstanding'}
                  </p>
                  <p className="text-lg font-mono font-semibold tabular-nums text-[#9B1C1C]">
                    {formatBdt(activeEntry.totalDue, lang)}
                  </p>
                </div>
              </div>

              {/* Invoices List */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'ছাত্রের ইনভয়েস তালিকা' : 'Student Invoices'}
                </p>
                {activeEntry.invoices.length === 0 ? (
                  <p className="text-sm text-[#5B7068] py-4">
                    {lang === 'bn'
                      ? 'এই ছাত্রের কোনো ইনভয়েস নেই। CSV ইমপোর্ট অথবা বিল তৈরি করে আদায় করুন।'
                      : 'No invoices found for this student.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#EEF2F0] rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAF9] border-b border-[#EEF2F0]">
                          <th className="px-3 py-2 text-[11px] font-semibold text-[#4B6159]">
                            {lang === 'bn' ? 'ইনভয়েস / মাস' : 'Invoice / Month'}
                          </th>
                          <th className="px-3 py-2 text-[11px] font-semibold text-[#4B6159] text-right">
                            {lang === 'bn' ? 'মূল / ছাড় / জরিমানা' : 'Fee / Waiver / Fine'}
                          </th>
                          <th className="px-3 py-2 text-[11px] font-semibold text-[#4B6159] text-right">
                            {lang === 'bn' ? 'বকেয়া' : 'Due'}
                          </th>
                          <th className="px-3 py-2 text-[11px] font-semibold text-[#4B6159] text-right">
                            {lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2F0]">
                        {activeEntry.invoices.map((inv) => {
                          const selected = activeInvoice?.id === inv.id;
                          return (
                            <tr
                              key={inv.id}
                              onClick={() => handleSelectInvoice(inv)}
                              className={`cursor-pointer transition-colors ${
                                selected ? 'bg-[#ECF5F1]' : 'hover:bg-[#F9FBFA]'
                              }`}
                            >
                              <td className="px-3 py-2.5">
                                <p className="text-xs font-mono font-medium text-[#111C18]">
                                  {inv.invoice_number}
                                </p>
                                <p className="text-[11px] text-[#5B7068]">
                                  {inv.billing_month}
                                  {inv.hijri_month ? ` · ${inv.hijri_month}` : ''}
                                </p>
                              </td>
                              <td className="px-3 py-2.5 text-right text-xs font-mono tabular-nums text-[#3E524B]">
                                {formatBdt(inv.amount_bdt, lang)}
                                {(inv.waiver_bdt ?? 0) > 0 && (
                                  <span className="text-[#0F5C43]"> -{formatBdt(inv.waiver_bdt ?? 0, lang)}</span>
                                )}
                                {(inv.fine_bdt ?? 0) > 0 && (
                                  <span className="text-[#9B1C1C]"> +{formatBdt(inv.fine_bdt ?? 0, lang)}</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right text-xs font-mono font-semibold tabular-nums text-[#111C18]">
                                {formatBdt(inv.due_bdt, lang)}
                              </td>
                              <td className="px-3 py-2.5 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    openAdjustModal(inv);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#3E524B] border border-[#DCE3DF] hover:bg-white rounded-md"
                                >
                                  <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
                                  <span>{lang === 'bn' ? 'ছাড়/জরিমানা' : 'Adjust'}</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Payment Entry Form */}
              {activeInvoice && activeInvoice.due_bdt > 0 && (
                <form onSubmit={handleCollectSubmit} className="pt-4 border-t border-[#EEF2F0] space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#111C18]">
                      {lang === 'bn'
                        ? `ফি আদায় (${activeInvoice.invoice_number})`
                        : `Collect Fee (${activeInvoice.invoice_number})`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPayAmount(String(activeInvoice.due_bdt))}
                      className="text-xs font-medium text-[#0F5C43] hover:underline"
                    >
                      {lang === 'bn' ? 'সম্পূর্ণ বকেয়া বসান' : 'Fill full due'}
                    </button>
                  </div>

                  {/* Payment Channel Segmented Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {METHODS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPayMethod(m)}
                        className={`min-h-[42px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                          payMethod === m
                            ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                            : 'bg-white text-[#111C18] border-[#DCE3DF] hover:bg-[#F3F6F4]'
                        }`}
                      >
                        {lang === 'bn' ? PAYMENT_METHOD_LABELS[m].bn : PAYMENT_METHOD_LABELS[m].en}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="pay-amount" className="block text-xs text-[#4B6159] mb-1">
                        {lang === 'bn' ? 'আদায়কৃত টাকা (৳ BDT)' : 'Amount (BDT ৳)'}
                      </label>
                      <input
                        id="pay-amount"
                        type="number"
                        min={1}
                        max={activeInvoice.due_bdt}
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={String(activeInvoice.due_bdt)}
                        className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums bg-white border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pay-ref" className="block text-xs text-[#4B6159] mb-1">
                        {lang === 'bn'
                          ? payMethod === 'cash'
                            ? 'রশিদ রেফারেন্স (ঐচ্ছিক)'
                            : 'TrxID / ব্যাংক রেফারেন্স নং *'
                          : payMethod === 'cash'
                            ? 'Reference Note (Optional)'
                            : 'TrxID / Bank Reference *'}
                      </label>
                      <input
                        id="pay-ref"
                        type="text"
                        required={payMethod !== 'cash'}
                        maxLength={80}
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder={payMethod === 'cash' ? 'Optional' : 'e.g. BKS8X92KLA'}
                        className="w-full min-h-[42px] px-3 text-sm font-mono bg-white border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto min-h-[44px] px-6 text-sm font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {submitting
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Processing...'
                      : lang === 'bn'
                        ? 'ফি গ্রহণ ও রশিদ তৈরি করুন'
                        : 'Record Payment & Generate Receipt'}
                  </button>
                </form>
              )}
            </>
          ) : (
            <p className="text-sm text-[#5B7068] py-8 text-center">
              {lang === 'bn' ? 'একজন ছাত্র নির্বাচন করুন।' : 'Select a student to view invoices.'}
            </p>
          )}
        </section>
      </div>

      {/* Recent Payments Register with Receipt / Edit / Void */}
      <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEF2F0] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'সাম্প্রতিক ফি রশিদ ও সংশোধন/বাতিল রেজিস্টার' : 'Recent Payment Receipts & Void/Edit Register'}
            </h2>
            <p className="text-xs text-[#5B7068] mt-0.5">
              {lang === 'bn'
                ? 'যেকোনো রশিদ বাতিল বা সম্পাদনায় কারণ উল্লেখ বাধ্যতামূলক এবং তা অপরিবর্তনীয় অডিট লগে সংরক্ষিত হয়।'
                : 'Every void or edit requires a mandatory reason and creates an immutable audit_logs entry.'}
            </p>
          </div>
          <span className="text-xs font-mono text-[#4B6159] tabular-nums">
            {scopedPayments.length} {lang === 'bn' ? 'টি রশিদ' : 'receipts'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'রশিদ নং' : 'Receipt ID'}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'ছাত্র' : 'Student'}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'মাধ্যম / রেফারেন্স' : 'Channel / Ref'}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159] text-right">
                  {lang === 'bn' ? 'পরিমাণ' : 'Amount'}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'অবস্থা / নোট' : 'Status / Note'}
                </th>
                <th className="px-4 py-3 text-xs font-semibold text-[#4B6159] text-right">
                  {lang === 'bn' ? 'পদক্ষেপ' : 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0]">
              {scopedPayments.map((payment) => {
                const student = dataset.students.find((s) => s.id === payment.student_id);
                const invoice = dataset.student_invoices.find((i) => i.id === payment.invoice_id);
                const feeHead = dataset.fee_heads.find((f) => f.id === invoice?.fee_head_id);
                const fund = dataset.fund_accounts.find((f) => f.id === payment.fund_account_id);

                return (
                  <tr
                    key={payment.id}
                    className={`transition-colors ${payment.is_voided ? 'bg-[#FDF8F8] text-[#7A5050]' : 'hover:bg-[#F9FBFA]'}`}
                  >
                    <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                      {payment.receipt_number}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {student ? (lang === 'bn' ? student.name_bn : student.name_en) : payment.student_id}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {lang === 'bn'
                        ? PAYMENT_METHOD_LABELS[payment.method].bn
                        : PAYMENT_METHOD_LABELS[payment.method].en}
                      {payment.reference_id && (
                        <span className="block font-mono text-[11px] text-[#5B7068]">
                          {payment.reference_id}
                        </span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono text-sm tabular-nums whitespace-nowrap ${payment.is_voided ? 'line-through' : 'font-semibold text-[#111C18]'}`}>
                      {formatBdt(payment.amount_bdt, lang)}
                    </td>
                    <td className="px-4 py-3 text-xs max-w-[220px]">
                      {payment.is_voided ? (
                        <span className="text-[#9B1C1C]">
                          {lang === 'bn' ? 'বাতিল (VOID)' : 'VOID'} · {payment.void_reason}
                        </span>
                      ) : payment.edit_reason ? (
                        <span className="text-[#8A5A17]">
                          {lang === 'bn' ? 'সম্পাদিত' : 'Edited'} · {payment.edit_reason}
                        </span>
                      ) : (
                        <span className="text-[#0F5C43]">
                          {lang === 'bn' ? 'বৈধ' : 'Valid'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReceipt(
                              buildFeePaymentReceipt({
                                payment,
                                invoice,
                                student,
                                feeHead,
                                fund,
                                setting,
                              }),
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-md"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'bn' ? 'রশিদ' : 'Receipt'}</span>
                        </button>
                        {!payment.is_voided && (
                          <>
                            <button
                              type="button"
                              onClick={() => openVoidOrEdit('edit', payment)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#3E524B] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-md"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{lang === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openVoidOrEdit('void', payment)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#9B1C1C] border border-[#F0CECE] hover:bg-[#FDF2F2] rounded-md"
                            >
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{lang === 'bn' ? 'বাতিল' : 'Void'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Waiver / Fine Adjustment Modal */}
      {adjustingInvoice && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSaveAdjustment} className="bg-white border border-[#DCE3DF] rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111C18]">
                {lang === 'bn'
                  ? `ছাড় ও জরিমানা সমন্বয় (${adjustingInvoice.invoice_number})`
                  : `Waiver & Fine (${adjustingInvoice.invoice_number})`}
              </h3>
              <button type="button" onClick={() => setAdjustingInvoice(null)} aria-label="Close modal" className="p-1.5 text-[#5B7068] hover:text-[#111C18]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="waiver-input" className="block text-xs text-[#4B6159] mb-1">
                  {lang === 'bn' ? 'ছাড় / ওয়েভার (৳)' : 'Waiver (BDT)'}
                </label>
                <input
                  id="waiver-input"
                  type="number"
                  min={0}
                  max={adjustingInvoice.amount_bdt}
                  value={waiverInput}
                  onChange={(e) => setWaiverInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-[#DCE3DF] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="fine-input" className="block text-xs text-[#4B6159] mb-1">
                  {lang === 'bn' ? 'বিলম্ব জরিমানা (৳)' : 'Late Fine (BDT)'}
                </label>
                <input
                  id="fine-input"
                  type="number"
                  min={0}
                  value={fineInput}
                  onChange={(e) => setFineInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-[#DCE3DF] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label htmlFor="adj-reason" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'সমন্বয়ের কারণ (বাধ্যতামূলক) *' : 'Adjustment Reason (Mandatory) *'}
              </label>
              <textarea
                id="adj-reason"
                required
                minLength={5}
                rows={2}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: এতিম / মেধাবী ছাত্র বিশেষ ছাড় অথবা বিলম্ব ফি...' : 'e.g. Merit concession or late payment fine...'}
                className="w-full px-3 py-2 text-sm border border-[#DCE3DF] rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjustingInvoice(null)} className="px-4 py-2 text-xs font-medium text-[#4B6159] border border-[#DCE3DF] rounded-lg">
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" disabled={submitting} className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg">
                {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Adjustment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mandatory Reason Modal for Payment Void or Edit */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleConfirmVoidOrEdit} className="bg-white border border-[#DCE3DF] rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#111C18]">
                {actionModal.mode === 'void'
                  ? lang === 'bn'
                    ? `রশিদ বাতিল (VOID): ${actionModal.payment.receipt_number}`
                    : `Void Payment: ${actionModal.payment.receipt_number}`
                  : lang === 'bn'
                    ? `রশিদ সম্পাদনা: ${actionModal.payment.receipt_number}`
                    : `Edit Payment: ${actionModal.payment.receipt_number}`}
              </h3>
              <button type="button" onClick={() => setActionModal(null)} aria-label="Close modal" className="p-1.5 text-[#5B7068] hover:text-[#111C18]">
                <X className="w-4 h-4" />
              </button>
            </div>

            {actionModal.mode === 'edit' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="edit-pay-amount" className="block text-xs text-[#4B6159] mb-1">
                      {lang === 'bn' ? 'সংশোধিত টাকা (৳)' : 'Corrected Amount'}
                    </label>
                    <input
                      id="edit-pay-amount"
                      type="number"
                      min={1}
                      required
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-[#DCE3DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-pay-method" className="block text-xs text-[#4B6159] mb-1">
                      {lang === 'bn' ? 'মাধ্যম' : 'Channel'}
                    </label>
                    <select
                      id="edit-pay-method"
                      value={editMethod}
                      onChange={(e) => setEditMethod(e.target.value as PaymentMethod)}
                      className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
                    >
                      {METHODS.map((m) => (
                        <option key={m} value={m}>
                          {lang === 'bn' ? PAYMENT_METHOD_LABELS[m].bn : PAYMENT_METHOD_LABELS[m].en}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="edit-pay-ref" className="block text-xs text-[#4B6159] mb-1">
                    {lang === 'bn' ? 'রেফারেন্স / TrxID' : 'Reference / TrxID'}
                  </label>
                  <input
                    id="edit-pay-ref"
                    type="text"
                    maxLength={80}
                    value={editRef}
                    onChange={(e) => setEditRef(e.target.value)}
                    className="w-full min-h-[42px] px-3 text-sm font-mono border border-[#DCE3DF] rounded-lg"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="mandatory-reason" className="block text-xs font-medium text-[#111C18] mb-1">
                {lang === 'bn'
                  ? 'বাধ্যতামূলক কারণ (অডিট লগে অপরিবর্তনীয়ভাবে সংরক্ষিত হবে) *'
                  : 'Mandatory Reason (Recorded immutably in audit_logs) *'}
              </label>
              <textarea
                id="mandatory-reason"
                required
                minLength={5}
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder={
                  actionModal.mode === 'void'
                    ? lang === 'bn'
                      ? 'যেমন: ডাবল এন্ট্রি বা ভুল রোল নম্বরে জমা হয়েছে...'
                      : 'e.g. Duplicate entry or wrong student roll...'
                    : lang === 'bn'
                      ? 'যেমন: ভুল TrxID সংশোধন বা টাকার অংক সমন্বয়...'
                      : 'e.g. Correcting TrxID or payment channel...'
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9B1C1C]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActionModal(null)} className="px-4 py-2 text-xs font-medium text-[#4B6159] border border-[#DCE3DF] rounded-lg">
                {lang === 'bn' ? 'ফিরে যান' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-4 py-2 text-xs font-medium text-white rounded-lg ${
                  actionModal.mode === 'void'
                    ? 'bg-[#9B1C1C] hover:bg-[#7F1D1D]'
                    : 'bg-[#0F5C43] hover:bg-[#0B4734]'
                }`}
              >
                {actionModal.mode === 'void'
                  ? lang === 'bn'
                    ? 'নিশ্চিত বাতিল (VOID)'
                    : 'Confirm Void'
                  : lang === 'bn'
                    ? 'সংশোধন সংরক্ষণ করুন'
                    : 'Save Edit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
