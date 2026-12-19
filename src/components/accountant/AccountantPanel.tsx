import { BookOpenCheck, FileSpreadsheet, HandCoins, Landmark } from 'lucide-react';
import { useState } from 'react';
import type { CsvImportRow } from '../../lib/csvHelper.ts';
import type { ReceiptDocument } from '../../lib/receiptBuilder.ts';
import type {
  Donation,
  Donor,
  ExpenseCategory,
  ExpenseVoucher,
  FundAccount,
  Language,
  MmsDataset,
  Payment,
  PaymentMethod,
  Setting,
  StudentInvoice,
} from '../../types/mms.ts';
import { CsvImportTab } from './CsvImportTab.tsx';
import { ExpensesAndCashbookTab } from './ExpensesAndCashbookTab.tsx';
import { FeeCollectionTab } from './FeeCollectionTab.tsx';
import { FundsAndDonationsTab } from './FundsAndDonationsTab.tsx';
import { ReceiptPreviewModal } from './ReceiptPreviewModal.tsx';

type AccountantSubTab = 'fees' | 'funds' | 'cashbook' | 'import';

interface AccountantPanelProps {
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
  onBulkImport: (validRows: CsvImportRow[]) => Promise<number>;
}

export function AccountantPanel({
  lang,
  branchId,
  actorId,
  dataset,
  setting,
  onRecordPayment,
  onAdjustInvoice,
  onVoidPayment,
  onEditPayment,
  onRecordDonation,
  onRecordExpenseVoucher,
  onBulkImport,
}: AccountantPanelProps) {
  const [subTab, setSubTab] = useState<AccountantSubTab>('fees');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptDocument | null>(null);

  const tabs: { id: AccountantSubTab; bn: string; en: string; icon: typeof HandCoins }[] = [
    { id: 'fees', bn: 'ফি আদায় ও রশিদ', en: 'Fee Collection', icon: HandCoins },
    { id: 'funds', bn: 'তহবিল ও দাতা রশিদ', en: 'Funds & Donations', icon: Landmark },
    { id: 'cashbook', bn: 'ক্যাশবুক ও ভাউচার', en: 'Cashbook & Vouchers', icon: BookOpenCheck },
    { id: 'import', bn: 'CSV বাল্ক ইমপোর্ট', en: 'CSV Bulk Import', icon: FileSpreadsheet },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-[#111C18]">
            {lang === 'bn'
              ? 'নাজিম ও হিসাবরক্ষক প্যানেল (বাংলাদেশ ২০২৬ স্বচ্ছতা)'
              : 'Accountant / Nazim Panel (BD 2026 Transparency)'}
          </h2>
          <p className="text-xs text-[#4B6159] mt-0.5">
            {lang === 'bn'
              ? 'সকল রশিদ, ছাড়, বাতিল, অনুদান ও ব্যয় ভাউচার অপরিবর্তনীয় অডিট লগ এবং হিজরি+খ্রিস্টাব্দ তারিখসহ সংরক্ষিত।'
              : 'All receipts, waivers, voids, donations, and vouchers are audit-logged with dual Hijri + Gregorian dates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E7ECEA] rounded-lg" role="tablist" aria-label="Accountant sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#111C18] shadow-xs'
                    : 'text-[#4B6159] hover:text-[#111C18]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{lang === 'bn' ? tab.bn : tab.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'fees' && (
        <FeeCollectionTab
          lang={lang}
          branchId={branchId}
          actorId={actorId}
          dataset={dataset}
          setting={setting}
          onRecordPayment={onRecordPayment}
          onAdjustInvoice={onAdjustInvoice}
          onVoidPayment={onVoidPayment}
          onEditPayment={onEditPayment}
          onOpenReceipt={setActiveReceipt}
        />
      )}

      {subTab === 'funds' && (
        <FundsAndDonationsTab
          lang={lang}
          branchId={branchId}
          dataset={dataset}
          setting={setting}
          onRecordDonation={onRecordDonation}
          onOpenReceipt={setActiveReceipt}
        />
      )}

      {subTab === 'cashbook' && (
        <ExpensesAndCashbookTab
          lang={lang}
          branchId={branchId}
          dataset={dataset}
          setting={setting}
          onRecordExpenseVoucher={onRecordExpenseVoucher}
          onOpenReceipt={setActiveReceipt}
        />
      )}

      {subTab === 'import' && (
        <CsvImportTab lang={lang} dataset={dataset} onBulkImport={onBulkImport} />
      )}

      {activeReceipt && (
        <ReceiptPreviewModal
          receipt={activeReceipt}
          lang={lang}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
