import { formatAdjustedHijriDate, formatGregorianDate } from './hijri.ts';
import { formatBdt } from './i18n.ts';
import type {
  Donation,
  Donor,
  ExpenseVoucher,
  FeeHead,
  FundAccount,
  HijriOffset,
  Language,
  Payment,
  PaymentMethod,
  Setting,
  Student,
  StudentInvoice,
} from '../types/mms.ts';

export type ReceiptKind = 'fee_payment' | 'donation' | 'expense_voucher';

export interface ReceiptLineItem {
  labelBn: string;
  labelEn: string;
  amountBdt: number;
}

export interface ReceiptDocument {
  kind: ReceiptKind;
  receiptId: string;
  titleBn: string;
  titleEn: string;
  institutionNameBn: string;
  institutionNameEn: string;
  addressBn: string;
  addressEn: string;
  phone: string;
  eiinOrBefaq: string;
  hijriDateBn: string;
  hijriDateEn: string;
  gregorianDateBn: string;
  gregorianDateEn: string;
  hijriOffset: HijriOffset;
  partyLabelBn: string;
  partyLabelEn: string;
  partyName: string;
  partyMeta?: string;
  fundNameBn: string;
  fundNameEn: string;
  isRestrictedFund: boolean;
  method: PaymentMethod;
  referenceId?: string;
  amountBdt: number;
  lineItems: ReceiptLineItem[];
  noteBn?: string;
  noteEn?: string;
  isVoided?: boolean;
  voidReason?: string;
  collectedBy: string;
  timestampIso: string;
  qrPayload: string;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, { bn: string; en: string }> = {
  cash: { bn: 'নগদ (Cash)', en: 'Cash' },
  bkash: { bn: 'বিকাশ (bKash)', en: 'bKash' },
  nagad: { bn: 'নগদ অ্যাপ (Nagad)', en: 'Nagad' },
  bank: { bn: 'ব্যাংক (Bank)', en: 'Bank Transfer' },
};

export const EXPENSE_CATEGORY_LABELS = {
  salary: { bn: 'শিক্ষক ও কর্মচারী বেতন', en: 'Staff Salary' },
  food_boarding: { bn: 'বোর্ডিং খাদ্য ও বাজার', en: 'Boarding Meals & Groceries' },
  utilities: { bn: 'বিদ্যুৎ, গ্যাস ও পানি', en: 'Utilities (Power/Gas/Water)' },
  construction: { bn: 'মসজিদ ও ভবন নির্মাণ', en: 'Construction & Infrastructure' },
  zakat_stipend: { bn: 'যাকাত বৃত্তি (তামলীক)', en: 'Zakat Stipend (Tamleek)' },
  maintenance: { bn: 'মেরামত ও রক্ষণাবেক্ষণ', en: 'Maintenance & Repairs' },
  other: { bn: 'অন্যান্য প্রাতিষ্ঠানিক ব্যয়', en: 'Other Expenses' },
} as const;

export function buildFeePaymentReceipt(params: {
  payment: Payment;
  invoice?: StudentInvoice;
  student?: Student;
  feeHead?: FeeHead;
  fund?: FundAccount;
  setting?: Setting;
}): ReceiptDocument {
  const { payment, invoice, student, feeHead, fund, setting } = params;
  const offset: HijriOffset = setting?.hijri_day_offset ?? 0;
  const baseDate = new Date(payment.paid_at || Date.now());
  const validDate = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  const lineItems: ReceiptLineItem[] = [];
  if (invoice) {
    lineItems.push({
      labelBn: `${feeHead?.name_bn ?? 'মাদরাসা ফি'} (${invoice.billing_month})`,
      labelEn: `${feeHead?.name_en ?? 'Madrasa Fee'} (${invoice.billing_month})`,
      amountBdt: invoice.amount_bdt,
    });
    if ((invoice.waiver_bdt ?? 0) > 0) {
      lineItems.push({
        labelBn: 'ছাড় / ওয়েভার',
        labelEn: 'Waiver / Concession',
        amountBdt: -(invoice.waiver_bdt ?? 0),
      });
    }
    if ((invoice.fine_bdt ?? 0) > 0) {
      lineItems.push({
        labelBn: 'বিলম্ব জরিমানা',
        labelEn: 'Late Fine',
        amountBdt: invoice.fine_bdt ?? 0,
      });
    }
  } else {
    lineItems.push({
      labelBn: 'ফি পরিশোধ',
      labelEn: 'Fee Payment',
      amountBdt: payment.amount_bdt,
    });
  }

  return {
    kind: 'fee_payment',
    receiptId: payment.receipt_number,
    titleBn: 'ছাত্র ফি পরিশোধ রশিদ',
    titleEn: 'Student Fee Receipt',
    institutionNameBn: setting?.institution_name_bn ?? 'জামিয়া দারুল উলূম বাংলাদেশ',
    institutionNameEn: setting?.institution_name_en ?? 'Jamia Darul Ulum Bangladesh',
    addressBn: setting?.address_bn ?? 'উত্তর যাত্রাবাড়ী, ঢাকা-১২০৪',
    addressEn: setting?.address_en ?? 'North Jatrabari, Dhaka-1204',
    phone: setting?.phone ?? '+880 1711-000101',
    eiinOrBefaq: setting?.eiin_or_befaq_code ?? 'BFQ-40218 / EIIN-108452',
    hijriDateBn: formatAdjustedHijriDate(offset, 'bn', validDate),
    hijriDateEn: formatAdjustedHijriDate(offset, 'en', validDate),
    gregorianDateBn: formatGregorianDate('bn', validDate),
    gregorianDateEn: formatGregorianDate('en', validDate),
    hijriOffset: offset,
    partyLabelBn: 'ছাত্রের নাম',
    partyLabelEn: 'Student',
    partyName: student ? `${student.name_bn} (${student.name_en})` : payment.student_id,
    partyMeta: student
      ? `${student.student_code}${invoice ? ` · ${invoice.invoice_number}` : ''}`
      : invoice?.invoice_number,
    fundNameBn: fund?.name_bn ?? 'সাধারণ তহবিল',
    fundNameEn: fund?.name_en ?? 'General Fund',
    isRestrictedFund: Boolean(fund?.is_restricted),
    method: payment.method,
    referenceId: payment.reference_id,
    amountBdt: payment.amount_bdt,
    lineItems,
    noteBn: invoice
      ? `বাকি বকেয়া: ${formatBdt(invoice.due_bdt, 'bn')}`
      : undefined,
    noteEn: invoice ? `Remaining Due: ${formatBdt(invoice.due_bdt, 'en')}` : undefined,
    isVoided: Boolean(payment.is_voided),
    voidReason: payment.void_reason,
    collectedBy: payment.collected_by,
    timestampIso: validDate.toISOString(),
    qrPayload: `DUB-MMS|FEE|${payment.receipt_number}|BDT:${payment.amount_bdt}|${payment.method.toUpperCase()}${payment.reference_id ? `|REF:${payment.reference_id}` : ''}|${payment.is_voided ? 'VOID' : 'VALID'}`,
  };
}

export function buildDonationReceipt(params: {
  donation: Donation;
  donor?: Donor;
  fund?: FundAccount;
  setting?: Setting;
}): ReceiptDocument {
  const { donation, donor, fund, setting } = params;
  const offset: HijriOffset = setting?.hijri_day_offset ?? 0;
  const baseDate = new Date(donation.donated_at || Date.now());
  const validDate = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;

  const donorLabel = donation.is_anonymous
    ? 'গোপন দাতা (Anonymous / আল্লাহর সন্তুষ্টির জন্য)'
    : donor
      ? `${donor.name_bn} (${donor.name_en})`
      : donation.donor_id;

  return {
    kind: 'donation',
    receiptId: donation.receipt_number,
    titleBn: 'অনুদান ও যাকাত রশিদ',
    titleEn: 'Donation & Zakat Receipt',
    institutionNameBn: setting?.institution_name_bn ?? 'জামিয়া দারুল উলূম বাংলাদেশ',
    institutionNameEn: setting?.institution_name_en ?? 'Jamia Darul Ulum Bangladesh',
    addressBn: setting?.address_bn ?? 'উত্তর যাত্রাবাড়ী, ঢাকা-১২০৪',
    addressEn: setting?.address_en ?? 'North Jatrabari, Dhaka-1204',
    phone: setting?.phone ?? '+880 1711-000101',
    eiinOrBefaq: setting?.eiin_or_befaq_code ?? 'BFQ-40218 / EIIN-108452',
    hijriDateBn: formatAdjustedHijriDate(offset, 'bn', validDate),
    hijriDateEn: formatAdjustedHijriDate(offset, 'en', validDate),
    gregorianDateBn: formatGregorianDate('bn', validDate),
    gregorianDateEn: formatGregorianDate('en', validDate),
    hijriOffset: offset,
    partyLabelBn: 'সম্মানিত দাতা',
    partyLabelEn: 'Donor',
    partyName: donorLabel,
    partyMeta: donation.is_anonymous ? undefined : donor?.phone,
    fundNameBn: fund?.name_bn ?? 'তহবিল',
    fundNameEn: fund?.name_en ?? 'Fund Account',
    isRestrictedFund: Boolean(fund?.is_restricted),
    method: donation.method,
    referenceId: donation.reference_id,
    amountBdt: donation.amount_bdt,
    lineItems: [
      {
        labelBn: donation.purpose_bn || `${fund?.name_bn ?? 'তহবিল'} অনুদান`,
        labelEn: donation.purpose_en || `${fund?.name_en ?? 'Fund'} Contribution`,
        amountBdt: donation.amount_bdt,
      },
    ],
    noteBn:
      fund?.type === 'zakat'
        ? 'যাকাতের অর্থ পৃথক হিসাবভুক্ত এবং শরঈ তামলীক শর্তে ব্যয় করা হবে।'
        : 'জাযাকাল্লাহু খাইরান — আপনার দান সংরক্ষিত তহবিলে গৃহীত হয়েছে।',
    noteEn:
      fund?.type === 'zakat'
        ? 'Zakat is strictly segregated and disbursed under Shariah Tamleek.'
        : 'JazakAllahu Khayran — recorded in segregated fund ledger.',
    isVoided: donation.is_deleted,
    collectedBy: donation.recorded_by,
    timestampIso: validDate.toISOString(),
    qrPayload: `DUB-MMS|DON|${donation.receipt_number}|FUND:${fund?.type ?? 'general'}|BDT:${donation.amount_bdt}|${donation.method.toUpperCase()}`,
  };
}

export function buildExpenseVoucherReceipt(params: {
  voucher: ExpenseVoucher;
  fund?: FundAccount;
  setting?: Setting;
}): ReceiptDocument {
  const { voucher, fund, setting } = params;
  const offset: HijriOffset = setting?.hijri_day_offset ?? 0;
  const baseDate = new Date(voucher.vouchered_at || Date.now());
  const validDate = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const cat = EXPENSE_CATEGORY_LABELS[voucher.category];

  return {
    kind: 'expense_voucher',
    receiptId: voucher.voucher_number,
    titleBn: 'ব্যয় ভাউচার (Payment Voucher)',
    titleEn: 'Expense Voucher',
    institutionNameBn: setting?.institution_name_bn ?? 'জামিয়া দারুল উলূম বাংলাদেশ',
    institutionNameEn: setting?.institution_name_en ?? 'Jamia Darul Ulum Bangladesh',
    addressBn: setting?.address_bn ?? 'উত্তর যাত্রাবাড়ী, ঢাকা-১২০৪',
    addressEn: setting?.address_en ?? 'North Jatrabari, Dhaka-1204',
    phone: setting?.phone ?? '+880 1711-000101',
    eiinOrBefaq: setting?.eiin_or_befaq_code ?? 'BFQ-40218 / EIIN-108452',
    hijriDateBn: formatAdjustedHijriDate(offset, 'bn', validDate),
    hijriDateEn: formatAdjustedHijriDate(offset, 'en', validDate),
    gregorianDateBn: formatGregorianDate('bn', validDate),
    gregorianDateEn: formatGregorianDate('en', validDate),
    hijriOffset: offset,
    partyLabelBn: 'প্রাপক / প্রতিষ্ঠান',
    partyLabelEn: 'Payee',
    partyName: voucher.payee_name,
    partyMeta: `${cat.bn} · ${voucher.status.toUpperCase()}`,
    fundNameBn: fund?.name_bn ?? 'সাধারণ তহবিল',
    fundNameEn: fund?.name_en ?? 'General Fund',
    isRestrictedFund: Boolean(fund?.is_restricted),
    method: voucher.method,
    referenceId: voucher.reference_id,
    amountBdt: voucher.amount_bdt,
    lineItems: [
      {
        labelBn: voucher.description_bn,
        labelEn: voucher.description_en || voucher.description_bn,
        amountBdt: voucher.amount_bdt,
      },
    ],
    noteBn: 'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা নীতিমালা অনুযায়ী সংরক্ষিত ভাউচার।',
    noteEn: 'Voucher retained per BD 2026 Financial Transparency Policy.',
    isVoided: voucher.status === 'voided',
    voidReason: voucher.void_reason,
    collectedBy: voucher.recorded_by,
    timestampIso: validDate.toISOString(),
    qrPayload: `DUB-MMS|VCH|${voucher.voucher_number}|FUND:${fund?.type ?? 'general'}|BDT:${voucher.amount_bdt}|${voucher.status.toUpperCase()}`,
  };
}

export function formatDualDateLabel(
  isoOrDate: string | Date,
  offset: HijriOffset,
  lang: Language,
): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  return `${formatAdjustedHijriDate(offset, lang, safeDate)} · ${formatGregorianDate(lang, safeDate)}`;
}
