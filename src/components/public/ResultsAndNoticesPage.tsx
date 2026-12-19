import { CheckCircle2, ChevronDown, ChevronUp, Download, Search, ShieldAlert } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { downloadNoticeTextFile } from '../../lib/publicContent.ts';
import type {
  Branch,
  ClassMarhala,
  HijriOffset,
  Language,
  Notice,
  PublicResult,
  PublicResultSubject,
} from '../../types/mms.ts';
import { ListSkeleton, NetworkStatusBanner } from './PublicFeedback.tsx';
import { SlipActions } from './SlipActions.tsx';

interface ResultsPageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  branches: Branch[];
  classes: ClassMarhala[];
  publicResults: PublicResult[];
  isLoading?: boolean;
}

function parseSubjects(raw: string): PublicResultSubject[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PublicResultSubject[]) : [];
  } catch {
    return [];
  }
}

export function ResultsPage({
  lang,
  hijriOffset,
  branches,
  classes,
  publicResults,
  isLoading = false,
}: ResultsPageProps) {
  const [tab, setTab] = useState<'results' | 'tc'>('results');
  const [classId, setClassId] = useState('');
  const [roll, setRoll] = useState('');
  const [regOrYear, setRegOrYear] = useState('2026');
  const [matchedResult, setMatchedResult] = useState<PublicResult | null>(null);
  const [searched, setSearched] = useState(false);

  const [tcQuery, setTcQuery] = useState('');
  const [tcMatch, setTcMatch] = useState<PublicResult | null>(null);
  const [tcSearched, setTcSearched] = useState(false);

  const published = publicResults.filter((r) => r.is_published && !r.is_deleted);

  const handleResultSearch = () => {
    setSearched(true);
    const rTrim = roll.trim().toLowerCase();
    const ryTrim = regOrYear.trim().toLowerCase();
    const found = published.find((item) => {
      const classOk = !classId || item.class_marhala_id === classId;
      const rollOk = !rTrim || item.roll_number.toLowerCase() === rTrim || item.roll_number.replace(/^0+/, '') === rTrim.replace(/^0+/, '');
      const ryOk =
        !ryTrim ||
        item.registration_number.toLowerCase().includes(ryTrim) ||
        item.gregorian_year.toLowerCase() === ryTrim ||
        item.hijri_year.toLowerCase() === ryTrim;
      return classOk && rollOk && ryOk;
    });
    setMatchedResult(found ?? null);
  };

  const handleTcSearch = () => {
    setTcSearched(true);
    const q = tcQuery.trim().toLowerCase();
    if (!q) {
      setTcMatch(null);
      return;
    }
    const found = published.find(
      (item) =>
        (item.tc_number && item.tc_number.toLowerCase() === q) ||
        item.registration_number.toLowerCase() === q,
    );
    setTcMatch(found ?? null);
  };

  const mainBranch = branches[0];
  const hijriToday = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianToday = formatGregorianDate(lang);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="no-print mb-8">
        <p className="text-xs font-medium text-[#0F5C43]">
          {lang === 'bn' ? 'পরীক্ষা ও সনদ যাচাই' : 'Examination & Verification'}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-[#111C18]">
          {lang === 'bn' ? 'ফলাফল অনুসন্ধান ও টিসি যাচাই' : 'Exam Results & TC Verification'}
        </h1>
      </div>

      {/* Offline Banner */}
      <div className="mb-6">
        <NetworkStatusBanner lang={lang} />
      </div>

      {/* Interactive Tab Switcher */}
      <div className="no-print grid grid-cols-1 sm:inline-flex items-center gap-1 p-1 bg-[#E7EDEA] rounded-lg mb-6 w-full sm:w-auto" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'results'}
          onClick={() => setTab('results')}
          className={`min-h-[48px] px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'results' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#4B6159] hover:text-[#111C18]'
          }`}
        >
          {lang === 'bn' ? 'পরীক্ষার ফলাফল ও মার্কশিট' : 'Results & Marksheet'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tc'}
          onClick={() => setTab('tc')}
          className={`min-h-[48px] px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'tc' ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#4B6159] hover:text-[#111C18]'
          }`}
        >
          {lang === 'bn' ? 'টিসি (Transfer Certificate) যাচাই' : 'Verify Transfer Certificate (TC)'}
        </button>
      </div>

      {isLoading ? (
        <ListSkeleton count={3} />
      ) : tab === 'results' ? (
        <div className="space-y-6">
          {/* Search Form */}
          <div className="no-print bg-white border border-[#DCE3DF] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="res-class">
                  {lang === 'bn' ? 'শ্রেণি / মারহালা' : 'Class / Marhala'}
                </label>
                <select
                  id="res-class"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-base bg-white border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                >
                  <option value="">{lang === 'bn' ? 'সকল শ্রেণি' : 'All classes'}</option>
                  {classes.filter((c) => !c.is_deleted).map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.name_bn : c.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="res-roll">
                  {lang === 'bn' ? 'রোল নম্বর' : 'Roll Number'}
                </label>
                <input
                  id="res-roll"
                  type="text"
                  inputMode="numeric"
                  value={roll}
                  onChange={(e) => setRoll(e.target.value)}
                  placeholder="12 / 01 / 04"
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-base font-mono tabular-nums border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="res-reg">
                  {lang === 'bn' ? 'রেজি. নং বা শিক্ষাবর্ষ' : 'Reg. No or Year'}
                </label>
                <input
                  id="res-reg"
                  type="text"
                  inputMode="numeric"
                  value={regOrYear}
                  onChange={(e) => setRegOrYear(e.target.value)}
                  placeholder="2026 / BMEB-2026-44112"
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-base font-mono tabular-nums border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={handleResultSearch}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'bn' ? 'ফলাফল খুঁজুন' : 'Search Result'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B7068]">
              <span>{lang === 'bn' ? 'নমুনা অনুসন্ধান:' : 'Try sample:'}</span>
              {published.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setClassId(sample.class_marhala_id);
                    setRoll(sample.roll_number);
                    setRegOrYear(sample.registration_number);
                    setMatchedResult(sample);
                    setSearched(true);
                  }}
                  className="font-mono text-[#0F5C43] hover:underline"
                >
                  Roll {sample.roll_number} ({sample.registration_number})
                </button>
              ))}
            </div>
          </div>

          {searched && !matchedResult && (
            <div className="bg-white border border-[#DCE3DF] rounded-xl p-8 text-center text-sm text-[#4B6159]">
              {lang === 'bn'
                ? 'এই রোল ও রেজিস্ট্রেশন নম্বরে কোনো প্রকাশিত ফলাফল পাওয়া যায়নি।'
                : 'No published result matched that Roll and Registration/Year combination.'}
            </div>
          )}

          {matchedResult && (
            <div className="space-y-4">
              <SlipActions
                lang={lang}
                idValue={matchedResult.registration_number}
                idLabelBn="রেজি. নম্বর"
                idLabelEn="Reg. ID"
                shareMessage={
                  lang === 'bn'
                    ? `জামিয়া দারুল উলূম বাংলাদেশ — পরীক্ষার ফলাফল\nপরীক্ষা: ${matchedResult.exam_name_bn}\nছাত্র: ${matchedResult.student_name_bn}\nরোল / রেজি.: ${matchedResult.roll_number} / ${matchedResult.registration_number}\nফলাফল: ${matchedResult.gpa_or_division}\nতারিখ: ${hijriToday} / ${gregorianToday}`
                    : `Jamia Darul Ulum Bangladesh — Exam Result\nExam: ${matchedResult.exam_name_en}\nStudent: ${matchedResult.student_name_en}\nRoll / Reg.: ${matchedResult.roll_number} / ${matchedResult.registration_number}\nResult: ${matchedResult.gpa_or_division}\nDate: ${hijriToday} / ${gregorianToday}`
                }
              />

              <article className="print-area print-area-a4 bg-white border border-[#DCE3DF] print:border-[#111C18] print:rounded-none rounded-xl p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#DCE3DF]">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F5C43]">
                      {lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}
                    </h2>
                    <p className="text-xs text-[#4B6159]">
                      {lang === 'bn' ? mainBranch?.address_bn : mainBranch?.address_en} · BEFAQ-40218 / EIIN-108452
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#111C18]">
                      {lang === 'bn' ? matchedResult.exam_name_bn : matchedResult.exam_name_en}
                    </p>
                  </div>
                  <div className="text-xs text-[#5B7068] sm:text-right tabular-nums">
                    <p>{hijriToday}</p>
                    <p>{gregorianToday}</p>
                    <p className="mt-1 font-mono text-[#111C18]">
                      {matchedResult.gregorian_year} CE / {matchedResult.hijri_year} AH
                    </p>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাত্রের নাম' : 'Student'}</dt>
                    <dd className="font-semibold text-[#111C18]">
                      {lang === 'bn' ? matchedResult.student_name_bn : matchedResult.student_name_en}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'পিতার নাম' : 'Father'}</dt>
                    <dd className="font-medium text-[#111C18]">{matchedResult.father_name_bn ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'রোল / রেজি.' : 'Roll / Reg.'}</dt>
                    <dd className="font-mono text-xs text-[#111C18] tabular-nums">
                      {matchedResult.roll_number} / {matchedResult.registration_number}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ফলাফল' : 'Result'}</dt>
                    <dd className="font-bold text-[#0F5C43]">{matchedResult.gpa_or_division}</dd>
                  </div>
                </dl>

                <div className="mt-6 overflow-x-auto border border-[#DCE3DF] rounded-lg">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-[#F4F7F6] border-b border-[#DCE3DF] text-xs font-semibold text-[#4B6159]">
                        <th className="px-4 py-2.5">{lang === 'bn' ? 'কোড' : 'Code'}</th>
                        <th className="px-4 py-2.5">{lang === 'bn' ? 'বিষয় / কিতাব' : 'Subject / Kitab'}</th>
                        <th className="px-4 py-2.5 text-right">{lang === 'bn' ? 'পূর্ণমান' : 'Full'}</th>
                        <th className="px-4 py-2.5 text-right">{lang === 'bn' ? 'প্রাপ্ত' : 'Obtained'}</th>
                        <th className="px-4 py-2.5 text-right">
                          {matchedResult.system_type === 'alia_gpa'
                            ? lang === 'bn' ? 'গ্রেড' : 'Grade'
                            : lang === 'bn' ? 'বিভাগ' : 'Division'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9EFEC]">
                      {parseSubjects(matchedResult.subjects_summary).map((sub) => (
                        <tr key={sub.code}>
                          <td className="px-4 py-2.5 font-mono text-xs text-[#5B7068]">{sub.code}</td>
                          <td className="px-4 py-2.5 text-[#111C18]">{lang === 'bn' ? sub.name_bn : sub.name_en}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{sub.full_marks}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{sub.marks_obtained}</td>
                          <td className="px-4 py-2.5 text-right text-xs font-medium text-[#0F5C43]">{sub.grade_or_division}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#F8FAF9] border-t border-[#DCE3DF] font-semibold">
                        <td colSpan={2} className="px-4 py-3 text-xs text-[#4B6159]">
                          {lang === 'bn' ? matchedResult.overall_result_bn : matchedResult.overall_result_en}
                          {matchedResult.merit_position
                            ? ` · ${lang === 'bn' ? `মেধাক্রম: ${matchedResult.merit_position}` : `Merit #${matchedResult.merit_position}`}`
                            : ''}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{matchedResult.total_full_marks}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F5C43]">{matchedResult.total_marks}</td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-[#0F5C43]">{matchedResult.gpa_or_division}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#E9EFEC]">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white border border-[#DCE3DF] rounded-lg shrink-0">
                      <QRCodeSVG
                        value={`RESULT:${matchedResult.registration_number}:${matchedResult.gpa_or_division}`}
                        size={64}
                      />
                    </div>
                    <p className="text-xs text-[#5B7068] max-w-xs">
                      {lang === 'bn'
                        ? 'অনলাইন মার্কশিট — মূল সনদের জন্য মাদরাসার পরীক্ষা নিয়ন্ত্রকের দপ্তরের সত্যায়ন আবশ্যক।'
                        : 'Provisional online marksheet — official seal from the Controller of Examinations required for formal transcripts.'}
                    </p>
                  </div>
                  <div className="text-xs text-[#4B6159] sm:text-right">
                    <p className="font-semibold text-[#111C18]">
                      {lang === 'bn' ? 'পরীক্ষা নিয়ন্ত্রক' : 'Controller of Examinations'}
                    </p>
                    <p>{lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}</p>
                  </div>
                </div>
              </article>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="no-print print:hidden bg-white border border-[#DCE3DF] rounded-xl p-5 sm:p-6 space-y-3">
            <label className="block text-sm font-medium text-[#374B44]" htmlFor="tc-input">
              {lang === 'bn' ? 'টিসি নম্বর অথবা রেজিস্ট্রেশন নম্বর লিখুন' : 'Enter TC Number or Registration Number'}
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="tc-input"
                type="text"
                value={tcQuery}
                onChange={(e) => setTcQuery(e.target.value)}
                placeholder="TC-DUB-2026-014"
                className="flex-1 min-h-[48px] px-3.5 py-2.5 text-base font-mono border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
              />
              <button
                type="button"
                onClick={handleTcSearch}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'bn' ? 'যাচাই করুন' : 'Verify TC'}</span>
              </button>
            </div>
            <p className="text-xs text-[#5B7068]">
              {lang === 'bn' ? 'নমুনা টিসি:' : 'Sample TC:'}{' '}
              <button
                type="button"
                onClick={() => {
                  setTcQuery('TC-DUB-2026-014');
                  setTcMatch(published.find((r) => r.tc_number === 'TC-DUB-2026-014') ?? null);
                  setTcSearched(true);
                }}
                className="font-mono text-[#0F5C43] hover:underline"
              >
                TC-DUB-2026-014
              </button>
              {' · '}
              <button
                type="button"
                onClick={() => {
                  setTcQuery('TC-DUB-2026-019');
                  setTcMatch(published.find((r) => r.tc_number === 'TC-DUB-2026-019') ?? null);
                  setTcSearched(true);
                }}
                className="font-mono text-[#0F5C43] hover:underline"
              >
                TC-DUB-2026-019
              </button>
            </p>
          </div>

          {tcSearched && !tcMatch && (
            <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 flex items-start gap-3 text-sm text-[#8F2A24]">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                {lang === 'bn'
                  ? 'এই নম্বরের কোনো অনুমোদিত ছাড়পত্র (TC) রেকর্ড পাওয়া যায়নি। অনুগ্রহ করে নম্বরটি পুনরায় যাচাই করুন অথবা অফিসে যোগাযোগ করুন।'
                  : 'No verified Transfer Certificate matched this number. Please double-check or contact the main office.'}
              </p>
            </div>
          )}

          {tcMatch && tcMatch.tc_status === 'verified_issued' && (
            <div className="space-y-4">
              <SlipActions
                lang={lang}
                idValue={tcMatch.tc_number || tcMatch.registration_number}
                idLabelBn="টিসি নম্বর"
                idLabelEn="TC ID"
                shareMessage={
                  lang === 'bn'
                    ? `জামিয়া দারুল উলূম বাংলাদেশ — যাচাইকৃত ছাড়পত্র (TC)\nটিসি নম্বর: ${tcMatch.tc_number ?? tcMatch.registration_number}\nছাত্র: ${tcMatch.student_name_bn}\nরেজি.: ${tcMatch.registration_number}\nতারিখ: ${hijriToday} / ${gregorianToday}`
                    : `Jamia Darul Ulum Bangladesh — Verified Transfer Certificate (TC)\nTC Number: ${tcMatch.tc_number ?? tcMatch.registration_number}\nStudent: ${tcMatch.student_name_en}\nReg.: ${tcMatch.registration_number}\nDate: ${hijriToday} / ${gregorianToday}`
                }
              />

              <article className="print-area print-area-a4 bg-white border border-[#DCE3DF] print:border-[#111C18] print:rounded-none rounded-xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#DCE3DF]">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F5C43]">
                      {lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}
                    </h2>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F5C43]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'bn' ? 'যাচাইকৃত ও বৈধ ছাড়পত্র (Verified TC)' : 'Verified & Authentic Transfer Certificate'}
                      </span>
                    </p>
                  </div>
                  <div className="text-xs text-[#5B7068] sm:text-right tabular-nums">
                    <p>{hijriToday}</p>
                    <p>{gregorianToday}</p>
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'টিসি নম্বর' : 'TC Number'}</dt>
                    <dd className="font-mono font-semibold text-[#111C18]">{tcMatch.tc_number}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ইস্যুর তারিখ' : 'Issue Date'}</dt>
                    <dd className="font-mono text-[#111C18] tabular-nums">{tcMatch.tc_issue_date ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাত্রের নাম' : 'Student Name'}</dt>
                    <dd className="font-semibold text-[#111C18]">
                      {lang === 'bn' ? tcMatch.student_name_bn : tcMatch.student_name_en}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'রেজিস্ট্রেশন নম্বর' : 'Registration No'}</dt>
                    <dd className="font-mono text-[#111C18]">{tcMatch.registration_number}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'মন্তব্য' : 'Remarks'}</dt>
                    <dd className="text-[#2F443C]">{tcMatch.tc_remarks_bn ?? '—'}</dd>
                  </div>
                </dl>
              </article>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface NoticesPageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  notices: Notice[];
  isLoading?: boolean;
}

