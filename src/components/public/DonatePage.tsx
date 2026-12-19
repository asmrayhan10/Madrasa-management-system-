import { CheckCircle2, Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { PUBLIC_PAYMENT_CHANNELS } from '../../lib/publicContent.ts';
import type {
  Branch,
  DonationPledge,
  FundType,
  HijriOffset,
  Language,
  PublicTransparencySummary,
} from '../../types/mms.ts';
import { ListSkeleton, NetworkStatusBanner } from './PublicFeedback.tsx';
import { SlipActions } from './SlipActions.tsx';

interface DonatePageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  branches: Branch[];
  transparencySummaries: PublicTransparencySummary[];
  isLoading?: boolean;
  onSubmitPledge: (pledge: DonationPledge) => Promise<{ persistedLive: boolean }>;
}

const FUND_OPTIONS: Array<{
  type: FundType;
  bn: string;
  en: string;
  descBn: string;
  descEn: string;
  ruleBn: string;
  ruleEn: string;
}> = [
  {
    type: 'zakat',
    bn: 'যাকাত তহবিল',
    en: 'Zakat Fund',
    descBn: 'দরিদ্র ও এতিম শিক্ষার্থীদের তামলীক শর্তে বৃত্তি ও আবাসন সহায়তা।',
    descEn: 'Strictly ring-fenced for eligible students under Shariah Tamleek rules.',
    ruleBn: 'পৃথক শরিয়াহ হিসাব · তামলীক বাধ্যতামূলক',
    ruleEn: 'Ring-fenced · Tamleek compliant',
  },
  {
    type: 'sadaqah',
    bn: 'সাদাকাহ তহবিল',
    en: 'Sadaqah Fund',
    descBn: 'চিকিৎসা, বই-পুস্তক, শীতবস্ত্র ও জরুরি ছাত্রকল্যাণমূলক ব্যয়।',
    descEn: 'Books, healthcare, winter aid, and urgent student welfare initiatives.',
    ruleBn: 'নফল দান · কল্যাণমূলক ব্যয়',
    ruleEn: 'Voluntary charity · Welfare',
  },
  {
    type: 'lillah_boarding',
    bn: 'লিল্লাহ বোর্ডিং',
    en: 'Lillah Boarding',
    descBn: 'আবাসিক এতিম ও অসচ্ছল ছাত্রদের তিন বেলা খাবার ও থাকা।',
    descEn: 'Daily meals and residential care for orphans and underprivileged students.',
    ruleBn: 'এতিম ও গোরাবা আবাসন তহবিল',
    ruleEn: 'Orphan & residential meals',
  },
  {
    type: 'construction',
    bn: 'নির্মাণ ও উন্নয়ন',
    en: 'Construction Fund',
    descBn: 'নতুন শ্রেণিকক্ষ, মসজিদ সম্প্রসারণ ও গ্রন্থাগার উন্নয়ন।',
    descEn: 'New classrooms, masjid expansion, and academic library facilities.',
    ruleBn: 'সাদাকায়ে জারিয়াহ · স্থায়ী সম্পদ',
    ruleEn: 'Sadaqah Jariyah · Capital works',
  },
];

const PRESET_AMOUNTS = [500, 1000, 5000] as const;

function formatBdt(amount: number): string {
  return `৳ ${amount.toLocaleString('en-US')}`;
}

