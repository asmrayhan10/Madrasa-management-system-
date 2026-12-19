import { BookOpen, ClipboardCheck, GraduationCap } from 'lucide-react';
import { useState } from 'react';
import type {
  Attendance,
  ExamMark,
  HifzLog,
  Language,
  MmsDataset,
  RoleId,
  SmsQueueEntry,
} from '../../types/mms.ts';
import { AttendanceTab } from './AttendanceTab.tsx';
import { ExamMarksTab } from './ExamMarksTab.tsx';
import { HifzLoggerTab } from './HifzLoggerTab.tsx';

type UstazTabId = 'attendance' | 'hifz' | 'marks';

interface UstazPanelProps {
  lang: Language;
  branchId: string;
  actorId: string;
  mode: 'live' | 'preview';
  activeRole: RoleId;
  dataset: MmsDataset;
  onSyncAttendanceAndSms: (att: Attendance[], sms: SmsQueueEntry[]) => Promise<void>;
  onSaveHifzLog: (entry: HifzLog) => Promise<void>;
  onSubmitExamMarks: (marks: ExamMark[], examId: string) => Promise<void>;
}

const TABS: {
  id: UstazTabId;
  bn: string;
  en: string;
  icon: typeof ClipboardCheck;
}[] = [
  { id: 'attendance', bn: 'দৈনিক হাজিরা', en: 'Attendance', icon: ClipboardCheck },
  { id: 'hifz', bn: 'হিফজ ও সবক', en: 'Hifz & Sabaq', icon: BookOpen },
  { id: 'marks', bn: 'নম্বর এন্ট্রি', en: 'Exam Marks', icon: GraduationCap },
];

export function UstazPanel({
  lang,
  branchId,
  actorId,
  mode,
  activeRole,
  dataset,
  onSyncAttendanceAndSms,
  onSaveHifzLog,
  onSubmitExamMarks,
}: UstazPanelProps) {
  const [activeTab, setActiveTab] = useState<UstazTabId>('attendance');

  const canWriteLive =
    activeRole === 'super_admin' ||
    activeRole === 'nazim_accountant' ||
    activeRole === 'ustaz_teacher';

  return (
    <div className="space-y-5 pb-20 lg:pb-4">
      {/* Desktop / Tablet Top Segmented Tabs */}
      <div className="hidden sm:grid grid-cols-3 gap-2 p-1.5 bg-[#E7ECEA] rounded-2xl">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-[#0F5C43] shadow-xs'
                  : 'text-[#4B6159] hover:text-[#111C18]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      {activeTab === 'attendance' && (
        <AttendanceTab
          lang={lang}
          branchId={branchId}
          actorId={actorId}
          mode={mode}
          canWriteLive={canWriteLive}
          classes={dataset.classes_marhalas}
          students={dataset.students}
          guardians={dataset.guardians}
          existingAttendance={dataset.attendance}
          existingSmsQueue={dataset.sms_queue}
          onSyncBatch={onSyncAttendanceAndSms}
        />
      )}

      {activeTab === 'hifz' && (
        <HifzLoggerTab
          lang={lang}
          branchId={branchId}
          actorId={actorId}
          students={dataset.students}
          hifzLogs={dataset.hifz_logs}
          onSaveHifzLog={onSaveHifzLog}
        />
      )}

      {activeTab === 'marks' && (
        <ExamMarksTab
          lang={lang}
          branchId={branchId}
          exams={dataset.exams}
          subjects={dataset.exam_subjects}
          students={dataset.students}
          existingMarks={dataset.exam_marks}
          onSubmitMarks={onSubmitExamMarks}
        />
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar (<= 15% viewport height) */}
      <nav
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DCE3DF] grid grid-cols-3 h-16 px-2"
        aria-label="Ustaz panel navigation"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#0F5C43]' : 'text-[#5B7068]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{lang === 'bn' ? tab.bn : tab.en}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