const NOTICE_CATS = [
  { id: 'all', bn: 'সব', en: 'All' },
  { id: 'admission', bn: 'ভর্তি', en: 'Admission' },
  { id: 'exam', bn: 'পরীক্ষা', en: 'Exam' },
  { id: 'holiday', bn: 'ছুটি', en: 'Holiday' },
  { id: 'finance', bn: 'অর্থ ও অডিট', en: 'Finance' },
  { id: 'general', bn: 'সাধারণ', en: 'General' },
] as const;

export function NoticesPage({ lang, hijriOffset, notices, isLoading = false }: NoticesPageProps) {
  const [cat, setCat] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = notices
    .filter((n) => n.is_public && !n.is_deleted)
    .filter((n) => cat === 'all' || n.category === cat)
    .filter((n) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        n.title_bn.toLowerCase().includes(q) ||
        n.title_en.toLowerCase().includes(q) ||
        n.body_bn.toLowerCase().includes(q) ||
        n.body_en.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  const hijriToday = formatAdjustedHijriDate(hijriOffset, lang);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0F5C43]">
          {lang === 'bn' ? `বিজ্ঞপ্তি ও পরিপত্র · ${hijriToday}` : `Circulars & Announcements · ${hijriToday}`}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-[#111C18]">
          {lang === 'bn' ? 'নোটিশ বোর্ড' : 'Notice Board'}
        </h1>
      </div>

      <NetworkStatusBanner lang={lang} />

      {/* Filters (single-column on mobile) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5 p-1 bg-[#E7EDEA] rounded-lg" role="group" aria-label="Filter notices">
          {NOTICE_CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                cat === c.id ? 'bg-white text-[#111C18] shadow-sm' : 'text-[#4B6159] hover:text-[#111C18]'
              }`}
            >
              {lang === 'bn' ? c.bn : c.en}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6B7F77] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'নোটিশ খুঁজুন...' : 'Search notices...'}
            className="w-full min-h-[48px] pl-10 pr-3.5 py-2 text-base bg-white border border-[#CBD5D0] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
          />
        </div>
      </div>

      {/* Notices List (Progressive Disclosure: Title + Dual Date + Tag initially) */}
      {isLoading ? (
        <ListSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-8 text-center text-sm text-[#5B7068]">
          {lang === 'bn' ? 'কোনো নোটিশ পাওয়া যায়নি।' : 'No notices match your filter.'}
        </div>
      ) : (
        <div className="bg-white border border-[#DCE3DF] rounded-xl divide-y divide-[#E9EFEC]">
          {filtered.map((notice) => {
            const catMeta = NOTICE_CATS.find((c) => c.id === notice.category);
            const hijriDate = formatAdjustedHijriDate(hijriOffset, lang, new Date(notice.published_at));
            const isOpen = expandedId === notice.id;
            return (
              <article key={notice.id} className="transition-colors">
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : notice.id)}
                  aria-expanded={isOpen}
                  className="w-full text-left p-5 sm:p-6 min-h-[48px] flex items-start justify-between gap-4 hover:bg-[#FAFBF9] transition-colors"
                >
                  <div className="min-w-0 max-w-3xl space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B7068] tabular-nums">
                      <span className="px-2 py-0.5 rounded bg-[#EEF6F2] text-[#0F5C43] font-medium">
                        {lang === 'bn' ? catMeta?.bn : catMeta?.en}
                      </span>
                      <span>{hijriDate}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{notice.published_at}</span>
                    </div>
                    <h2 className="text-base sm:text-lg font-semibold text-[#111C18] leading-snug">
                      {lang === 'bn' ? notice.title_bn : notice.title_en}
                    </h2>
                  </div>
                  <span className="mt-1 shrink-0 text-[#4B6159]">
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-5 h-5" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0 space-y-4">
                    <p className="pt-3 border-t border-[#EAEFEA] text-sm sm:text-base text-[#364A42] leading-relaxed whitespace-pre-line">
                      {lang === 'bn' ? notice.body_bn : notice.body_en}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        downloadNoticeTextFile({
                          title: lang === 'bn' ? notice.title_bn : notice.title_en,
                          body: lang === 'bn' ? notice.body_bn : notice.body_en,
                          date: notice.published_at,
                          hijriDate,
                          category: (lang === 'bn' ? catMeta?.bn : catMeta?.en) ?? notice.category,
                          lang,
                        })
                      }
                      className="min-h-[48px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F5C43] border border-[#0F5C43]/30 hover:bg-[#F1F7F4] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'নোটিশ ডাউনলোড করুন' : 'Download Notice'}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
