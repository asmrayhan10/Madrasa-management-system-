import { Download, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { sanitizeCsvCell, triggerCsvDownload } from '../../lib/csvHelper.ts';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { formatBdt } from '../../lib/i18n.ts';
import {
  EXPENSE_CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  buildExpenseVoucherReceipt,
  type ReceiptDocument,
} from '../../lib/receiptBuilder.ts';
import type {
  ExpenseCategory,
  ExpenseVoucher,
  FundAccount,
  HijriOffset,
  Language,
  MmsDataset,
  PaymentMethod,
  Setting,
} from '../../types/mms.ts';

interface ExpensesAndCashbookTabProps {
  lang: Language;
  branchId: string;
  dataset: MmsDataset;
  setting?: Setting;
  onRecordExpenseVoucher: (params: {
    fundId: string;
    category: ExpenseCategory;
    payeeName: string;
    descriptionBn: string;
    amountBdt: number;
    method: PaymentMethod;
    referenceId: string;
  }) => Promise<{ voucher: ExpenseVoucher; fund: FundAccount }>;
  onOpenReceipt: (receipt: ReceiptDocument) => void;
}

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];
const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];

export function ExpensesAndCashbookTab({
  lang,
  branchId,
  dataset,
  setting,
  onRecordExpenseVoucher,
  onOpenReceipt,
}: ExpensesAndCashbookTabProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [cashbookDate, setCashbookDate] = useState(todayIso);
  const [channelFilter, setChannelFilter] = useState<'all' | PaymentMethod>('all');

  const scopedFunds = useMemo(() => {
    const active = dataset.fund_accounts.filter((f) => !f.is_deleted);
    return branchId === 'all' ? active : active.filter((f) => f.branch_id === branchId);
  }, [dataset.fund_accounts, branchId]);

  const [fundId, setFundId] = useState<string>(scopedFunds[0]?.id ?? 'fund-general');
  const [category, setCategory] = useState<ExpenseCategory>('food_boarding');
  const [payee, setPayee] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [refId, setRefId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedFund = scopedFunds.find((f) => f.id === fundId);
  const hijriOffset: HijriOffset = setting?.hijri_day_offset ?? 0;

  const cashbookDateObj = useMemo(() => {
    const parsed = new Date(`${cashbookDate}T12:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }, [cashbookDate]);

  const cashbookRows = useMemo(() => {
    const rows: {
      id: string;
      time: string;
      ref: string;
      type: 'fee' | 'donation' | 'expense';
      party: string;
      fundName: string;
      method: PaymentMethod;
      inflow: number;
      outflow: number;
    }[] = [];

    for (const p of dataset.payments) {
      if (p.is_deleted || p.is_voided) continue;
      if (branchId !== 'all' && p.branch_id !== branchId) continue;
      if (!p.paid_at.startsWith(cashbookDate)) continue;
      if (channelFilter !== 'all' && p.method !== channelFilter) continue;
      const stu = dataset.students.find((s) => s.id === p.student_id);
      const f = dataset.fund_accounts.find((fa) => fa.id === p.fund_account_id);
      rows.push({
        id: `cb-p-${p.id}`,
        time: p.paid_at.slice(11, 16) || '09:00',
        ref: p.receipt_number,
        type: 'fee',
        party: stu ? (lang === 'bn' ? stu.name_bn : stu.name_en) : p.student_id,
        fundName: f ? (lang === 'bn' ? f.name_bn : f.name_en) : '—',
        method: p.method,
        inflow: p.amount_bdt,
        outflow: 0,
      });
    }

    for (const d of dataset.donations) {
      if (d.is_deleted) continue;
      if (branchId !== 'all' && d.branch_id !== branchId) continue;
      if (!d.donated_at.startsWith(cashbookDate)) continue;
      if (channelFilter !== 'all' && d.method !== channelFilter) continue;
      const donor = dataset.donors.find((dn) => dn.id === d.donor_id);
      const f = dataset.fund_accounts.find((fa) => fa.id === d.fund_account_id);
      rows.push({
        id: `cb-d-${d.id}`,
        time: d.donated_at.slice(11, 16) || '10:00',
        ref: d.receipt_number,
        type: 'donation',
        party: d.is_anonymous
          ? lang === 'bn'
            ? 'গোপন দাতা'
            : 'Anonymous'
          : donor
            ? lang === 'bn'
              ? donor.name_bn
              : donor.name_en
            : d.donor_id,
        fundName: f ? (lang === 'bn' ? f.name_bn : f.name_en) : '—',
        method: d.method,
        inflow: d.amount_bdt,
        outflow: 0,
      });
    }

    for (const v of dataset.expense_vouchers) {
      if (v.is_deleted || v.status === 'voided') continue;
      if (branchId !== 'all' && v.branch_id !== branchId) continue;
      if (!v.vouchered_at.startsWith(cashbookDate)) continue;
      if (channelFilter !== 'all' && v.method !== channelFilter) continue;
      const f = dataset.fund_accounts.find((fa) => fa.id === v.fund_account_id);
      rows.push({
        id: `cb-v-${v.id}`,
        time: v.vouchered_at.slice(11, 16) || '11:00',
        ref: v.voucher_number,
        type: 'expense',
        party: v.payee_name,
        fundName: f ? (lang === 'bn' ? f.name_bn : f.name_en) : '—',
        method: v.method,
        inflow: 0,
        outflow: v.amount_bdt,
      });
    }

    return rows.sort((a, b) => a.time.localeCompare(b.time));
  }, [dataset.payments, dataset.donations, dataset.expense_vouchers, dataset.students, dataset.donors, dataset.fund_accounts, cashbookDate, channelFilter, branchId, lang]);

  const cashbookTotals = useMemo(() => {
    const totalIn = cashbookRows.reduce((s, r) => s + r.inflow, 0);
    const totalOut = cashbookRows.reduce((s, r) => s + r.outflow, 0);
    const byChannel: Record<PaymentMethod, number> = { cash: 0, bkash: 0, nagad: 0, bank: 0 };
    for (const r of cashbookRows) {
      byChannel[r.method] += r.inflow - r.outflow;
    }
    return { totalIn, totalOut, net: totalIn - totalOut, byChannel };
  }, [cashbookRows]);

  const scopedVouchers = useMemo(() => {
    const active = dataset.expense_vouchers.filter((v) => !v.is_deleted);
    const filtered = branchId === 'all' ? active : active.filter((v) => v.branch_id === branchId);
    return [...filtered].sort((a, b) => (b.vouchered_at || '').localeCompare(a.vouchered_at || ''));
  }, [dataset.expense_vouchers, branchId]);

  const handleSubmitVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ type: 'err', text: lang === 'bn' ? 'সঠিক ব্যয়ের পরিমাণ লিখুন।' : 'Enter a valid expense amount.' });
      return;
    }
    if (selectedFund && amt > selectedFund.balance_bdt) {
      setFeedback({
        type: 'err',
        text:
          lang === 'bn'
            ? `নির্বাচিত তহবিলে পর্যাপ্ত স্থিতি নেই (${formatBdt(selectedFund.balance_bdt, 'bn')})।`
            : `Insufficient balance in selected fund (${formatBdt(selectedFund.balance_bdt, 'en')}).`,
      });
      return;
    }
    setSubmitting(true);
    try {
      const { voucher, fund } = await onRecordExpenseVoucher({
        fundId,
        category,
        payeeName: payee.trim(),
        descriptionBn: description.trim(),
        amountBdt: Math.round(amt),
        method,
        referenceId: refId.trim(),
      });
      setPayee('');
      setDescription('');
      setAmount('');
      setRefId('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? `ব্যয় ভাউচার ${voucher.voucher_number} অনুমোদিত ও তহবিল থেকে সমন্বিত হয়েছে।`
            : `Expense voucher ${voucher.voucher_number} posted and deducted from fund.`,
      });
      onOpenReceipt(buildExpenseVoucherReceipt({ voucher, fund, setting }));
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Failed to create voucher.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCashbookCsv = () => {
    const header = ['Time', 'Reference', 'Type', 'Party', 'Fund', 'Channel', 'Inflow_BDT', 'Outflow_BDT']
      .join(',');
    const lines = cashbookRows.map((r) =>
      [r.time, r.ref, r.type, r.party, r.fundName, r.method, r.inflow, r.outflow]
        .map(sanitizeCsvCell)
        .join(','),
    );
    triggerCsvDownload(`cashbook-${cashbookDate}.csv`, [header, ...lines].join('\n'));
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

      {/* Daily Cashbook Section */}
      <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#EEF2F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#111C18]">
              {lang === 'bn' ? 'দৈনিক ক্যাশবুক (Daily Cashbook)' : 'Daily Cashbook'}
            </h2>
            <p className="text-xs text-[#4B6159] mt-0.5 tabular-nums">
              {formatAdjustedHijriDate(hijriOffset, lang, cashbookDateObj)} · {formatGregorianDate(lang, cashbookDateObj)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Cashbook date"
              value={cashbookDate}
              onChange={(e) => setCashbookDate(e.target.value)}
              className="min-h-[40px] px-3 text-xs font-mono border border-[#DCE3DF] rounded-lg bg-white"
            />
            <select
              aria-label="Channel filter"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'all' | PaymentMethod)}
              className="min-h-[40px] px-3 text-xs border border-[#DCE3DF] rounded-lg bg-white"
            >
              <option value="all">{lang === 'bn' ? 'সকল মাধ্যম' : 'All Channels'}</option>
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {lang === 'bn' ? PAYMENT_METHOD_LABELS[m].bn : PAYMENT_METHOD_LABELS[m].en}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCashbookCsv}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EEF2F0] border-b border-[#EEF2F0] bg-[#FAFBFB]">
          <div className="p-4">
            <p className="text-xs text-[#4B6159]">{lang === 'bn' ? 'মোট জমা (আয়)' : 'Total Inflow'}</p>
            <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#0F5C43]">
              +{formatBdt(cashbookTotals.totalIn, lang)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#4B6159]">{lang === 'bn' ? 'মোট খরচ (ব্যয়)' : 'Total Outflow'}</p>
            <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#9B1C1C]">
              -{formatBdt(cashbookTotals.totalOut, lang)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#4B6159]">{lang === 'bn' ? 'নিট স্থিতি' : 'Net Daily Flow'}</p>
            <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-[#111C18]">
              {cashbookTotals.net >= 0
                ? formatBdt(cashbookTotals.net, lang)
                : `-${formatBdt(Math.abs(cashbookTotals.net), lang)}`}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#4B6159]">{lang === 'bn' ? 'মাধ্যমভিত্তিক নিট' : 'Net by Channel'}</p>
            <p className="mt-1 text-[11px] font-mono tabular-nums text-[#3E524B]">
              Cash {formatBdt(cashbookTotals.byChannel.cash, lang)} · Bank {formatBdt(cashbookTotals.byChannel.bank, lang)}
              <br />
              bKash {formatBdt(cashbookTotals.byChannel.bkash, lang)} · Nagad {formatBdt(cashbookTotals.byChannel.nagad, lang)}
            </p>
          </div>
        </div>

        {/* Cashbook Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'সময় / রেফ' : 'Time / Ref'}
                </th>
                <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'বিবরণ ও তহবিল' : 'Party & Fund'}
                </th>
                <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                  {lang === 'bn' ? 'মাধ্যম' : 'Channel'}
                </th>
                <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                  {lang === 'bn' ? 'জমা (৳)' : 'Inflow'}
                </th>
                <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                  {lang === 'bn' ? 'খরচ (৳)' : 'Outflow'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0]">
              {cashbookRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#5B7068]">
                    {lang === 'bn'
                      ? 'এই তারিখে কোনো লেনদেন নেই। উপরের তারিখ পরিবর্তন করুন (নমুনা তারিখ: 2026-12-19)।'
                      : 'No transactions on this date. Try selecting 2026-12-19 for sample activity.'}
                  </td>
                </tr>
              ) : (
                cashbookRows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F9FBFA]">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {row.ref}
                      <span className="block text-[10px] text-[#5B7068]">{row.time}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-sm text-[#111C18]">{row.party}</p>
                      <p className="text-[11px] text-[#5B7068]">{row.fundName}</p>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-[#3E524B] whitespace-nowrap">
                      {PAYMENT_METHOD_LABELS[row.method][lang]}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-[#0F5C43] whitespace-nowrap">
                      {row.inflow > 0 ? formatBdt(row.inflow, lang) : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-[#9B1C1C] whitespace-nowrap">
                      {row.outflow > 0 ? formatBdt(row.outflow, lang) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Expense Voucher Form + Register */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form onSubmit={handleSubmitVoucher} className="lg:col-span-5 bg-white border border-[#DCE3DF] rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#111C18]">
            {lang === 'bn' ? 'নতুন ব্যয় ভাউচার তৈরি' : 'Create Expense Voucher'}
          </h2>

          <div>
            <label htmlFor="exp-fund" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn' ? 'উৎস তহবিল' : 'Source Fund'}
            </label>
            <select
              id="exp-fund"
              value={fundId}
              onChange={(e) => setFundId(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
            >
              {scopedFunds.map((f) => (
                <option key={f.id} value={f.id}>
                  {lang === 'bn' ? f.name_bn : f.name_en} ({formatBdt(f.balance_bdt, lang)})
                </option>
              ))}
            </select>
            {selectedFund?.type === 'zakat' && (
              <p className="mt-1.5 text-xs text-[#8A5A17]">
                {lang === 'bn'
                  ? 'সতর্কতা: যাকাত তহবিলের অর্থ কেবল শরঈ তামলীক শর্ত পূরণ করে যোগ্য অসচ্ছল/এতিম ছাত্রদের জন্য ব্যয়যোগ্য।'
                  : 'Compliance notice: Zakat funds must be disbursed strictly under Shariah Tamleek.'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-cat" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'ব্যয়ের খাত' : 'Category'}
              </label>
              <select
                id="exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {EXPENSE_CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'পরিমাণ (৳ BDT) *' : 'Amount (BDT) *'}
              </label>
              <input
                id="exp-amount"
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-[#DCE3DF] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exp-payee" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn' ? 'প্রাপকের নাম / প্রতিষ্ঠান *' : 'Payee / Vendor *'}
            </label>
            <input
              id="exp-payee"
              type="text"
              required
              maxLength={160}
              value={payee}
              onChange={(e) => setPayee(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: মেসার্স করিম ট্রেডার্স' : 'e.g. M/S Karim Traders'}
              className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="exp-desc" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn' ? 'ব্যয়ের বিবরণ *' : 'Description *'}
            </label>
            <textarea
              id="exp-desc"
              required
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#DCE3DF] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exp-method" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'মাধ্যম' : 'Channel'}
              </label>
              <select
                id="exp-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
              >
                {METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m][lang]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-ref" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'চেক / রেফারেন্স' : 'Cheque / Ref'}
              </label>
              <input
                id="exp-ref"
                type="text"
                maxLength={80}
                value={refId}
                onChange={(e) => setRefId(e.target.value)}
                className="w-full min-h-[42px] px-3 text-sm font-mono border border-[#DCE3DF] rounded-lg"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 text-sm font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg"
          >
            {submitting
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Posting...'
              : lang === 'bn'
                ? 'ভাউচার সংরক্ষণ ও প্রিন্ট করুন'
                : 'Post Voucher & Print'}
          </button>
        </form>

        {/* Expense Vouchers Register */}
        <section className="lg:col-span-7 bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EEF2F0]">
            <h2 className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'ব্যয় ভাউচার রেজিস্টার' : 'Expense Vouchers Register'}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'ভাউচার নং' : 'Voucher'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'প্রাপক ও খাত' : 'Payee & Fund'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                    {lang === 'bn' ? 'টাকা' : 'Amount'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                    {lang === 'bn' ? 'প্রিন্ট' : 'Print'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {scopedVouchers.map((voucher) => {
                  const fund = dataset.fund_accounts.find((f) => f.id === voucher.fund_account_id);
                  return (
                    <tr key={voucher.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                        {voucher.voucher_number}
                        <span className="block text-[10px] text-[#5B7068]">
                          {voucher.vouchered_at.slice(0, 10)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="text-sm text-[#111C18]">{voucher.payee_name}</p>
                        <p className="text-[11px] text-[#5B7068]">
                          {EXPENSE_CATEGORY_LABELS[voucher.category][lang]} · {fund ? (lang === 'bn' ? fund.name_bn : fund.name_en) : ''}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-[#9B1C1C] whitespace-nowrap">
                        {formatBdt(voucher.amount_bdt, lang)}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenReceipt(
                              buildExpenseVoucherReceipt({ voucher, fund, setting }),
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-md"
                        >
                          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'bn' ? 'ভাউচার' : 'Voucher'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
