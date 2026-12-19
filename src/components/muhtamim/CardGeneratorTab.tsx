import { Printer, User } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useState } from 'react';
import { formatAdjustedHijriDate } from '../../lib/hijri.ts';
import type { HijriOffset, Language, MmsDataset, Setting } from '../../types/mms.ts';

interface CardGeneratorTabProps {
  lang: Language;
  branchId: string;
  hijriOffset: HijriOffset;
  setting?: Setting;
  dataset: MmsDataset;
}

type CardMode = 'id_card' | 'admit_card';

function chunkArray<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

function isSafeLogoUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('/');
}

export function CardGeneratorTab({
  lang,
  branchId,
  hijriOffset,
  setting,
  dataset,
}: CardGeneratorTabProps) {
  const [cardMode, setCardMode] = useState<CardMode>('id_card');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedExamId, setSelectedExamId] = useState<string>(dataset.exams[0]?.id ?? '');
  const [examCenter, setExamCenter] = useState<string>(
    lang === 'bn' ? 'প্রধান ক্যাম্পাস, যাত্রাবাড়ী, ঢাকা' : 'Main Campus, Jatrabari, Dhaka',
  );
  const [examDateRange, setExamDateRange] = useState<string>(
    setting ? `${setting.current_gregorian_year} (${setting.current_hijri_year} AH)` : '2026',
  );

  const classes = useMemo(
    () =>
      dataset.classes_marhalas.filter(
        (c) => !c.is_deleted && (branchId === 'all' || c.branch_id === branchId),
      ),
    [dataset.classes_marhalas, branchId],
  );

  const guardianMap = useMemo(() => {
    const m = new Map<string, { name_bn: string; phone: string }>();
    dataset.guardians.forEach((g) => m.set(g.id, { name_bn: g.name_bn, phone: g.phone }));
    return m;
  }, [dataset.guardians]);

  const classMap = useMemo(() => {
    const m = new Map<string, { bn: string; en: string }>();
    dataset.classes_marhalas.forEach((c) => m.set(c.id, { bn: c.name_bn, en: c.name_en }));
    return m;
  }, [dataset.classes_marhalas]);

  const enrollmentByStudent = useMemo(() => {
    const m = new Map<string, { roll: string; reg: string; gYear: string; hYear: string }>();
    dataset.enrollments
      .filter((e) => !e.is_deleted)
      .forEach((e) => {
        m.set(e.student_id, {
          roll: e.roll_number,
          reg: e.registration_number,
          gYear: e.gregorian_year,
          hYear: e.hijri_year,
        });
      });
    return m;
  }, [dataset.enrollments]);

  const filteredStudents = useMemo(() => {
    return dataset.students.filter((s) => {
      if (s.is_deleted || s.status !== 'active') return false;
      if (branchId !== 'all' && s.branch_id !== branchId) return false;
      if (selectedClassId !== 'all' && s.class_marhala_id !== selectedClassId) return false;
      return true;
    });
  }, [dataset.students, branchId, selectedClassId]);

  const selectedExam = dataset.exams.find((e) => e.id === selectedExamId) ?? dataset.exams[0];
  const institutionName =
    lang === 'bn'
      ? setting?.institution_name_bn ?? 'জামিয়া দারুল উলূম বাংলাদেশ'
      : setting?.institution_name_en ?? 'Jamia Darul Ulum Bangladesh';
  const institutionPhone = setting?.phone ?? '+880 1711-000101';
  const logoUrl = isSafeLogoUrl(setting?.logo_url) ? setting?.logo_url : undefined;
  const issueDateHijri = formatAdjustedHijriDate(hijriOffset, lang);

  // 8 ID Cards per A4 page (2 columns x 4 rows), 4 Admit Cards per A4 page (2 columns x 2 rows)
  const cardsPerPage = cardMode === 'id_card' ? 8 : 4;
  const pages = useMemo(() => chunkArray(filteredStudents, cardsPerPage), [filteredStudents, cardsPerPage]);

  return (
    <div className="space-y-6">
      {/* Controls Bar (hidden on print) */}
      <div className="no-print bg-white border border-[#DCE3DF] rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EAEFEA] pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#111C18]">
              {lang === 'bn'
                ? 'বাল্ক প্রিন্টেবল আইডি কার্ড ও প্রবেশপত্র জেনারেটর'
                : 'Bulk Printable ID Card & Admit Card Generator'}
            </h2>
            <p className="text-xs text-[#5B7068] mt-0.5">
              {cardMode === 'id_card'
                ? lang === 'bn'
                  ? 'A4 পাতায় ৮টি করে আইডি কার্ড (QR কোড, রক্তের গ্রুপ ও অভিভাবকের নম্বরসহ)'
                  : 'A4 print-ready grid: 8 ID cards per page with QR code, blood group, and guardian phone.'
                : lang === 'bn'
                  ? 'A4 পাতায় ৪টি করে পরীক্ষার প্রবেশপত্র (রোল, রেজিস্ট্রেশন ও QR কোডসহ)'
                  : 'A4 print-ready grid: 4 exam admit cards per page with roll, registration, and QR code.'}
            </p>
          </div>

          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            {lang === 'bn'
              ? `A4 শিট প্রিন্ট করুন (${filteredStudents.length})`
              : `Print A4 Sheet (${filteredStudents.length})`}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Mode Toggle */}
          <div>
            <span className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'কার্ডের ধরন' : 'Document Type'}
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#EDF2EF] rounded-lg">
              <button
                type="button"
                onClick={() => setCardMode('id_card')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  cardMode === 'id_card' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'
                }`}
              >
                {lang === 'bn' ? 'আইডি কার্ড' : 'ID Cards'}
              </button>
              <button
                type="button"
                onClick={() => setCardMode('admit_card')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  cardMode === 'admit_card' ? 'bg-white text-[#111C18] shadow-xs' : 'text-[#4B6159]'
                }`}
              >
                {lang === 'bn' ? 'প্রবেশপত্র' : 'Admit Cards'}
              </button>
            </div>
          </div>

          {/* Class / Marhala Filter */}
          <div>
            <label htmlFor="card-class-filter" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'শ্রেণি / মারহালা ফিল্টার' : 'Class / Marhala Filter'}
            </label>
            <select
              id="card-class-filter"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
            >
              <option value="all">
                {lang === 'bn' ? 'সকল সক্রিয় শ্রেণি' : 'All Active Classes'}
              </option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {lang === 'bn' ? cls.name_bn : cls.name_en}
                </option>
              ))}
            </select>
          </div>

          {cardMode === 'admit_card' && (
            <>
              <div>
                <label htmlFor="card-exam-select" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'পরীক্ষা নির্বাচন' : 'Select Exam'}
                </label>
                <select
                  id="card-exam-select"
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg text-[#111C18]"
                >
                  {dataset.exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {lang === 'bn' ? ex.name_bn : ex.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="card-center-input" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'পরীক্ষার কেন্দ্র / সময়সূচি' : 'Center / Schedule Note'}
                </label>
                <input
                  id="card-center-input"
                  type="text"
                  value={examCenter}
                  onChange={(e) => setExamCenter(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg text-[#111C18]"
                />
              </div>
            </>
          )}

          {cardMode === 'id_card' && (
            <div className="sm:col-span-2 flex items-end">
              <p className="text-xs text-[#5B7068] tabular-nums pb-2">
                {lang === 'bn'
                  ? `মোট ${filteredStudents.length} জন ছাত্র · ${pages.length} টি A4 পাতা (প্রতি পাতায় ৮টি)`
                  : `${filteredStudents.length} students · ${pages.length} A4 page(s) (8 cards/page)`}
              </p>
            </div>
          )}
        </div>

        {cardMode === 'admit_card' && (
          <div className="max-w-sm">
            <label htmlFor="card-date-range" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'শিক্ষাবর্ষ / তারিখ' : 'Session / Exam Dates'}
            </label>
            <input
              id="card-date-range"
              type="text"
              value={examDateRange}
              onChange={(e) => setExamDateRange(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CFD9D4] rounded-lg text-[#111C18]"
            />
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-10 text-center text-sm text-[#5B7068]">
          {lang === 'bn'
            ? 'নির্বাচিত শ্রেণিতে কোনো সক্রিয় ছাত্র পাওয়া যায়নি।'
            : 'No active students found for the selected filter.'}
        </div>
      ) : (
        <div className="print-area print-area-a4-cards space-y-6">
          {pages.map((pageStudents, pageIdx) => (
            <div
              key={pageIdx}
              className="print-card-page bg-white border border-[#DCE3DF] rounded-xl p-4 sm:p-6 shadow-xs"
            >
              <div className="no-print mb-3 flex items-center justify-between text-xs text-[#5B7068] tabular-nums">
                <span>
                  {lang === 'bn' ? `A4 পাতা ${pageIdx + 1} / ${pages.length}` : `A4 Page ${pageIdx + 1} of ${pages.length}`}
                </span>
                <span>
                  {cardMode === 'id_card' ? '2 × 4 Grid (8 Cards)' : '2 × 2 Grid (4 Admit Cards)'}
                </span>
              </div>

              {cardMode === 'id_card' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {pageStudents.map((stu) => {
                    const cls = classMap.get(stu.class_marhala_id);
                    const grd = guardianMap.get(stu.guardian_id);
                    const enr = enrollmentByStudent.get(stu.id);
                    const qrValue = `DUB-ID:${stu.student_code}|ROLL:${enr?.roll ?? '00'}|BG:${stu.blood_group ?? 'N/A'}`;
                    return (
                      <article
                        key={stu.id}
                        className="print-card-avoid-break border border-[#10241D]/25 rounded-lg overflow-hidden bg-white flex flex-col justify-between min-h-[245px]"
                      >
                        {/* Emerald Header Band */}
                        <div className="bg-[#0F5C43] text-white px-3.5 py-2.5 flex items-center gap-2.5">
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt=""
                              className="w-7 h-7 rounded bg-white object-contain p-0.5 shrink-0"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded bg-white/15 border border-[#D4B47C]/50 flex items-center justify-center text-[11px] font-bold text-[#D4B47C] shrink-0">
                              DU
                            </div>
                          )}
                          <div className="min-w-0 leading-tight">
                            <p className="text-xs font-bold truncate">{institutionName}</p>
                            <p className="text-[10px] text-[#D7EAE3]">
                              {lang === 'bn' ? 'ছাত্র পরিচয়পত্র' : 'STUDENT IDENTITY CARD'} · {setting?.current_gregorian_year ?? '2026'}
                            </p>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-3 flex gap-3 items-start flex-1">
                          {/* Photo Placeholder */}
                          <div className="w-16 h-20 rounded border border-dashed border-[#9DB3AA] bg-[#F3F7F5] flex flex-col items-center justify-center text-[#5D786E] shrink-0">
                            <User className="w-6 h-6" aria-hidden="true" />
                            <span className="text-[9px] mt-0.5">
                              {lang === 'bn' ? 'ছবি' : 'Photo'}
                            </span>
                          </div>

                          {/* Details */}
                          <div className="min-w-0 flex-1 space-y-1 text-[11px] leading-snug">
                            <p className="text-sm font-bold text-[#111C18] truncate">
                              {lang === 'bn' ? stu.name_bn : stu.name_en}
                            </p>
                            <p className="text-[11px] text-[#0F5C43] font-medium truncate">
                              {cls ? (lang === 'bn' ? cls.bn : cls.en) : stu.class_marhala_id}
                            </p>
                            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 pt-1 text-[10px] text-[#354B43]">
                              <p className="font-mono tabular-nums">
                                <span className="text-[#6B8078]">ID:</span> {stu.student_code}
                              </p>
                              <p className="font-mono tabular-nums">
                                <span className="text-[#6B8078]">{lang === 'bn' ? 'রোল:' : 'Roll:'}</span>{' '}
                                {enr?.roll ?? '—'}
                              </p>
                              <p className="font-mono font-semibold text-[#912020]">
                                <span className="text-[#6B8078] font-normal">{lang === 'bn' ? 'রক্ত:' : 'Blood:'}</span>{' '}
                                {stu.blood_group || 'N/A'}
                              </p>
                              <p>
                                {stu.is_boarding
                                  ? lang === 'bn'
                                    ? 'আবাসিক'
                                    : 'Boarding'
                                  : lang === 'bn'
                                    ? 'অনাবাসিক'
                                    : 'Day'}
                              </p>
                            </div>
                            <p className="text-[10px] font-mono tabular-nums text-[#263B33] pt-0.5 truncate">
                              {lang === 'bn' ? 'অভিভাবক:' : 'Guardian:'} {grd?.phone ?? '—'}
                            </p>
                          </div>

                          {/* QR Code */}
                          <div className="shrink-0 p-1 border border-[#E1E8E4] rounded bg-white">
                            <QRCodeSVG value={qrValue} size={52} level="L" />
                          </div>
                        </div>

                        {/* Card Footer */}
                        <div className="px-3 py-1.5 bg-[#F4F7F5] border-t border-[#E1E8E4] flex items-center justify-between text-[9px] text-[#5B7068]">
                          <span className="tabular-nums">{issueDateHijri}</span>
                          <span className="font-mono tabular-nums">{institutionPhone}</span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {pageStudents.map((stu) => {
                    const cls = classMap.get(stu.class_marhala_id);
                    const grd = guardianMap.get(stu.guardian_id);
                    const enr = enrollmentByStudent.get(stu.id);
                    const qrValue = `DUB-ADMIT:${selectedExam?.id ?? 'EXM'}:${stu.student_code}:${enr?.roll ?? '00'}`;
                    return (
                      <article
                        key={stu.id}
                        className="print-card-avoid-break border-2 border-[#0F5C43]/35 rounded-lg overflow-hidden bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3 border-b border-[#DCE3DF] pb-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {logoUrl ? (
                              <img src={logoUrl} alt="" className="w-8 h-8 object-contain shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded bg-[#0F5C43] text-[#D4B47C] flex items-center justify-center text-xs font-bold shrink-0">
                                DU
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#111C18] truncate">{institutionName}</p>
                              <p className="text-[11px] font-semibold text-[#0F5C43]">
                                {lang === 'bn' ? 'পরীক্ষার প্রবেশপত্র' : 'EXAM ADMIT CARD'}
                              </p>
                            </div>
                          </div>
                          <QRCodeSVG value={qrValue} size={46} level="L" />
                        </div>

                        <div className="text-xs space-y-1.5">
                          <p className="font-semibold text-[#111C18]">
                            {selectedExam ? (lang === 'bn' ? selectedExam.name_bn : selectedExam.name_en) : 'Annual Exam'}
                          </p>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] pt-1">
                            <p>
                              <span className="text-[#5B7068]">{lang === 'bn' ? 'নাম:' : 'Name:'}</span>{' '}
                              <span className="font-semibold text-[#111C18]">{lang === 'bn' ? stu.name_bn : stu.name_en}</span>
                            </p>
                            <p className="font-mono tabular-nums">
                              <span className="text-[#5B7068]">ID:</span> {stu.student_code}
                            </p>
                            <p>
                              <span className="text-[#5B7068]">{lang === 'bn' ? 'শ্রেণি:' : 'Class:'}</span>{' '}
                              {cls ? (lang === 'bn' ? cls.bn : cls.en) : stu.class_marhala_id}
                            </p>
                            <p className="font-mono tabular-nums">
                              <span className="text-[#5B7068]">{lang === 'bn' ? 'রোল:' : 'Roll:'}</span>{' '}
                              {enr?.roll ?? '—'}
                            </p>
                            <p className="font-mono tabular-nums">
                              <span className="text-[#5B7068]">{lang === 'bn' ? 'রেজি:' : 'Reg:'}</span>{' '}
                              {enr?.reg ?? '—'}
                            </p>
                            <p className="font-mono tabular-nums">
                              <span className="text-[#5B7068]">{lang === 'bn' ? 'ফোন:' : 'Phone:'}</span>{' '}
                              {grd?.phone ?? '—'}
                            </p>
                          </div>
                          <p className="text-[10px] text-[#5B7068] pt-1">
                            {lang === 'bn' ? 'কেন্দ্র:' : 'Center:'} {examCenter} · {examDateRange}
                          </p>
                        </div>

                        <div className="pt-5 flex items-center justify-between text-[10px] text-[#4B6159]">
                          <span className="border-t border-[#9DB0A8] pt-1 px-2">
                            {lang === 'bn' ? 'পরীক্ষা নিয়ন্ত্রক' : 'Controller of Exams'}
                          </span>
                          <span className="border-t border-[#9DB0A8] pt-1 px-2">
                            {lang === 'bn' ? 'মুহতামিমের স্বাক্ষর' : 'Muhtamim Signature'}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
