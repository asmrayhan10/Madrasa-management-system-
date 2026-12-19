import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { formatBdt } from '../../lib/i18n.ts';
import { PAYMENT_METHOD_LABELS, type ReceiptDocument } from '../../lib/receiptBuilder.ts';
import type { Language } from '../../types/mms.ts';

export type ReceiptLayoutMode = '58mm' | '80mm' | 'a4';

interface ReceiptPreviewModalProps {
  receipt: ReceiptDocument;
  lang: Language;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  receipt,
  lang,
  onClose,
}: ReceiptPreviewModalProps) {
  const [layout, setLayout] = useState<ReceiptLayoutMode>('80mm');

  const isThermal = layout === '58mm' || layout === '80mm';
  const methodLabel = PAYMENT_METHOD_LABELS[receipt.method];
  const widthClass =
    layout === '58mm'
      ? 'w-[240px] p-3 text-[11px] print-area-58mm'
      : layout === '80mm'
        ? 'w-[320px] p-4 text-xs print-area-80mm'
        : 'w-full max-w-[720px] p-8 text-sm print-area-a4';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'রশিদ প্রিভিউ ও প্রিন্ট' : 'Receipt preview and print'}
    >
      <div className="bg-[#F2F5F3] border border-[#DCE3DF] rounded-xl w-full max-w-[820px] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Controls Toolbar (hidden on print) */}
        <div className="no-print px-4 sm:px-6 py-3.5 bg-white border-b border-[#DCE3DF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-sm font-semibold text-[#111C18] whitespace-nowrap truncate">
              {lang === 'bn' ? 'রশিদ প্রিভিউ' : 'Receipt Preview'}
              <span className="ml-2 font-mono text-xs text-[#4B6159]">
                {receipt.receiptId}
              </span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 bg-[#EDF1EF] rounded-lg" role="group" aria-label="Paper size">
              {(['58mm', '80mm', 'a4'] as ReceiptLayoutMode[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setLayout(size)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    layout === size
                      ? 'bg-white text-[#111C18] shadow-xs'
                      : 'text-[#4B6159] hover:text-[#111C18]'
                  }`}
                >
                  {size === '58mm'
                    ? '58mm POS'
                    : size === '80mm'
                      ? '80mm POS'
                      : 'A4 PDF'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="p-2 text-[#4B6159] hover:text-[#111C18] hover:bg-[#EDF1EF] rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet Canvas */}
        <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
          <div
            className={`print-area bg-white border border-[#D4DDD8] text-[#111C18] mx-auto leading-relaxed ${widthClass}`}
          >
            {/* Header */}
            <div className={`text-center ${isThermal ? 'pb-2 border-b border-dashed border-[#8EA099]' : 'pb-5 border-b border-[#111C18]'}`}>
              <p className={`${isThermal ? 'text-xs' : 'text-lg'} font-semibold text-[#111C18]`}>
                {lang === 'bn' ? receipt.institutionNameBn : receipt.institutionNameEn}
              </p>
              <p className="text-[11px] text-[#3E524B]">
                {lang === 'bn' ? receipt.addressBn : receipt.addressEn}
              </p>
              <p className="text-[10px] text-[#4B6159] font-mono tabular-nums mt-0.5">
                {receipt.phone} · {receipt.eiinOrBefaq}
              </p>
              <p className={`${isThermal ? 'mt-2 text-xs' : 'mt-3 text-base'} font-semibold text-[#0F5C43]`}>
                {lang === 'bn' ? receipt.titleBn : receipt.titleEn}
              </p>
              {receipt.isVoided && (
                <p className="mt-1 py-1 text-center font-mono font-bold text-[#9B1C1C] border border-[#9B1C1C]">
                  {lang === 'bn' ? 'বাতিলকৃত রশিদ (VOID)' : 'VOIDED RECEIPT'}
                </p>
              )}
            </div>

            {/* Dual Dates & Meta */}
            <div className={`${isThermal ? 'py-2 space-y-1 border-b border-dashed border-[#8EA099]' : 'py-4 grid grid-cols-2 gap-3 border-b border-[#DCE3DF]'}`}>
              <div>
                <p className="text-[#4B6159] text-[10px]">
                  {lang === 'bn' ? 'রশিদ / ভাউচার নং' : 'Receipt / Voucher ID'}
                </p>
                <p className="font-mono font-semibold tabular-nums text-[#111C18]">
                  {receipt.receiptId}
                </p>
              </div>
              <div className={isThermal ? '' : 'text-right'}>
                <p className="text-[#4B6159] text-[10px]">
                  {lang === 'bn'
                    ? `হিজরি ও খ্রিস্টাব্দ তারিখ (সমন্বয় ${receipt.hijriOffset >= 0 ? `+${receipt.hijriOffset}` : receipt.hijriOffset})`
                    : `Hijri & Gregorian Date (Offset ${receipt.hijriOffset >= 0 ? `+${receipt.hijriOffset}` : receipt.hijriOffset})`}
                </p>
                <p className="font-medium text-[#111C18] tabular-nums">
                  {lang === 'bn' ? receipt.hijriDateBn : receipt.hijriDateEn}
                </p>
                <p className="text-[#4B6159] tabular-nums">
                  {lang === 'bn' ? receipt.gregorianDateBn : receipt.gregorianDateEn}
                </p>
              </div>
            </div>

            {/* Party & Fund Details */}
            <div className={`${isThermal ? 'py-2 space-y-1 border-b border-dashed border-[#8EA099]' : 'py-4 grid grid-cols-2 gap-4 border-b border-[#DCE3DF]'}`}>
              <div>
                <p className="text-[10px] text-[#4B6159]">
                  {lang === 'bn' ? receipt.partyLabelBn : receipt.partyLabelEn}
                </p>
                <p className="font-semibold text-[#111C18]">{receipt.partyName}</p>
                {receipt.partyMeta && (
                  <p className="font-mono text-[10px] text-[#4B6159] tabular-nums">
                    {receipt.partyMeta}
                  </p>
                )}
              </div>
              <div className={isThermal ? '' : 'text-right'}>
                <p className="text-[10px] text-[#4B6159]">
                  {lang === 'bn' ? 'তহবিল ও মাধ্যম' : 'Fund & Channel'}
                </p>
                <p className="font-medium text-[#111C18]">
                  {lang === 'bn' ? receipt.fundNameBn : receipt.fundNameEn}
                  {receipt.isRestrictedFund
                    ? lang === 'bn'
                      ? ' · সংরক্ষিত'
                      : ' · Restricted'
                    : ''}
                </p>
                <p className="text-[#3E524B]">
                  {lang === 'bn' ? methodLabel.bn : methodLabel.en}
                  {receipt.referenceId ? ` · Ref: ${receipt.referenceId}` : ''}
                </p>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="py-3">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={isThermal ? 'border-b border-dashed border-[#8EA099]' : 'border-b border-[#DCE3DF]'}>
                    <th className="py-1.5 font-semibold text-[#4B6159]">
                      {lang === 'bn' ? 'বিবরণ' : 'Description'}
                    </th>
                    <th className="py-1.5 font-semibold text-[#4B6159] text-right">
                      {lang === 'bn' ? 'টাকা (৳)' : 'Amount (BDT)'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {receipt.lineItems.map((item, idx) => (
                    <tr key={`${item.labelEn}-${idx}`}>
                      <td className="py-1.5 pr-2 text-[#111C18]">
                        {lang === 'bn' ? item.labelBn : item.labelEn}
                      </td>
                      <td className="py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {item.amountBdt < 0
                          ? `-${formatBdt(Math.abs(item.amountBdt), lang)}`
                          : formatBdt(item.amountBdt, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={`mt-2 pt-2 flex items-center justify-between ${isThermal ? 'border-t border-dashed border-[#111C18]' : 'border-t-2 border-[#111C18]'}`}>
                <span className="font-semibold">
                  {receipt.kind === 'expense_voucher'
                    ? lang === 'bn'
                      ? 'মোট প্রদানকৃত'
                      : 'Total Disbursed'
                    : lang === 'bn'
                      ? 'মোট গৃহীত'
                      : 'Total Received'}
                </span>
                <span className={`${isThermal ? 'text-sm' : 'text-lg'} font-mono font-bold tabular-nums text-[#0F5C43]`}>
                  {formatBdt(receipt.amountBdt, lang)}
                </span>
              </div>

              {(receipt.noteBn || receipt.noteEn) && (
                <p className="mt-2 text-[11px] text-[#3E524B]">
                  {lang === 'bn' ? receipt.noteBn : receipt.noteEn}
                </p>
              )}

              {receipt.isVoided && receipt.voidReason && (
                <p className="mt-2 text-[11px] text-[#9B1C1C]">
                  {lang === 'bn' ? 'বাতিলের কারণ: ' : 'Void Reason: '}
                  {receipt.voidReason}
                </p>
              )}
            </div>

            {/* Footer with QR Code & Signatures */}
            <div className={`pt-3 mt-1 ${isThermal ? 'border-t border-dashed border-[#8EA099] text-center space-y-2' : 'border-t border-[#DCE3DF] flex items-end justify-between gap-6'}`}>
              <div className={isThermal ? 'flex flex-col items-center gap-1' : 'flex items-center gap-3'}>
                <div className="p-1.5 bg-white border border-[#DCE3DF] inline-block">
                  <QRCodeSVG
                    value={receipt.qrPayload}
                    size={isThermal ? 76 : 92}
                    level="M"
                  />
                </div>
                <div className={isThermal ? 'text-center' : 'text-left'}>
                  <p className="font-mono text-[10px] text-[#111C18] tabular-nums">
                    {receipt.receiptId}
                  </p>
                  <p className="text-[10px] text-[#5B7068]">
                    {lang === 'bn'
                      ? 'যাচাইকরণের জন্য QR স্ক্যান করুন'
                      : 'Scan QR to verify receipt'}
                  </p>
                </div>
              </div>

              {!isThermal ? (
                <div className="flex items-end gap-8 text-center">
                  <div className="pt-8 border-t border-[#8EA099] min-w-[140px] text-[11px] text-[#4B6159]">
                    {lang === 'bn' ? 'জমাদানকারী / প্রাপক' : 'Depositor / Payee'}
                  </div>
                  <div className="pt-8 border-t border-[#8EA099] min-w-[140px] text-[11px] text-[#4B6159]">
                    {lang === 'bn' ? 'নাজিম / হিসাবরক্ষক' : 'Nazim / Accountant'}
                  </div>
                </div>
              ) : (
                <div className="pt-1 text-[10px] text-[#5B7068]">
                  <p>
                    {lang === 'bn' ? 'আদায়কারী: ' : 'By: '}
                    {receipt.collectedBy}
                  </p>
                  <p className="mt-1">
                    {lang === 'bn'
                      ? 'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা নীতিমালা'
                      : 'BD 2026 Financial Transparency Policy'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
