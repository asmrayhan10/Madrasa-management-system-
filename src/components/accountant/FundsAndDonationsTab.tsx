import { Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatBdt } from '../../lib/i18n.ts';
import {
  PAYMENT_METHOD_LABELS,
  buildDonationReceipt,
  type ReceiptDocument,
} from '../../lib/receiptBuilder.ts';
import type {
  Donation,
  Donor,
  FundAccount,
  Language,
  MmsDataset,
  PaymentMethod,
  Setting,
} from '../../types/mms.ts';

interface FundsAndDonationsTabProps {
  lang: Language;
  branchId: string;
  dataset: MmsDataset;
  setting?: Setting;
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
  onOpenReceipt: (receipt: ReceiptDocument) => void;
}

const METHODS: PaymentMethod[] = ['cash', 'bkash', 'nagad', 'bank'];

export function FundsAndDonationsTab({
  lang,
  branchId,
  dataset,
  setting,
  onRecordDonation,
  onOpenReceipt,
}: FundsAndDonationsTabProps) {
  const scopedFunds = useMemo(() => {
    const active = dataset.fund_accounts.filter((f) => !f.is_deleted);
    return branchId === 'all' ? active : active.filter((f) => f.branch_id === branchId);
  }, [dataset.fund_accounts, branchId]);

  const [selectedFundId, setSelectedFundId] = useState<string>('all');
  const [donorMode, setDonorMode] = useState<'existing' | 'new'>('existing');
  const [donorId, setDonorId] = useState<string>(dataset.donors[0]?.id ?? '');
  const [newDonorName, setNewDonorName] = useState('');
  const [newDonorPhone, setNewDonorPhone] = useState('');
  const [donationFundId, setDonationFundId] = useState<string>(
    scopedFunds.find((f) => f.type === 'zakat')?.id ?? scopedFunds[0]?.id ?? 'fund-zakat',
  );
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('bank');
  const [refId, setRefId] = useState('');
  const [purpose, setPurpose] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const scopedDonations = useMemo(() => {
    const list = dataset.donations.filter((d) => !d.is_deleted);
    const branchFiltered = branchId === 'all' ? list : list.filter((d) => d.branch_id === branchId);
    const fundFiltered =
      selectedFundId === 'all'
        ? branchFiltered
        : branchFiltered.filter((d) => d.fund_account_id === selectedFundId);
    return [...fundFiltered].sort((a, b) => (b.donated_at || '').localeCompare(a.donated_at || ''));
  }, [dataset.donations, branchId, selectedFundId]);

  const fundStats = useMemo(() => {
    return scopedFunds.map((fund) => {
      const feeIn = dataset.payments
        .filter((p) => !p.is_deleted && !p.is_voided && p.fund_account_id === fund.id)
        .reduce((s, p) => s + p.amount_bdt, 0);
      const donIn = dataset.donations
        .filter((d) => !d.is_deleted && d.fund_account_id === fund.id)
        .reduce((s, d) => s + d.amount_bdt, 0);
      const expOut = dataset.expense_vouchers
        .filter((v) => !v.is_deleted && v.status !== 'voided' && v.fund_account_id === fund.id)
        .reduce((s, v) => s + v.amount_bdt, 0);
      return { fund, feeIn, donIn, expOut };
    });
  }, [scopedFunds, dataset.payments, dataset.donations, dataset.expense_vouchers]);

  const ledgerEntries = useMemo(() => {
    const items: {
      id: string;
      date: string;
      ref: string;
      fundId: string;
      type: 'in_fee' | 'in_don' | 'out_exp';
      description: string;
      method: PaymentMethod;
      amount: number;
    }[] = [];

    for (const p of dataset.payments) {
      if (p.is_deleted || p.is_voided) continue;
      if (selectedFundId !== 'all' && p.fund_account_id !== selectedFundId) continue;
      if (branchId !== 'all' && p.branch_id !== branchId) continue;
      const stu = dataset.students.find((s) => s.id === p.student_id);
      items.push({
        id: `led-p-${p.id}`,
        date: p.paid_at,
        ref: p.receipt_number,
        fundId: p.fund_account_id,
        type: 'in_fee',
        description: stu ? `${lang === 'bn' ? 'ফি আদায়' : 'Fee'}: ${lang === 'bn' ? stu.name_bn : stu.name_en}` : p.receipt_number,
        method: p.method,
        amount: p.amount_bdt,
      });
    }

    for (const d of dataset.donations) {
      if (d.is_deleted) continue;
      if (selectedFundId !== 'all' && d.fund_account_id !== selectedFundId) continue;
      if (branchId !== 'all' && d.branch_id !== branchId) continue;
      const donor = dataset.donors.find((dn) => dn.id === d.donor_id);
      items.push({
        id: `led-d-${d.id}`,
        date: d.donated_at,
        ref: d.receipt_number,
        fundId: d.fund_account_id,
        type: 'in_don',
        description: d.is_anonymous
          ? lang === 'bn'
            ? 'গোপন দাতার অনুদান'
            : 'Anonymous Donation'
          : `${lang === 'bn' ? 'অনুদান' : 'Donation'}: ${donor ? (lang === 'bn' ? donor.name_bn : donor.name_en) : d.donor_id}`,
        method: d.method,
        amount: d.amount_bdt,
      });
    }

    for (const v of dataset.expense_vouchers) {
      if (v.is_deleted || v.status === 'voided') continue;
      if (selectedFundId !== 'all' && v.fund_account_id !== selectedFundId) continue;
      if (branchId !== 'all' && v.branch_id !== branchId) continue;
      items.push({
        id: `led-v-${v.id}`,
        date: v.vouchered_at,
        ref: v.voucher_number,
        fundId: v.fund_account_id,
        type: 'out_exp',
        description: `${lang === 'bn' ? 'ব্যয়' : 'Expense'}: ${v.payee_name}`,
        method: v.method,
        amount: -v.amount_bdt,
      });
    }

    return items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [dataset.payments, dataset.donations, dataset.expense_vouchers, dataset.students, dataset.donors, selectedFundId, branchId, lang]);

  const handleCreateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ type: 'err', text: lang === 'bn' ? 'সঠিক অনুদানের পরিমাণ লিখুন।' : 'Enter a valid donation amount.' });
      return;
    }
    if (donorMode === 'new' && !isAnonymous && newDonorName.trim().length < 2) {
      setFeedback({ type: 'err', text: lang === 'bn' ? 'নতুন দাতার নাম লিখুন।' : 'Enter the new donor name.' });
      return;
    }
    if (method !== 'cash' && refId.trim().length < 3) {
      setFeedback({
        type: 'err',
        text: lang === 'bn' ? 'ব্যাংক/বিকাশ/নগদ রেফারেন্স নং লিখুন।' : 'Reference ID is required for Bank/bKash/Nagad.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await onRecordDonation({
        donorId: donorMode === 'existing' ? donorId : undefined,
        newDonorNameBn: donorMode === 'new' ? newDonorName.trim() : undefined,
        newDonorNameEn: donorMode === 'new' ? newDonorName.trim() : undefined,
        newDonorPhone: donorMode === 'new' ? newDonorPhone.trim() : undefined,
        fundId: donationFundId,
        amountBdt: Math.round(amt),
        method,
        referenceId: refId.trim(),
        purposeBn: purpose.trim() || (lang === 'bn' ? 'মাদরাসা তহবিল অনুদান' : 'Madrasa fund donation'),
        isAnonymous,
      });
      setAmount('');
      setRefId('');
      setPurpose('');
      setNewDonorName('');
      setNewDonorPhone('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? `অনুদান রশিদ ${result.donation.receipt_number} সংরক্ষিত ও তহবিলে যোগ হয়েছে।`
            : `Donation receipt ${result.donation.receipt_number} recorded and posted to fund ledger.`,
      });
      onOpenReceipt(
        buildDonationReceipt({
          donation: result.donation,
          donor: result.donor,
          fund: result.fund,
          setting,
        }),
      );
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Failed to record donation.',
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

      {/* Segregated Fund Cards (General, Zakat, Sadaqah, Lillah Boarding, Construction) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {fundStats.map(({ fund, feeIn, donIn, expOut }) => {
          const isActive = selectedFundId === fund.id;
          return (
            <button
              key={fund.id}
              type="button"
              onClick={() => setSelectedFundId(isActive ? 'all' : fund.id)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                isActive
                  ? 'bg-[#ECF5F1] border-[#0F5C43]'
                  : 'bg-white border-[#DCE3DF] hover:bg-[#F9FBFA]'
              }`}
            >
              <p className="text-xs font-medium text-[#111C18] truncate">
                {lang === 'bn' ? fund.name_bn : fund.name_en}
              </p>
              <p className="mt-1.5 text-lg font-mono font-semibold tabular-nums text-[#0F5C43]">
                {formatBdt(fund.balance_bdt, lang)}
              </p>
              <p className="mt-1 text-[11px] text-[#5B7068]">
                {fund.is_restricted
                  ? lang === 'bn'
                    ? 'শরঈ পৃথক হিসাব'
                    : 'Restricted'
                  : lang === 'bn'
                    ? 'সাধারণ হিসাব'
                    : 'Unrestricted'}
              </p>
              <p className="mt-2 pt-2 border-t border-[#EEF2F0] text-[10px] font-mono tabular-nums text-[#4B6159]">
                +{formatBdt(feeIn + donIn, lang)} / -{formatBdt(expOut, lang)}
              </p>
            </button>
          );
        })}
      </div>

      {/* Donation Entry Form + Donor Receipts History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleCreateDonation}
          className="lg:col-span-5 bg-white border border-[#DCE3DF] rounded-xl p-5 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#111C18]">
              {lang === 'bn' ? 'নতুন অনুদান ও দাতা রশিদ তৈরি' : 'New Donor Receipt'}
            </h2>
            <p className="text-xs text-[#5B7068] mt-0.5">
              {lang === 'bn'
                ? 'যাকাত, সাদাকাহ, লিল্লাহ বোর্ডিং ও নির্মাণ তহবিল পৃথকভাবে সংরক্ষিত হয়।'
                : 'Donations post directly into segregated fund ledgers with QR receipts.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EDF1EF] rounded-lg">
            <button
              type="button"
              onClick={() => setDonorMode('existing')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${donorMode === 'existing' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'}`}
            >
              {lang === 'bn' ? 'তালিকাভুক্ত দাতা' : 'Existing Donor'}
            </button>
            <button
              type="button"
              onClick={() => setDonorMode('new')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md ${donorMode === 'new' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'}`}
            >
              {lang === 'bn' ? 'নতুন দাতা' : 'New Donor'}
            </button>
          </div>

          {donorMode === 'existing' ? (
            <div>
              <label htmlFor="don-existing" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'দাতা নির্বাচন করুন' : 'Select Donor'}
              </label>
              <select
                id="don-existing"
                value={donorId}
                onChange={(e) => setDonorId(e.target.value)}
                className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
              >
                {dataset.donors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'bn' ? d.name_bn : d.name_en} ({formatBdt(d.total_donated_bdt, lang)})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="don-new-name" className="block text-xs text-[#4B6159] mb-1">
                  {lang === 'bn' ? 'দাতার নাম' : 'Donor Name'}
                </label>
                <input
                  id="don-new-name"
                  type="text"
                  disabled={isAnonymous}
                  value={newDonorName}
                  onChange={(e) => setNewDonorName(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: আলহাজ্ব আবদুল্লাহ' : 'e.g. Alhaj Abdullah'}
                  className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg disabled:bg-[#F3F6F4]"
                />
              </div>
              <div>
                <label htmlFor="don-new-phone" className="block text-xs text-[#4B6159] mb-1">
                  {lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}
                </label>
                <input
                  id="don-new-phone"
                  type="text"
                  disabled={isAnonymous}
                  value={newDonorPhone}
                  onChange={(e) => setNewDonorPhone(e.target.value)}
                  placeholder="+880 1711-..."
                  className="w-full min-h-[42px] px-3 text-sm font-mono border border-[#DCE3DF] rounded-lg disabled:bg-[#F3F6F4]"
                />
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[#3E524B] cursor-pointer">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="rounded border-[#DCE3DF]"
            />
            <span>{lang === 'bn' ? 'রশিদে নাম গোপন রাখুন (Anonymous)' : 'Keep donor anonymous on receipt'}</span>
          </label>

          <div>
            <label htmlFor="don-fund" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn' ? 'তহবিল নির্বাচন করুন' : 'Target Segregated Fund'}
            </label>
            <select
              id="don-fund"
              value={donationFundId}
              onChange={(e) => setDonationFundId(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg bg-white"
            >
              {scopedFunds.map((f) => (
                <option key={f.id} value={f.id}>
                  {lang === 'bn' ? f.name_bn : f.name_en}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="don-amount" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'পরিমাণ (৳ BDT) *' : 'Amount (BDT) *'}
              </label>
              <input
                id="don-amount"
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full min-h-[42px] px-3 text-sm font-mono tabular-nums border border-[#DCE3DF] rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="don-method" className="block text-xs text-[#4B6159] mb-1">
                {lang === 'bn' ? 'মাধ্যম' : 'Channel'}
              </label>
              <select
                id="don-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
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
            <label htmlFor="don-ref" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn'
                ? method === 'cash'
                  ? 'রেফারেন্স নং (ঐচ্ছিক)'
                  : 'TrxID / ব্যাংক রেফারেন্স *'
                : 'Reference / TrxID'}
            </label>
            <input
              id="don-ref"
              type="text"
              required={method !== 'cash'}
              value={refId}
              onChange={(e) => setRefId(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm font-mono border border-[#DCE3DF] rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="don-purpose" className="block text-xs text-[#4B6159] mb-1">
              {lang === 'bn' ? 'উদ্দেশ্য / মন্তব্য' : 'Purpose / Note'}
            </label>
            <input
              id="don-purpose"
              type="text"
              maxLength={240}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: এতিম ছাত্রদের খাবার ও পোশাক' : 'e.g. Orphan meal & clothing support'}
              className="w-full min-h-[42px] px-3 text-sm border border-[#DCE3DF] rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-4 text-sm font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
          >
            {submitting
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : lang === 'bn'
                ? 'অনুদান গ্রহণ ও রশিদ প্রিন্ট'
                : 'Record Donation & Open Receipt'}
          </button>
        </form>

        {/* Donor Receipts + Selected Fund Ledger */}
        <div className="lg:col-span-7 space-y-5">
          <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEF2F0] flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#111C18]">
                {lang === 'bn' ? 'দাতা রশিদ তালিকা' : 'Donor Receipts'}
              </h2>
              {selectedFundId !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedFundId('all')}
                  className="text-xs font-medium text-[#0F5C43] hover:underline"
                >
                  {lang === 'bn' ? 'সকল তহবিল দেখান' : 'Show all funds'}
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                      {lang === 'bn' ? 'রশিদ' : 'Receipt'}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                      {lang === 'bn' ? 'দাতা / তহবিল' : 'Donor / Fund'}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                      {lang === 'bn' ? 'টাকা' : 'Amount'}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                      {lang === 'bn' ? 'রশিদ' : 'Print'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {scopedDonations.map((don) => {
                    const donor = dataset.donors.find((dn) => dn.id === don.donor_id);
                    const fund = dataset.fund_accounts.find((f) => f.id === don.fund_account_id);
                    return (
                      <tr key={don.id} className="hover:bg-[#F9FBFA]">
                        <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                          {don.receipt_number}
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="text-sm text-[#111C18]">
                            {don.is_anonymous
                              ? lang === 'bn'
                                ? 'গোপন দাতা'
                                : 'Anonymous'
                              : donor
                                ? lang === 'bn'
                                  ? donor.name_bn
                                  : donor.name_en
                                : don.donor_id}
                          </p>
                          <p className="text-[11px] text-[#5B7068]">
                            {fund ? (lang === 'bn' ? fund.name_bn : fund.name_en) : ''} · {PAYMENT_METHOD_LABELS[don.method][lang]}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-sm tabular-nums text-[#0F5C43] whitespace-nowrap">
                          {formatBdt(don.amount_bdt, lang)}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenReceipt(
                                buildDonationReceipt({ donation: don, donor, fund, setting }),
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-md"
                          >
                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'bn' ? 'প্রিন্ট' : 'Receipt'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Unified Segregated Ledger Entries */}
          <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EEF2F0]">
              <h2 className="text-sm font-semibold text-[#111C18]">
                {selectedFundId === 'all'
                  ? lang === 'bn'
                    ? 'সকল তহবিলের সমন্বিত লেজার'
                    : 'Combined Fund Ledger'
                  : `${lang === 'bn' ? 'নির্বাচিত তহবিলের লেজার' : 'Fund Ledger'}: ${
                      scopedFunds.find((f) => f.id === selectedFundId)?.[lang === 'bn' ? 'name_bn' : 'name_en'] ?? ''
                    }`}
              </h2>
            </div>
            <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                      {lang === 'bn' ? 'তারিখ / রেফ' : 'Date / Ref'}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                      {lang === 'bn' ? 'বিবরণ' : 'Description'}
                    </th>
                    <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                      {lang === 'bn' ? 'জমা / ব্যয়' : 'Debit / Credit'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {ledgerEntries.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F9FBFA]">
                      <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className="block text-[#111C18]">{item.ref}</span>
                        <span className="text-[10px] text-[#5B7068]">{item.date.slice(0, 10)}</span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-[#111C18]">
                        {item.description}
                        <span className="block text-[10px] text-[#5B7068]">
                          {PAYMENT_METHOD_LABELS[item.method][lang]}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          item.amount >= 0 ? 'text-[#0F5C43]' : 'text-[#9B1C1C]'
                        }`}
                      >
                        {item.amount >= 0
                          ? `+${formatBdt(item.amount, lang)}`
                          : `-${formatBdt(Math.abs(item.amount), lang)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
