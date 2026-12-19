import { ArrowUpRight, IdCard, LayoutDashboard, Settings2 } from 'lucide-react';
import { useState } from 'react';
import type {
  AdmissionApplication,
  HijriOffset,
  Language,
  MmsDataset,
  Setting,
} from '../../types/mms.ts';
import { CardGeneratorTab } from './CardGeneratorTab.tsx';
import { MuhtamimDashboardTab } from './MuhtamimDashboardTab.tsx';
import { PromotionWizardTab, type PromotionExecutionPayload } from './PromotionWizardTab.tsx';
import { SettingsTab } from './SettingsTab.tsx';

export type MuhtamimTabId = 'overview' | 'cards' | 'promotion' | 'settings';

interface MuhtamimPanelProps {
  lang: Language;
  branchId: string;
  hijriOffset: HijriOffset;
  setting?: Setting;
  dataset: MmsDataset;
  onUpdateHijriOffset: (offset: HijriOffset) => Promise<void>;
  onSaveSettings: (
    settingId: string,
    updates: Partial<
      Pick<
        Setting,
        | 'institution_name_bn'
        | 'institution_name_en'
        | 'eiin_or_befaq_code'
        | 'address_bn'
        | 'address_en'
        | 'phone'
        | 'email'
        | 'logo_url'
        | 'affiliation_type'
        | 'hijri_day_offset'
        | 'current_gregorian_year'
        | 'current_hijri_year'
      >
    >,
  ) => Promise<void>;
  onUpdateAdmissionStatus: (
    app: AdmissionApplication,
    status: AdmissionApplication['status'],
    reviewerNote: string,
  ) => Promise<void>;
  onExecutePromotion: (payload: PromotionExecutionPayload) => Promise<{
    promoted: number;
    graduated: number;
    dropped: number;
    held: number;
    carryForwardInvoices: number;
    carryForwardTotalBdt: number;
  }>;
}

const TABS: Array<{ id: MuhtamimTabId; bn: string; en: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', bn: 'ড্যাশবোর্ড', en: 'Dashboard', icon: LayoutDashboard },
  { id: 'cards', bn: 'আইডি ও প্রবেশপত্র', en: 'ID & Admit Cards', icon: IdCard },
  { id: 'promotion', bn: 'প্রমোশন উইজার্ড', en: 'Promotion Wizard', icon: ArrowUpRight },
  { id: 'settings', bn: 'সেটিংস ও হিজরি', en: 'Settings & Hijri', icon: Settings2 },
];

export function MuhtamimPanel({
  lang,
  branchId,
  hijriOffset,
  setting,
  dataset,
  onUpdateHijriOffset,
  onSaveSettings,
  onUpdateAdmissionStatus,
  onExecutePromotion,
}: MuhtamimPanelProps) {
  const [activeTab, setActiveTab] = useState<MuhtamimTabId>('overview');

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center gap-1.5 p-1 bg-[#EBF0ED] rounded-xl border border-[#DCE3DF] w-fit max-w-full overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#0F5C43] shadow-xs'
                  : 'text-[#445C53] hover:text-[#111C18]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <MuhtamimDashboardTab
          lang={lang}
          branchId={branchId}
          hijriOffset={hijriOffset}
          dataset={dataset}
          onUpdateAdmissionStatus={onUpdateAdmissionStatus}
          onJumpToTab={(tab) => setActiveTab(tab)}
        />
      )}

      {activeTab === 'cards' && (
        <CardGeneratorTab
          lang={lang}
          branchId={branchId}
          hijriOffset={hijriOffset}
          setting={setting}
          dataset={dataset}
        />
      )}

      {activeTab === 'promotion' && (
        <PromotionWizardTab
          lang={lang}
          branchId={branchId}
          dataset={dataset}
          onExecutePromotion={onExecutePromotion}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsTab
          lang={lang}
          setting={setting}
          onUpdateHijriOffset={onUpdateHijriOffset}
          onSaveSettings={onSaveSettings}
        />
      )}
    </div>
  );
}
