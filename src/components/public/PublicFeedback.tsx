import { CloudOff, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language } from '../../types/mms.ts';

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return online;
}

interface NetworkStatusBannerProps {
  lang: Language;
  draftNotice?: string | null;
  onClearDraft?: () => void;
}

export function NetworkStatusBanner({
  lang,
  draftNotice,
  onClearDraft,
}: NetworkStatusBannerProps) {
  const isOnline = useOnlineStatus();

  if (isOnline && !draftNotice) return null;

  return (
    <div className="no-print print:hidden space-y-2" aria-live="polite">
      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-[#FDF6E9] border border-[#E7CFA3] text-xs sm:text-sm text-[#6E4511]"
        >
          <CloudOff className="w-4 h-4 shrink-0 mt-0.5 text-[#9A5B13]" aria-hidden="true" />
          <p className="leading-snug">
            {lang === 'bn'
              ? 'আপনি এখন অফলাইনে আছেন। ফরমের তথ্য স্থানীয়ভাবে খসড়া হিসেবে সংরক্ষিত থাকবে এবং সংযোগ ফিরলে জমা দিতে পারবেন।'
              : 'You are currently offline. Form progress stays saved locally until you reconnect.'}
          </p>
        </div>
      )}

      {draftNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-[#EFF6F2] border border-[#C6DFD2] text-xs sm:text-sm text-[#144735]"
        >
          <span className="inline-flex items-center gap-2">
            <Save className="w-4 h-4 shrink-0 text-[#0F5C43]" aria-hidden="true" />
            <span>{draftNotice}</span>
          </span>
          {onClearDraft && (
            <button
              type="button"
              onClick={onClearDraft}
              className="text-xs font-medium text-[#0F5C43] underline underline-offset-2 hover:text-[#0B4734] min-h-[36px] px-1"
            >
              {lang === 'bn' ? 'খসড়া মুছুন' : 'Clear draft'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface ListSkeletonProps {
  count?: number;
}

export function ListSkeleton({ count = 3 }: ListSkeletonProps) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading content"
      className="bg-white border border-[#DCE3DF] rounded-xl divide-y divide-[#E9EFEC]"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="p-5 sm:p-6 space-y-3 animate-pulse">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-16 rounded bg-[#E3EAE6]" />
            <div className="h-3.5 w-28 rounded bg-[#EDF2EF]" />
          </div>
          <div className="h-5 w-3/4 rounded bg-[#DDE5E1]" />
          <div className="h-3.5 w-1/2 rounded bg-[#EDF2EF]" />
        </div>
      ))}
    </div>
  );
}
