import { Check, Copy, MessageCircle, Printer } from 'lucide-react';
import { useState } from 'react';
import type { Language } from '../../types/mms.ts';

interface SlipActionsProps {
  lang: Language;
  idValue: string;
  idLabelBn?: string;
  idLabelEn?: string;
  shareMessage: string;
  className?: string;
}

export function SlipActions({
  lang,
  idValue,
  idLabelBn = 'আইডি',
  idLabelEn = 'ID',
  shareMessage,
  className = '',
}: SlipActionsProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(idValue);
      } else {
        const helper = document.createElement('textarea');
        helper.value = idValue;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.left = '-9999px';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;

  return (
    <div
      className={`no-print print:hidden grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${className}`}
      aria-live="polite"
    >
      <button
        type="button"
        onClick={() => window.print()}
        className="min-h-[48px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
      >
        <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{lang === 'bn' ? 'প্রিন্ট / PDF সংরক্ষণ' : 'Print / Save PDF'}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        className="min-h-[48px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-medium text-[#111C18] bg-white border border-[#CBD5D0] hover:bg-[#F3F6F4] rounded-lg transition-colors"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 shrink-0 text-[#0F5C43]" aria-hidden="true" />
            <span className="text-[#0F5C43] font-semibold">
              {lang === 'bn' ? 'কপি হয়েছে' : 'Copied'}
            </span>
          </>
        ) : (
          <>
            <Copy className="w-4 h-4 shrink-0 text-[#4B6159]" aria-hidden="true" />
            <span>
              {lang === 'bn' ? `${idLabelBn} কপি করুন` : `Copy ${idLabelEn}`}
            </span>
          </>
        )}
      </button>

      <a
        href={whatsappShareUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="min-h-[48px] px-4 py-2.5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-[#0F5C43] bg-[#EFF6F2] border border-[#BFD9CC] hover:bg-[#E2EFE8] rounded-lg transition-colors"
      >
        <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপে শেয়ার' : 'Share via WhatsApp'}</span>
      </a>
    </div>
  );
}
