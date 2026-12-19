import { Minus, Plus, Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { HifzLog, HifzStatus, Language, Student } from '../../types/mms.ts';

interface HifzLoggerTabProps {
  lang: Language;
  branchId: string;
  actorId: string;
  students: Student[];
  hifzLogs: HifzLog[];
  onSaveHifzLog: (entry: HifzLog) => Promise<void>;
}

const HIFZ_STATUSES: { id: HifzStatus; bn: string; en: string; activeClass: string }[] = [
  { id: 'mumtaz', bn: 'মুমতাজ (উত্তম)', en: 'Mumtaz', activeClass: 'bg-[#0F5C43] text-white border-[#0F5C43]' },
  { id: 'jayyid_jiddan', bn: 'জায়্যিদ জিদ্দান', en: 'Jayyid Jiddan', activeClass: 'bg-[#1D4E89] text-white border-[#1D4E89]' },
  { id: 'jayyid', bn: 'জায়্যিদ (ভালো)', en: 'Jayyid', activeClass: 'bg-[#9B6A26] text-white border-[#9B6A26]' },
  { id: 'needs_revision', bn: 'পুনরাবৃত্তি প্রয়োজন', en: 'Needs Revision', activeClass: 'bg-[#B42318] text-white border-[#B42318]' },
];

export function HifzLoggerTab({
  lang,
  branchId,
  actorId,
  students,
  hifzLogs,
  onSaveHifzLog,
}: HifzLoggerTabProps) {
  const hifzStudents = useMemo(() => {
    const filtered = students.filter(
      (s) => !s.is_deleted && (branchId === 'all' || s.branch_id === branchId),
    );
    const hifzFirst = filtered.filter((s) => s.department_id === 'dept-hifz');
    return hifzFirst.length > 0 ? hifzFirst : filtered;
  }, [students, branchId]);

  const [studentId, setStudentId] = useState(hifzStudents[0]?.id ?? '');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paraNumber, setParaNumber] = useState(18);
  const [pageNumber, setPageNumber] = useState(350);
  const [sabaq, setSabaq] = useState('');
  const [sabaqPara, setSabaqPara] = useState('');
  const [manzilAmpara, setManzilAmpara] = useState('');
  const [status, setStatus] = useState<HifzStatus>('mumtaz');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const recentLogs = useMemo(() => {
    return hifzLogs
      .filter((log) => !log.is_deleted && (branchId === 'all' || log.branch_id === branchId))
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
      .slice(0, 12);
  }, [hifzLogs, branchId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!studentId) {
      setFeedback({
        kind: 'err',
        text: lang === 'bn' ? 'একজন ছাত্র নির্বাচন করুন।' : 'Please select a student.',
      });
      return;
    }
    if (!sabaq.trim() || !sabaqPara.trim() || !manzilAmpara.trim()) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'bn'
            ? 'সবক, সবক পারা এবং আমপারা/মঞ্জিল পূরণ করা আবশ্যক।'
            : 'Sabaq, Sabaq Para, and Ampara/Manzil are required.',
      });
      return;
    }

    const stu = studentById.get(studentId);
    const entry: HifzLog = {
      id: `hifz-${Date.now()}`,
      branch_id: stu?.branch_id ?? (branchId === 'all' ? 'branch-dhaka-main' : branchId),
      student_id: studentId,
      date,
      para_number: Math.min(30, Math.max(1, paraNumber)),
      page_number: Math.min(604, Math.max(1, pageNumber)),
      sabaq: sabaq.trim().slice(0, 200),
      sabaq_para: sabaqPara.trim().slice(0, 200),
      manzil_ampara: manzilAmpara.trim().slice(0, 200),
      status,
      ustaz_remarks: remarks.trim().slice(0, 400) || undefined,
      ustaz_id: actorId,
      is_deleted: false,
      created_at: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onSaveHifzLog(entry);
      setSabaq('');
      setSabaqPara('');
      setManzilAmpara('');
      setRemarks('');
      setFeedback({
        kind: 'ok',
        text: lang === 'bn' ? 'হিফজ ও সবক লগ সফলভাবে সংরক্ষিত হয়েছে।' : 'Hifz & Sabaq log saved successfully.',
      });
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Failed to save Hifz log.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-[#DCE3DF] rounded-2xl p-4 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#111C18]">
            {lang === 'bn' ? 'দৈনিক হিফজ ও সবক এন্ট্রি' : 'Daily Hifz & Sabaq Entry'}
          </h2>
          <p className="mt-0.5 text-xs text-[#4B6159]">
            {lang === 'bn'
              ? 'পারা, পৃষ্ঠা, সবক, সবক পারা এবং আমপারা/মঞ্জিল দ্রুত নথিভুক্ত করুন।'
              : 'Record daily para, page, sabaq, sabaq para, and manzil/ampara.'}
          </p>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="hifz-student" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'ছাত্র' : 'Student'}
            </label>
            <select
              id="hifz-student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            >
              {hifzStudents.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {lang === 'bn' ? stu.name_bn : stu.name_en} ({stu.student_code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hifz-date" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'তারিখ' : 'Date'}
            </label>
            <input
              id="hifz-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm font-mono tabular-nums bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            />
          </div>
        </div>

        {/* Large Numeric Steppers for Para (1-30) and Page (1-604) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <span className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'পারা নম্বর (১–৩০)' : 'Para Number (1–30)'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease para"
                onClick={() => setParaNumber((p) => Math.max(1, p - 1))}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-[#EDF1EF] hover:bg-[#DFE6E3] rounded-xl text-[#111C18]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min={1}
                max={30}
                value={paraNumber}
                onChange={(e) => setParaNumber(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
                className="flex-1 min-h-[48px] text-center text-base font-semibold font-mono tabular-nums bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
              />
              <button
                type="button"
                aria-label="Increase para"
                onClick={() => setParaNumber((p) => Math.min(30, p + 1))}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-[#EDF1EF] hover:bg-[#DFE6E3] rounded-xl text-[#111C18]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'পৃষ্ঠা নম্বর (১–৬০৪)' : 'Page Number (1–604)'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease page"
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-[#EDF1EF] hover:bg-[#DFE6E3] rounded-xl text-[#111C18]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="number"
                min={1}
                max={604}
                value={pageNumber}
                onChange={(e) => setPageNumber(Math.min(604, Math.max(1, Number(e.target.value) || 1)))}
                className="flex-1 min-h-[48px] text-center text-base font-semibold font-mono tabular-nums bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
              />
              <button
                type="button"
                aria-label="Increase page"
                onClick={() => setPageNumber((p) => Math.min(604, p + 1))}
                className="min-h-[48px] min-w-[48px] flex items-center justify-center bg-[#EDF1EF] hover:bg-[#DFE6E3] rounded-xl text-[#111C18]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="hifz-sabaq" className="block text-xs font-medium text-[#4B6159] mb-1.5">
            {lang === 'bn' ? 'সবক (Sabaq)' : 'Sabaq (New Lesson)'}
          </label>
          <input
            id="hifz-sabaq"
            type="text"
            value={sabaq}
            onChange={(e) => setSabaq(e.target.value)}
            placeholder={lang === 'bn' ? 'যেমন: সূরা আল-মুমিনূন, পৃষ্ঠা ৩৫০ (২ পৃষ্ঠা)' : 'e.g. Surah Al-Muminun, page 350'}
            className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="hifz-sabaq-para" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'সবক পারা (Sabaq Para)' : 'Sabaq Para'}
            </label>
            <input
              id="hifz-sabaq-para"
              type="text"
              value={sabaqPara}
              onChange={(e) => setSabaqPara(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: পারা ১৮, প্রথম ৫ পৃষ্ঠা' : 'e.g. Para 18, first 5 pages'}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            />
          </div>
          <div>
            <label htmlFor="hifz-manzil" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'আমপারা / মঞ্জিল (Manzil)' : 'Ampara / Manzil'}
            </label>
            <input
              id="hifz-manzil"
              type="text"
              value={manzilAmpara}
              onChange={(e) => setManzilAmpara(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: পারা ১৬–১৭ ও আমপারা' : 'e.g. Para 16–17 & Ampara'}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-[#4B6159] mb-2">
            {lang === 'bn' ? 'পড়ার মান / অবস্থা' : 'Recitation Status'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {HIFZ_STATUSES.map((st) => {
              const active = status === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatus(st.id)}
                  aria-pressed={active}
                  className={`min-h-[48px] px-3 text-sm font-semibold rounded-xl border transition-colors ${
                    active
                      ? st.activeClass
                      : 'bg-[#F8FAF9] text-[#283B34] border-[#DCE3DF] hover:bg-[#EDF2EF]'
                  }`}
                >
                  {lang === 'bn' ? st.bn : st.en}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="hifz-remarks" className="block text-xs font-medium text-[#4B6159] mb-1.5">
            {lang === 'bn' ? 'উস্তাযের মন্তব্য (ঐচ্ছিক)' : 'Ustaz Remarks (Optional)'}
          </label>
          <textarea
            id="hifz-remarks"
            rows={2}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={lang === 'bn' ? 'তাজবীদ, মাখরাজ বা পরবর্তী দিনের নির্দেশনা...' : 'Tajweed notes or next lesson instruction...'}
            className="w-full px-3.5 py-3 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-xl transition-colors"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>
            {saving
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : lang === 'bn'
                ? 'হিফজ লগ সংরক্ষণ করুন'
                : 'Save Hifz Log'}
          </span>
        </button>
      </form>

      {/* Recent History */}
      <section className="lg:col-span-5 bg-white border border-[#DCE3DF] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#111C18]">
            {lang === 'bn' ? 'সাম্প্রতিক হিফজ ইতিহাস' : 'Recent Hifz History'}
          </h3>
          <span className="text-xs font-mono tabular-nums text-[#5B7068]">
            {recentLogs.length}
          </span>
        </div>

        {recentLogs.length === 0 ? (
          <p className="text-xs text-[#647B72]">
            {lang === 'bn' ? 'এখনো কোনো হিফজ রেকর্ড নেই।' : 'No Hifz entries recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {recentLogs.map((log) => {
              const stu = studentById.get(log.student_id);
              const statusMeta = HIFZ_STATUSES.find((s) => s.id === log.status);
              return (
                <article key={log.id} className="py-3 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#111C18]">
                      {stu ? (lang === 'bn' ? stu.name_bn : stu.name_en) : log.student_id}
                    </p>
                    <span className="text-xs font-mono tabular-nums text-[#5B7068] shrink-0">
                      {log.date}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B6159]">
                    {lang === 'bn'
                      ? `পারা ${log.para_number} · পৃষ্ঠা ${log.page_number} · ${statusMeta?.bn ?? log.status}`
                      : `Para ${log.para_number} · Page ${log.page_number} · ${statusMeta?.en ?? log.status}`}
                  </p>
                  <p className="text-xs text-[#283B34]">{log.sabaq}</p>
                  <p className="text-[11px] text-[#5B7068]">
                    {lang === 'bn' ? 'মঞ্জিল: ' : 'Manzil: '}
                    {log.manzil_ampara}
                  </p>
                  {log.ustaz_remarks && (
                    <p className="text-[11px] text-[#647B72] italic">{log.ustaz_remarks}</p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
