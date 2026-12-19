import { CheckCheck, CloudUpload, MessageSquare, Save, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  clearAttendanceDraft,
  loadAttendanceDraft,
  loadOfflineAttendanceQueue,
  loadOfflineSmsQueue,
  saveAttendanceDraft,
  saveOfflineAttendanceQueue,
  saveOfflineSmsQueue,
} from '../../lib/offlineQueue.ts';
import type {
  Attendance,
  AttendanceStatus,
  AttendanceType,
  ClassMarhala,
  Guardian,
  Language,
  SmsQueueEntry,
  Student,
} from '../../types/mms.ts';

interface AttendanceTabProps {
  lang: Language;
  branchId: string;
  actorId: string;
  mode: 'live' | 'preview';
  canWriteLive: boolean;
  classes: ClassMarhala[];
  students: Student[];
  guardians: Guardian[];
  existingAttendance: Attendance[];
  existingSmsQueue: SmsQueueEntry[];
  onSyncBatch: (attendanceEntries: Attendance[], smsEntries: SmsQueueEntry[]) => Promise<void>;
}

const STATUS_BUTTONS: {
  id: AttendanceStatus;
  bn: string;
  en: string;
  activeClass: string;
}[] = [
  {
    id: 'present',
    bn: 'উপস্থিত',
    en: 'Present',
    activeClass: 'bg-[#0F5C43] text-white border-[#0F5C43]',
  },
  {
    id: 'absent',
    bn: 'অনুপস্থিত',
    en: 'Absent',
    activeClass: 'bg-[#B42318] text-white border-[#B42318]',
  },
  {
    id: 'leave',
    bn: 'ছুটি',
    en: 'Leave',
    activeClass: 'bg-[#9B6A26] text-white border-[#9B6A26]',
  },
  {
    id: 'late',
    bn: 'দেরি',
    en: 'Late',
    activeClass: 'bg-[#1D4E89] text-white border-[#1D4E89]',
  },
];

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AttendanceTab({
  lang,
  branchId,
  actorId,
  mode,
  canWriteLive,
  classes,
  students,
  guardians,
  existingAttendance,
  existingSmsQueue,
  onSyncBatch,
}: AttendanceTabProps) {
  const activeClasses = useMemo(
    () => classes.filter((c) => !c.is_deleted && (branchId === 'all' || c.branch_id === branchId)),
    [classes, branchId],
  );

  const [date, setDate] = useState(todayIsoDate);
  const [rollCallType, setRollCallType] = useState<AttendanceType>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(
    () => activeClasses.find((c) => c.id === 'cls-hifz-a')?.id ?? activeClasses[0]?.id ?? '',
  );
  const [draftMap, setDraftMap] = useState<Record<string, AttendanceStatus>>({});
  const [offlineQueue, setOfflineQueue] = useState<Attendance[]>(() => loadOfflineAttendanceQueue());
  const [offlineSmsQueue, setOfflineSmsQueue] = useState<SmsQueueEntry[]>(() => loadOfflineSmsQueue());
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!activeClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(activeClasses[0]?.id ?? '');
    }
  }, [activeClasses, selectedClassId]);

  const roster = useMemo(() => {
    return students.filter((s) => {
      if (s.is_deleted) return false;
      if (branchId !== 'all' && s.branch_id !== branchId) return false;
      if (selectedClassId && s.class_marhala_id !== selectedClassId) return false;
      if (rollCallType === 'hostel_boarding' && !s.is_boarding) return false;
      return true;
    });
  }, [students, branchId, selectedClassId, rollCallType]);

  // Hydrate draft from localStorage or existing attendance records
  useEffect(() => {
    if (!selectedClassId) return;
    const savedDraft = loadAttendanceDraft(date, selectedClassId, rollCallType);
    if (Object.keys(savedDraft).length > 0) {
      setDraftMap(savedDraft);
      return;
    }
    const existingMap: Record<string, AttendanceStatus> = {};
    for (const row of existingAttendance) {
      if (
        !row.is_deleted &&
        row.date === date &&
        row.class_marhala_id === selectedClassId &&
        row.type === rollCallType
      ) {
        existingMap[row.student_id] = row.status;
      }
    }
    setDraftMap(existingMap);
  }, [date, selectedClassId, rollCallType, existingAttendance]);

  const guardianById = useMemo(() => {
    const map = new Map<string, Guardian>();
    for (const g of guardians) {
      map.set(g.id, g);
    }
    return map;
  }, [guardians]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    let late = 0;
    for (const stu of roster) {
      const st = draftMap[stu.id];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'leave') leave += 1;
      else if (st === 'late') late += 1;
    }
    return { present, absent, leave, late, marked: present + absent + leave + late };
  }, [roster, draftMap]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setFeedback(null);
    setDraftMap((prev) => {
      const next = { ...prev, [studentId]: status };
      saveAttendanceDraft(date, selectedClassId, rollCallType, next);
      return next;
    });
  };

  const handleMarkAllPresent = () => {
    if (roster.length === 0) return;
    setFeedback(null);
    const next: Record<string, AttendanceStatus> = {};
    for (const stu of roster) {
      next[stu.id] = 'present';
    }
    setDraftMap(next);
    saveAttendanceDraft(date, selectedClassId, rollCallType, next);
    setFeedback({
      kind: 'ok',
      text:
        lang === 'bn'
          ? `${roster.length} জন ছাত্রকে উপস্থিত চিহ্নিত করে খসড়ায় রাখা হয়েছে।`
          : `Marked all ${roster.length} students Present in offline draft.`,
    });
  };

  const handleQueueOffline = () => {
    setFeedback(null);
    if (!selectedClassId || roster.length === 0) return;

    const nowIso = new Date().toISOString();
    const newAttendance: Attendance[] = [];
    const newSms: SmsQueueEntry[] = [];

    for (const stu of roster) {
      const status = draftMap[stu.id];
      if (!status) continue;
      const attId = `att-${date}-${selectedClassId}-${rollCallType}-${stu.id}`;
      newAttendance.push({
        id: attId,
        branch_id: stu.branch_id,
        student_id: stu.id,
        class_marhala_id: selectedClassId,
        date,
        type: rollCallType,
        status,
        recorded_by: actorId,
        is_deleted: false,
        created_at: nowIso,
      });

      if (status === 'absent') {
        const guardian = guardianById.get(stu.guardian_id);
        const smsId = `sms-${date}-${rollCallType}-${stu.id}`;
        const typeLabelBn = rollCallType === 'hostel_boarding' ? 'হোস্টেল বোর্ডিং রোল কল' : 'শ্রেণি হাজিরা';
        newSms.push({
          id: smsId,
          branch_id: stu.branch_id,
          student_id: stu.id,
          guardian_id: stu.guardian_id,
          guardian_phone: guardian?.phone ?? '+880 1700-000000',
          date,
          attendance_type: rollCallType,
          message_bn: `আসসালামু আলাইকুম। আপনার সন্তান ${stu.name_bn} ${date} তারিখে ${typeLabelBn}-এ অনুপস্থিত ছিল। - দারুল উলূম বিডি`,
          status: 'queued',
          created_by: actorId,
          is_deleted: false,
          created_at: nowIso,
        });
      }
    }

    if (newAttendance.length === 0) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'bn'
            ? 'অনুগ্রহ করে অন্তত একজন ছাত্রের হাজিরা নির্বাচন করুন।'
            : 'Please mark attendance for at least one student first.',
      });
      return;
    }

    // Deduplicate queue by ID
    const mergedAtt = [
      ...offlineQueue.filter((item) => !newAttendance.some((n) => n.id === item.id)),
      ...newAttendance,
    ];
    const mergedSms = [
      ...offlineSmsQueue.filter((item) => !newSms.some((n) => n.id === item.id)),
      ...newSms,
    ];

    setOfflineQueue(mergedAtt);
    setOfflineSmsQueue(mergedSms);
    saveOfflineAttendanceQueue(mergedAtt);
    saveOfflineSmsQueue(mergedSms);
    clearAttendanceDraft(date, selectedClassId, rollCallType);

    setFeedback({
      kind: 'ok',
      text:
        lang === 'bn'
          ? `${newAttendance.length} টি হাজিরা অফলাইন কিউতে এবং ${newSms.length} টি অনুপস্থিতি এসএমএস প্রস্তুত হয়েছে।`
          : `Queued ${newAttendance.length} attendance entries offline and generated ${newSms.length} absentee SMS entries.`,
    });
  };

  const handleSyncNow = async () => {
    setFeedback(null);
    if (offlineQueue.length === 0 && offlineSmsQueue.length === 0) {
      setFeedback({
        kind: 'err',
        text: lang === 'bn' ? 'সিঙ্ক করার মতো কোনো অপেক্ষমাণ তথ্য নেই।' : 'No queued offline entries to sync.',
      });
      return;
    }

    setSyncing(true);
    try {
      await onSyncBatch(offlineQueue, offlineSmsQueue);
      setOfflineQueue([]);
      setOfflineSmsQueue([]);
      saveOfflineAttendanceQueue([]);
      saveOfflineSmsQueue([]);
      setFeedback({
        kind: 'ok',
        text:
          mode === 'live' && canWriteLive
            ? lang === 'bn'
              ? 'অফলাইন হাজিরা ও এসএমএস কিউ সফলভাবে ডেটাবেসে সিঙ্ক হয়েছে।'
              : 'Offline attendance and SMS queue synced to Firestore.'
            : lang === 'bn'
              ? 'প্রিভিউ মোডে সিঙ্ক সম্পন্ন হয়েছে। লাইভ সংরক্ষণের জন্য উস্তায বা সুপার অ্যাডমিন হিসেবে লগইন করুন।'
              : 'Synced in preview workspace. Sign in with Google as staff to persist live to Firestore.',
      });
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Sync failed. Entries remain safe offline.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const combinedSmsEntries = useMemo(() => {
    const map = new Map<string, SmsQueueEntry>();
    for (const s of existingSmsQueue) {
      if (!s.is_deleted) map.set(s.id, s);
    }
    for (const s of offlineSmsQueue) {
      map.set(s.id, s);
    }
    return Array.from(map.values()).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [existingSmsQueue, offlineSmsQueue]);

  return (
    <div className="space-y-5">
      {/* Controls & Roll Call Type */}
      <div className="bg-white border border-[#DCE3DF] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#EDF1EF] rounded-xl" role="group" aria-label="Attendance type">
          <button
            type="button"
            onClick={() => setRollCallType('class')}
            className={`min-h-[48px] px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              rollCallType === 'class'
                ? 'bg-[#0F5C43] text-white shadow-xs'
                : 'text-[#3D524A] hover:text-[#111C18]'
            }`}
          >
            {lang === 'bn' ? 'শ্রেণি হাজিরা' : 'Class Roll Call'}
          </button>
          <button
            type="button"
            onClick={() => setRollCallType('hostel_boarding')}
            className={`min-h-[48px] px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              rollCallType === 'hostel_boarding'
                ? 'bg-[#0F5C43] text-white shadow-xs'
                : 'text-[#3D524A] hover:text-[#111C18]'
            }`}
          >
            {lang === 'bn' ? 'হোস্টেল রোল কল' : 'Hostel Roll Call'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="att-date" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'তারিখ' : 'Date'}
            </label>
            <input
              id="att-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm font-mono tabular-nums bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            />
          </div>
          <div>
            <label htmlFor="att-class" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'শ্রেণি / মারহালা' : 'Class / Marhala'}
            </label>
            <select
              id="att-class"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            >
              {activeClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {lang === 'bn' ? cls.name_bn : cls.name_en}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#EEF2F0] text-center">
          <div>
            <p className="text-lg font-semibold text-[#0F5C43] font-mono tabular-nums">{counts.present}</p>
            <p className="text-[11px] text-[#4B6159]">{lang === 'bn' ? 'উপস্থিত' : 'Present'}</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-[#B42318] font-mono tabular-nums">{counts.absent}</p>
            <p className="text-[11px] text-[#4B6159]">{lang === 'bn' ? 'অনুপস্থিত' : 'Absent'}</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-[#9B6A26] font-mono tabular-nums">{counts.leave}</p>
            <p className="text-[11px] text-[#4B6159]">{lang === 'bn' ? 'ছুটি' : 'Leave'}</p>
          </div>
          <div>
            <p className="text-lg font-semibold text-[#1D4E89] font-mono tabular-nums">{counts.late}</p>
            <p className="text-[11px] text-[#4B6159]">{lang === 'bn' ? 'দেরি' : 'Late'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleMarkAllPresent}
          disabled={roster.length === 0}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-[#0F5C43] bg-[#ECF5F1] hover:bg-[#DDEEE6] border border-[#C2DCD0] disabled:opacity-50 rounded-xl transition-colors"
        >
          <CheckCheck className="w-4 h-4" aria-hidden="true" />
          <span>{lang === 'bn' ? 'সকলকে উপস্থিত করুন' : 'Mark All Present'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 text-sm rounded-xl border ${
            feedback.kind === 'ok'
              ? 'bg-[#ECF5F1] border-[#C2DCD0] text-[#0D4D38]'
              : 'bg-[#FDF2F2] border-[#F5C6C6] text-[#9B1C1C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Main Split: Roster + Offline/SMS Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-3">
          {roster.length === 0 ? (
            <div className="bg-white border border-[#DCE3DF] rounded-2xl p-8 text-center text-sm text-[#4B6159]">
              {rollCallType === 'hostel_boarding'
                ? lang === 'bn'
                  ? 'এই শ্রেণিতে কোনো আবাসিক ছাত্র পাওয়া যায়নি।'
                  : 'No boarding students found in this class.'
                : lang === 'bn'
                  ? 'এই শ্রেণিতে কোনো ছাত্র পাওয়া যায়নি।'
                  : 'No students found in this class.'}
            </div>
          ) : (
            roster.map((student) => {
              const current = draftMap[student.id];
              const guardian = guardianById.get(student.guardian_id);
              return (
                <article
                  key={student.id}
                  className="bg-white border border-[#DCE3DF] rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#111C18]">
                        {lang === 'bn' ? student.name_bn : student.name_en}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5B7068] font-mono tabular-nums">
                        {student.student_code}
                        {student.is_boarding
                          ? lang === 'bn'
                            ? ' · আবাসিক'
                            : ' · Boarding'
                          : lang === 'bn'
                            ? ' · অনাবাসিক'
                            : ' · Day'}
                        {guardian ? ` · ${guardian.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Large Touch-Friendly Status Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STATUS_BUTTONS.map((btn) => {
                      const isActive = current === btn.id;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => setStudentStatus(student.id, btn.id)}
                          aria-pressed={isActive}
                          className={`min-h-[48px] px-2 text-sm font-semibold rounded-xl border transition-colors active:scale-[0.98] ${
                            isActive
                              ? btn.activeClass
                              : 'bg-[#F8FAF9] text-[#283B34] border-[#DCE3DF] hover:bg-[#EDF2EF]'
                          }`}
                        >
                          {lang === 'bn' ? btn.bn : btn.en}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })
          )}

          {/* Save to Offline Queue CTA */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={handleQueueOffline}
              disabled={counts.marked === 0}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-[#111C18] bg-white hover:bg-[#F1F5F3] border border-[#C6D4CE] disabled:opacity-50 rounded-xl transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'bn' ? 'অফলাইন কিউতে সংরক্ষণ করুন' : 'Save to Offline Queue'}</span>
            </button>

            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncing || (offlineQueue.length === 0 && offlineSmsQueue.length === 0)}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-xl transition-colors"
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
              <span>
                {syncing
                  ? lang === 'bn'
                    ? 'সিঙ্ক হচ্ছে...'
                    : 'Syncing...'
                  : lang === 'bn'
                    ? `এখনই সিঙ্ক করুন (${offlineQueue.length})`
                    : `Sync Queue (${offlineQueue.length})`}
              </span>
            </button>
          </div>
        </div>

        {/* Right / Bottom Offline Queue & Absentee SMS Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#DCE3DF] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 text-[#9B6A26]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#111C18]">
                  {lang === 'bn' ? 'অফলাইন খসড়া কিউ' : 'Offline Draft Queue'}
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#4B6159]">
                {offlineQueue.length} {lang === 'bn' ? 'অপেক্ষমাণ' : 'pending'}
              </span>
            </div>
            <p className="text-xs text-[#4B6159] leading-relaxed">
              {lang === 'bn'
                ? 'ইন্টারনেট না থাকলেও হাজিরা localStorage-এ সুরক্ষিত থাকে। নেটওয়ার্ক ফিরলে সিঙ্ক বাটনে চাপুন।'
                : 'Attendance drafts stay safe in localStorage while offline. Tap Sync when ready to upload.'}
            </p>
          </div>

          <div className="bg-white border border-[#DCE3DF] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#0F5C43]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#111C18]">
                  {lang === 'bn' ? 'অনুপস্থিতি এসএমএস কিউ' : 'Absentee SMS Queue'}
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#4B6159]">
                {combinedSmsEntries.length}
              </span>
            </div>

            {combinedSmsEntries.length === 0 ? (
              <p className="text-xs text-[#647B72]">
                {lang === 'bn' ? 'কোনো অনুপস্থিতি এসএমএস অপেক্ষমাণ নেই।' : 'No absentee SMS entries queued.'}
              </p>
            ) : (
              <div className="divide-y divide-[#EEF2F0] max-h-80 overflow-y-auto">
                {combinedSmsEntries.slice(0, 8).map((sms) => (
                  <div key={sms.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#111C18] tabular-nums">{sms.guardian_phone}</span>
                      <span className="text-[#5B7068]">
                        {sms.status === 'queued'
                          ? lang === 'bn'
                            ? 'কিউতে'
                            : 'Queued'
                          : sms.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B6159] leading-relaxed">{sms.message_bn}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