export function DonatePage({
  lang,
  hijriOffset,
  branches,
  transparencySummaries,
  isLoading = false,
  onSubmitPledge,
}: DonatePageProps) {
  const [selectedFund, setSelectedFund] = useState<FundType>('zakat');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [donorName, setDonorName] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [amountInput, setAmountInput] = useState('1000');
  const [customMode, setCustomMode] = useState(false);
  const amountInputRef = useRef<HTMLInputElement | null>(null);
  const [method, setMethod] = useState<'bkash' | 'nagad' | 'bank'>('bkash');
  const [referenceId, setReferenceId] = useState('');
  const [purposeNote, setPurposeNote] = useState('');
  const [copiedChannel, setCopiedChannel] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    pledge: DonationPledge;
    persistedLive: boolean;
  } | null>(null);

  const hijriLabel = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianLabel = formatGregorianDate(lang);

  const publicSummaries = useMemo(
    () => transparencySummaries.filter((s) => s.is_public),
    [transparencySummaries],
  );

  const totals = useMemo(() => {
    return publicSummaries.reduce(
      (acc, item) => ({
        income: acc.income + item.total_income_bdt,
        expense: acc.expense + item.total_expense_bdt,
        balance: acc.balance + item.closing_balance_bdt,
      }),
      { income: 0, expense: 0, balance: 0 },
    );
  }, [publicSummaries]);

  const maxBarValue = useMemo(() => {
    const vals = publicSummaries.flatMap((s) => [s.total_income_bdt, s.total_expense_bdt]);
    return Math.max(1, ...vals);
  }, [publicSummaries]);

  const activeFundMeta = FUND_OPTIONS.find((f) => f.type === selectedFund) ?? FUND_OPTIONS[0];
  const activeChannel = PUBLIC_PAYMENT_CHANNELS[method];

  const handleCopyNumber = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedChannel(key);
      window.setTimeout(() => setCopiedChannel(null), 1800);
    } catch {
      // Fallback ignored on restricted clipboard contexts
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = Math.round(Number(amountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 10) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ন্যূনতম ৳১০ বা তার বেশি সঠিক পরিমাণ লিখুন।'
          : 'Please enter a valid donation amount of at least ৳10.',
      );
      return;
    }

    const cleanedName = isAnonymous ? (lang === 'bn' ? 'গোপন দাতা' : 'Anonymous Donor') : donorName.trim();
    if (!isAnonymous && cleanedName.length < 2) {
      setFormError(
        lang === 'bn' ? 'অনুগ্রহ করে আপনার নাম লিখুন অথবা গোপন দাতা নির্বাচন করুন।' : 'Please enter your name or select Anonymous Donor.',
      );
      return;
    }

    const cleanedRef = referenceId.trim();
    if (cleanedRef.length < 4) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক bKash/Nagad TrxID অথবা ব্যাংক রেফারেন্স নম্বর দিন।'
          : 'Please provide a valid bKash/Nagad TrxID or bank reference ID.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const prefix =
        selectedFund === 'zakat'
          ? 'ZKT'
          : selectedFund === 'sadaqah'
            ? 'SDQ'
            : selectedFund === 'lillah_boarding'
              ? 'LIL'
              : selectedFund === 'construction'
                ? 'CON'
                : 'DON';
      const receiptNumber = `${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
      const mainBranchId = branches.find((b) => b.is_main)?.id ?? branches[0]?.id ?? 'branch-dhaka-main';

      const pledge: DonationPledge = {
        id: `plg-${Date.now()}`,
        receipt_number: receiptNumber,
        branch_id: mainBranchId,
        fund_type: selectedFund,
        donor_name: cleanedName,
        donor_phone: donorPhone.trim() || undefined,
        is_anonymous: isAnonymous,
        amount_bdt: parsedAmount,
        method,
        reference_id: cleanedRef,
        purpose_note: purposeNote.trim() || undefined,
        status: 'pending_verification',
        is_deleted: false,
        created_at: nowIso,
      };

      const { persistedLive } = await onSubmitPledge(pledge);
      setReceipt({ pledge, persistedLive });
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : lang === 'bn'
            ? 'অনুদানের তথ্য জমা দেওয়া যায়নি। আবার চেষ্টা করুন।'
            : 'Failed to submit donation pledge. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      {/* Header */}
      <div className="no-print border-b border-[#DCE3DF] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#0F5C43]">
            {lang === 'bn' ? 'দান, যাকাত ও আর্থিক স্বচ্ছতা পোর্টাল' : 'Donation & Financial Transparency Portal'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111C18]">
            {lang === 'bn' ? 'সদকায়ে জারিয়াহ ও লিল্লাহ তহবিলে অংশ নিন' : 'Support Zakat, Sadaqah & Lillah Boarding'}
          </h1>
          <p className="mt-2 text-sm text-[#4B6159] max-w-2xl leading-relaxed">
            {lang === 'bn'
              ? 'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা নীতিমালা অনুযায়ী প্রতিটি তহবিল পৃথক ব্যাংক/হিসাবের অধীনে পরিচালিত এবং অডিট লগ দ্বারা সুরক্ষিত।'
              : 'Under Bangladesh 2026 financial transparency rules, every fund is strictly segregated and audited with immutable logs.'}
          </p>
        </div>
        <p className="text-xs text-[#5B7068] tabular-nums shrink-0">
          {hijriLabel} · {gregorianLabel}
        </p>
      </div>

      <NetworkStatusBanner lang={lang} />

      {/* Dedicated Fund Cards */}
      <section className="no-print space-y-4">
        <h2 className="text-lg font-bold text-[#111C18]">
          {lang === 'bn' ? 'তহবিল নির্বাচন করুন' : 'Choose a Segregated Fund'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FUND_OPTIONS.map((fund) => {
            const active = selectedFund === fund.type;
            const fundStat = publicSummaries.find((s) => s.fund_type === fund.type);
            return (
              <button
                key={fund.type}
                type="button"
                onClick={() => setSelectedFund(fund.type)}
                className={`text-left p-5 rounded-xl border transition-colors flex flex-col justify-between gap-4 ${
                  active
                    ? 'bg-[#EEF6F2] border-[#0F5C43] ring-1 ring-[#0F5C43]'
                    : 'bg-white border-[#DCE3DF] hover:border-[#0F5C43]/45'
                }`}
              >
                <div>
                  <p className="text-xs font-medium text-[#0F5C43]">
                    {lang === 'bn' ? fund.ruleBn : fund.ruleEn}
                  </p>
                  <h3 className="mt-1.5 text-base font-bold text-[#111C18]">
                    {lang === 'bn' ? fund.bn : fund.en}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#4B6159] leading-relaxed">
                    {lang === 'bn' ? fund.descBn : fund.descEn}
                  </p>
                </div>
                {fundStat && (
                  <div className="pt-3 border-t border-[#D6E1DC] text-xs text-[#3D524A] tabular-nums">
                    <span className="text-[#5B7068]">
                      {lang === 'bn' ? 'বর্তমান স্থিতি: ' : 'Balance: '}
                    </span>
                    <span className="font-mono font-semibold text-[#111C18]">
                      {formatBdt(fundStat.closing_balance_bdt)}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Pledge Form OR Printable Receipt */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          {receipt ? (
            <div className="print-area print-area-a4 bg-white border border-[#BFD9CC] print:border-[#111C18] print:rounded-none rounded-xl p-6 sm:p-8 space-y-6">
              <div className="no-print print:hidden flex items-start gap-3 p-4 rounded-lg bg-[#EEF6F2] text-[#0F4231]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#0F5C43]" aria-hidden="true" />
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-sm">
                    {lang === 'bn' ? 'জাযাকাল্লাহু খাইরান! আপনার অনুদানের তথ্য গৃহীত হয়েছে।' : 'JazakAllahu Khayran! Your pledge has been recorded.'}
                  </p>
                  <p>
                    {receipt.persistedLive
                      ? lang === 'bn'
                        ? 'হিসাব শাখা থেকে ট্রানজেকশন যাচাইয়ের পর চূড়ান্ত রশিদ কার্যকর হবে।'
                        : 'Accounts will verify the transaction reference ID shortly.'
                      : lang === 'bn'
                        ? 'প্রিভিউ মোডে তথ্যটি স্থানীয়ভাবে প্রদর্শিত হচ্ছে।'
                        : 'Displayed in local preview mode; connects to Firestore once seeded.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#DCE3DF] pb-5">
                <div>
                  <p className="text-xs font-medium text-[#0F5C43]">
                    {lang === 'bn' ? 'অনুদান অঙ্গীকার রশিদ (যাচাই অপেক্ষমাণ)' : 'Donation Pledge Receipt (Pending Verification)'}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[#111C18]">
                    {lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}
                  </h2>
                  <p className="mt-1 text-xs text-[#5B7068] tabular-nums">
                    {hijriLabel} · {gregorianLabel}
                  </p>
                </div>
                <div className="shrink-0 bg-white p-2 border border-[#DCE3DF] rounded-lg self-start">
                  <QRCodeSVG
                    value={`DARUL-ULUM-PLEDGE:${receipt.pledge.receipt_number}:${receipt.pledge.amount_bdt}:${receipt.pledge.fund_type}`}
                    size={76}
                    level="M"
                  />
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'রশিদ নম্বর' : 'Receipt ID'}</dt>
                  <dd className="font-mono font-semibold text-[#111C18] mt-0.5 tabular-nums">
                    {receipt.pledge.receipt_number}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'তহবিল' : 'Fund'}</dt>
                  <dd className="font-semibold text-[#0F5C43] mt-0.5">
                    {(() => {
                      const f = FUND_OPTIONS.find((x) => x.type === receipt.pledge.fund_type);
                      return f ? (lang === 'bn' ? f.bn : f.en) : receipt.pledge.fund_type;
                    })()}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'দাতার নাম' : 'Donor Name'}</dt>
                  <dd className="font-medium text-[#111C18] mt-0.5">{receipt.pledge.donor_name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'অনুদানের পরিমাণ' : 'Amount (BDT)'}</dt>
                  <dd className="font-mono font-bold text-lg text-[#111C18] mt-0.5 tabular-nums">
                    {formatBdt(receipt.pledge.amount_bdt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'মাধ্যম' : 'Payment Channel'}</dt>
                  <dd className="font-medium text-[#111C18] uppercase mt-0.5">{receipt.pledge.method}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ট্রানজেকশন / রেফারেন্স আইডি' : 'TrxID / Reference'}</dt>
                  <dd className="font-mono font-semibold text-[#111C18] mt-0.5 tabular-nums">
                    {receipt.pledge.reference_id}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-[#5B7068] border-t border-[#EAEFEA] pt-4 leading-relaxed">
                {lang === 'bn'
                  ? 'বি.দ্র.: এটি একটি অনলাইন অঙ্গীকার রশিদ। হিসাবরক্ষক কর্তৃক ব্যাংক/মোবাইল স্টেটমেন্ট যাচাইয়ের পর মূল তহবিল লেজারে যুক্ত হবে।'
                  : 'Note: This is an online pledge acknowledgement. It is credited to the ledger after accountant verification against bank/MFS statements.'}
              </p>

              <div className="no-print print:hidden space-y-3">
                <SlipActions
                  lang={lang}
                  idValue={receipt.pledge.receipt_number}
                  idLabelBn="রশিদ আইডি"
                  idLabelEn="Receipt ID"
                  shareMessage={
                    lang === 'bn'
                      ? `জামিয়া দারুল উলূম বাংলাদেশ — অনুদান অঙ্গীকার রশিদ\nরশিদ নম্বর: ${receipt.pledge.receipt_number}\nপরিমাণ: ${formatBdt(receipt.pledge.amount_bdt)}\nতহবিল: ${FUND_OPTIONS.find((x) => x.type === receipt.pledge.fund_type)?.bn ?? receipt.pledge.fund_type}\nতারিখ: ${hijriLabel} / ${gregorianLabel}`
                      : `Jamia Darul Ulum Bangladesh — Donation Pledge Receipt\nReceipt ID: ${receipt.pledge.receipt_number}\nAmount: ${formatBdt(receipt.pledge.amount_bdt)}\nFund: ${FUND_OPTIONS.find((x) => x.type === receipt.pledge.fund_type)?.en ?? receipt.pledge.fund_type}\nDate: ${hijriLabel} / ${gregorianLabel}`
                  }
                />
                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setReferenceId('');
                    setPurposeNote('');
                  }}
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-[#0F5C43] bg-white border border-[#0F5C43]/30 hover:bg-[#F2F7F4] rounded-lg transition-colors"
                >
                  {lang === 'bn' ? 'নতুন অনুদান দিন' : 'Make Another Donation'}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="no-print bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#EAEFEA] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[#111C18]">
                    {lang === 'bn' ? `${activeFundMeta.bn} — অনলাইন তথ্য জমা` : `${activeFundMeta.en} — Pledge Form`}
                  </h2>
                  <p className="text-xs text-[#5B7068] mt-0.5">
                    {lang === 'bn'
                      ? 'প্রথমে bKash/Nagad/ব্যাংকে পাঠিয়ে নিচে রেফারেন্স নম্বর দিন।'
                      : 'Send via bKash/Nagad/Bank first, then record your reference ID below.'}
                  </p>
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F2CACA] text-xs text-[#912020]">
                  {formError}
                </div>
              )}

              {/* Quick amounts: ৳500, ৳1,000, ৳5,000, Custom */}
              <div className="space-y-2.5">
                <label htmlFor="donate-amount" className="block text-sm font-medium text-[#2A3F37]">
                  {lang === 'bn' ? 'পরিমাণ (টাকা ৳) *' : 'Amount (BDT ৳) *'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const selected = !customMode && Number(amountInput) === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setCustomMode(false);
                          setAmountInput(String(amt));
                          setFormError(null);
                        }}
                        className={`min-h-[48px] px-3 py-2 text-sm font-semibold font-mono tabular-nums rounded-lg border transition-colors ${
                          selected
                            ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                            : 'bg-[#F8FAF9] text-[#243730] border-[#D5DFDA] hover:border-[#0F5C43]'
                        }`}
                      >
                        ৳{amt.toLocaleString('en-US')}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(true);
                      if (PRESET_AMOUNTS.includes(Number(amountInput) as 500 | 1000 | 5000)) {
                        setAmountInput('');
                      }
                      window.setTimeout(() => amountInputRef.current?.focus(), 0);
                    }}
                    className={`min-h-[48px] px-3 py-2 text-sm font-semibold rounded-lg border transition-colors ${
                      customMode || !PRESET_AMOUNTS.includes(Number(amountInput) as 500 | 1000 | 5000)
                        ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                        : 'bg-[#F8FAF9] text-[#243730] border-[#D5DFDA] hover:border-[#0F5C43]'
                    }`}
                  >
                    {lang === 'bn' ? 'কাস্টম' : 'Custom'}
                  </button>
                </div>
                <input
                  ref={amountInputRef}
                  id="donate-amount"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  value={amountInput}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '').slice(0, 8);
                    setAmountInput(digits);
                    const numericVal = Number(digits);
                    setCustomMode(!PRESET_AMOUNTS.includes(numericVal as 500 | 1000 | 5000));
                    setFormError(null);
                  }}
                  placeholder={lang === 'bn' ? 'যেমন: ২৫০০' : 'e.g. 2500'}
                  className="w-full min-h-[48px] px-3.5 text-base font-mono tabular-nums bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>

              {/* Payment method */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#2A3F37]">
                  {lang === 'bn' ? 'পেমেন্ট মাধ্যম *' : 'Payment Channel *'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(['bkash', 'nagad', 'bank'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setMethod(ch)}
                      className={`min-h-[48px] text-sm font-semibold rounded-lg border uppercase transition-colors ${
                        method === ch
                          ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                          : 'bg-white text-[#2F443C] border-[#CFD9D4] hover:border-[#0F5C43]'
                      }`}
                    >
                      {ch === 'bkash' ? 'bKash' : ch === 'nagad' ? 'Nagad' : lang === 'bn' ? 'ব্যাংক' : 'Bank'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="donate-trx" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                    {lang === 'bn' ? 'TrxID / রেফারেন্স নম্বর *' : 'TrxID / Reference ID *'}
                  </label>
                  <input
                    id="donate-trx"
                    type="text"
                    inputMode={method === 'bkash' || method === 'nagad' ? 'tel' : 'text'}
                    required
                    maxLength={60}
                    value={referenceId}
                    onChange={(e) => setReferenceId(e.target.value)}
                    placeholder={method === 'bank' ? 'TXN-2026-88412' : 'BL9K4P2X1M'}
                    className="w-full min-h-[48px] px-3.5 text-base font-mono tabular-nums bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                  />
                </div>
                <div>
                  <label htmlFor="donate-phone" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                    {lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}
                  </label>
                  <input
                    id="donate-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={20}
                    value={donorPhone}
                    onChange={(e) => setDonorPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="w-full min-h-[48px] px-3.5 text-base font-mono tabular-nums bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="inline-flex items-center gap-3 min-h-[48px] text-sm text-[#2A3F37] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-5 h-5 accent-[#0F5C43] rounded"
                  />
                  {lang === 'bn' ? 'আমার নাম গোপন রাখুন (গোপন দাতা)' : 'Keep my name anonymous'}
                </label>

                {!isAnonymous && (
                  <div>
                    <label htmlFor="donate-name" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                      {lang === 'bn' ? 'দাতার নাম *' : 'Donor Name *'}
                    </label>
                    <input
                      id="donate-name"
                      type="text"
                      required={!isAnonymous}
                      maxLength={100}
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder={lang === 'bn' ? 'পূর্ণ নাম লিখুন' : 'Full name'}
                      className="w-full min-h-[48px] px-3.5 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="donate-note" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'উদ্দেশ্য বা দোয়ার নোট (ঐচ্ছিক)' : 'Purpose / Note (Optional)'}
                </label>
                <input
                  id="donate-note"
                  type="text"
                  maxLength={240}
                  value={purposeNote}
                  onChange={(e) => setPurposeNote(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: মরহুম পিতার মাগফেরাতের জন্য' : 'e.g., Sadaqah for parents'}
                  className="w-full min-h-[48px] px-3.5 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-4 py-3 text-base font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
              >
                {submitting
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Submitting...'
                  : lang === 'bn'
                    ? 'অনুদানের তথ্য জমা দিন ও রশিদ নিন'
                    : 'Submit Pledge & Print Receipt'}
              </button>
            </form>
          )}
        </div>

        {/* Payment Account Details */}
        <aside className="no-print lg:col-span-5 space-y-4">
          <div className="bg-[#10241D] text-[#E3ECE8] rounded-xl p-6 space-y-4">
            <div>
              <p className="text-xs font-medium text-[#D4B47C]">
                {lang === 'bn' ? 'অফিসিয়াল পেমেন্ট হিসাব' : 'Official Payment Accounts'}
              </p>
              <h3 className="mt-1 text-lg font-bold text-white">{activeChannel.label}</h3>
            </div>

            <div className="p-4 rounded-lg bg-white/10 border border-white/10 flex items-center justify-between gap-3">
              <span className="font-mono text-sm sm:text-base font-semibold tabular-nums text-white break-all">
                {activeChannel.number}
              </span>
              <button
                type="button"
                onClick={() => handleCopyNumber(activeChannel.number, method)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-white/15 hover:bg-white/25 text-white shrink-0 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                {copiedChannel === method ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}
              </button>
            </div>

            <p className="text-xs text-[#C4D3CD] leading-relaxed">
              {lang === 'bn' ? activeChannel.noteBn : activeChannel.noteEn}
            </p>

            <div className="pt-4 border-t border-white/10 space-y-2.5 text-xs text-[#C4D3CD]">
              {(['bkash', 'nagad', 'bank'] as const)
                .filter((k) => k !== method)
                .map((key) => {
                  const ch = PUBLIC_PAYMENT_CHANNELS[key];
                  return (
                    <div key={key} className="flex items-center justify-between gap-3">
                      <span>{ch.label}</span>
                      <span className="font-mono tabular-nums text-white">{ch.number}</span>
                    </div>
                  );
                })}
            </div>
          </div>
        </aside>
      </section>

      {/* Public Annual Financial Summary (Read-Only Aggregate Totals) */}
      <section className="no-print space-y-5 pt-6 border-t border-[#DCE3DF]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#0F5C43]">
              {lang === 'bn' ? 'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা প্রতিবেদন' : 'Bangladesh 2026 Financial Transparency Report'}
            </p>
            <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#111C18]">
              {lang === 'bn' ? 'বার্ষিক তহবিলভিত্তিক আয়-ব্যয়ের সারসংক্ষেপ' : 'Public Annual Financial Summary'}
            </h2>
            <p className="mt-1 text-sm text-[#4B6159]">
              {lang === 'bn'
                ? 'দাতাদের আস্থা রক্ষার্থে কেবলমাত্র সামগ্রিক (অ্যাগ্রিগেট) আয়, ব্যয় ও স্থিতি প্রকাশ করা হয়েছে।'
                : 'Read-only aggregate income, expenditure, and closing balances published for donor trust.'}
            </p>
          </div>
          {publicSummaries[0] && (
            <span className="text-xs font-mono tabular-nums text-[#5B7068]">
              {lang === 'bn' ? 'অর্থবছর: ' : 'Fiscal Year: '}
              {publicSummaries[0].fiscal_year}
            </span>
          )}
        </div>

        {isLoading ? (
          <ListSkeleton count={4} />
        ) : (
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F2F6F4] text-xs font-semibold text-[#3B5149] border-b border-[#DCE3DF]">
                <tr>
                  <th className="py-3 px-4">{lang === 'bn' ? 'তহবিলের নাম' : 'Fund Name'}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{lang === 'bn' ? 'মোট আয় (৳)' : 'Total Income (৳)'}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{lang === 'bn' ? 'মোট ব্যয় (৳)' : 'Total Expense (৳)'}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{lang === 'bn' ? 'সমাপনী স্থিতি (৳)' : 'Closing Balance (৳)'}</th>
                  <th className="py-3 px-4 min-w-[160px] hidden md:table-cell">{lang === 'bn' ? 'আয় বনাম ব্যয় অনুপাত' : 'Income vs Expense'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEFEA]">
                {publicSummaries.map((item) => {
                  const incPct = Math.round((item.total_income_bdt / maxBarValue) * 100);
                  const expPct = Math.round((item.total_expense_bdt / maxBarValue) * 100);
                  return (
                    <tr key={item.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#111C18]">
                          {lang === 'bn' ? item.fund_name_bn : item.fund_name_en}
                        </p>
                        {item.beneficiary_count ? (
                          <p className="text-xs text-[#5B7068] tabular-nums">
                            {lang === 'bn'
                              ? `উপকারভোগী: ${item.beneficiary_count} জন`
                              : `Beneficiaries: ${item.beneficiary_count}`}
                          </p>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F5C43] whitespace-nowrap">
                        {formatBdt(item.total_income_bdt)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#7C4418] whitespace-nowrap">
                        {formatBdt(item.total_expense_bdt)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#111C18] whitespace-nowrap">
                        {formatBdt(item.closing_balance_bdt)}
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell">
                        <div className="space-y-1.5">
                          <div className="h-2 bg-[#EEF2F0] rounded-full overflow-hidden">
                            <div className="h-full bg-[#0F5C43] rounded-full" style={{ width: `${incPct}%` }} />
                          </div>
                          <div className="h-2 bg-[#EEF2F0] rounded-full overflow-hidden">
                            <div className="h-full bg-[#B77942] rounded-full" style={{ width: `${expPct}%` }} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#F2F6F4] border-t border-[#DCE3DF] text-sm font-bold">
                <tr>
                  <td className="py-3.5 px-4 text-[#111C18]">
                    {lang === 'bn' ? 'সর্বমোট (সকল তহবিল)' : 'Total (All Segregated Funds)'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#0F5C43] whitespace-nowrap">
                    {formatBdt(totals.income)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#7C4418] whitespace-nowrap">
                    {formatBdt(totals.expense)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#111C18] whitespace-nowrap">
                    {formatBdt(totals.balance)}
                  </td>
                  <td className="py-3.5 px-4 hidden md:table-cell text-xs font-normal text-[#5B7068]">
                    {lang === 'bn' ? 'সবুজ: আয় · তামাটে: ব্যয়' : 'Emerald: Income · Bronze: Expense'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
        )}
      </section>
    </div>
  );
}
