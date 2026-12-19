import { CheckCircle2, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { computeGrade, validateMarkInput } from '../../lib/grading.ts';
import {
  clearExamMarksDraft,
  loadExamMarksDraft,
  saveExamMarksDraft,
} from '../../lib/offlineQueue.ts';
import type {
  Exam,
  ExamMark,
  ExamSubject,
  Language,
  Student,
} from '../../types/mms.ts';

interface ExamMarksTabProps {
  lang: Language;
  branchId: string;
  exams: Exam[];
  subjects: ExamSubject[];
  students: Student[];
  existingMarks: ExamMark[];
  onSubmitMarks: (marks: ExamMark[], examId: string) => Promise<void>;
}

export function ExamMarksTab({
  lang,
  branchId,
  exams,
  subjects,
  students,
  existingMarks,
  onSubmitMarks,
}: ExamMarksTabProps) {
  const activeExams = useMemo(
    () => exams.filter((e) => !e.is_deleted && (branchId === 'all' || e.branch_id === branchId)),
    [exams, branchId],
  );

  const [examId, setExamId] = useState(activeExams[0]?.id ?? '');
  const examSubjects = useMemo(
    () => subjects.filter((s) => !s.is_deleted && s.exam_id === examId),
    [subjects, examId],
  );
  const [subjectId, setSubjectId] = useState(examSubjects[0]?.id ?? '');
  const [marksMap, setMarksMap] = useState<Record<string, string>>({});
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!activeExams.some((e) => e.id === examId)) {
      setExamId(activeExams[0]?.id ?? '');
    }
  }, [activeExams, examId]);

  useEffect(() => {
    if (!examSubjects.some((s) => s.id === subjectId)) {
      setSubjectId(examSubjects[0]?.id ?? '');
    }
  }, [examSubjects, subjectId]);

  const activeExam = activeExams.find((e) => e.id === examId) ?? null;
  const activeSubject = examSubjects.find((s) => s.id === subjectId) ?? null;

  const roster = useMemo(() => {
    if (!activeSubject) return [];
    return students.filter(
      (s) =>
        !s.is_deleted &&
        (branchId === 'all' || s.branch_id === branchId) &&
        s.class_marhala_id === activeSubject.class_marhala_id,
    );
  }, [students, branchId, activeSubject]);

  // Load saved draft from localStorage or existing exam marks
  useEffect(() => {
    if (!examId || !subjectId) {
      setMarksMap({});
      setDraftSavedAt(null);
      return;
    }
    const draft = loadExamMarksDraft(examId, subjectId);
    if (draft) {
      setMarksMap(draft.marks);
      setDraftSavedAt(draft.savedAt);
      return;
    }
    const hydrated: Record<string, string> = {};
    for (const m of existingMarks) {
      if (!m.is_deleted && m.exam_id === examId && m.exam_subject_id === subjectId) {
        hydrated[m.student_id] = String(m.marks_obtained);
      }
    }
    setMarksMap(hydrated);
    setDraftSavedAt(null);
  }, [examId, subjectId, existingMarks]);

  const validationResults = useMemo(() => {
    const fullMarks = activeSubject?.full_marks ?? 100;
    const results: Record<string, ReturnType<typeof validateMarkInput>> = {};
    let hasError = false;
    for (const stu of roster) {
      const res = validateMarkInput(marksMap[stu.id] ?? '', fullMarks);
      results[stu.id] = res;
      if (!res.valid) hasError = true;
    }
    return { results, hasError };
  }, [roster, marksMap, activeSubject]);

  const handleSaveDraft = () => {
    setFeedback(null);
    if (!examId || !subjectId) return;
    if (validationResults.hasError) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'bn'
            ? 'খসড়া সংরক্ষণের আগে ভুল নম্বরগুলো সংশোধন করুন।'
            : 'Fix validation errors before saving draft.',
      });
      return;
    }
    const savedAt = new Date().toISOString();
    saveExamMarksDraft({ examId, subjectId, marks: marksMap, savedAt });
    setDraftSavedAt(savedAt);
    setFeedback({
      kind: 'ok',
      text:
        lang === 'bn'
          ? 'পরীক্ষার নম্বরের খসড়া সফলভাবে স্থানীয়ভাবে সংরক্ষিত হয়েছে।'
          : 'Exam marks draft saved to localStorage.',
    });
  };

  const handleSubmit = async () => {
    setFeedback(null);
    if (!activeExam || !activeSubject) return;
    if (validationResults.hasError) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'bn'
            ? 'অনুগ্রহ করে সকল ভুল নম্বর সংশোধন করুন।'
            : 'Please correct invalid mark entries before submitting.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const toSubmit: ExamMark[] = [];
    for (const stu of roster) {
      const v = validationResults.results[stu.id];
      if (!v || v.value === null) continue;
      const grade = computeGrade(
        v.value,
        activeSubject.full_marks,
        activeSubject.pass_marks,
        activeExam.system_type,
      );
      toSubmit.push({
        id: `mrk-${activeExam.id}-${activeSubject.id}-${stu.id}`,
        branch_id: stu.branch_id,
        exam_id: activeExam.id,
        exam_subject_id: activeSubject.id,
        student_id: stu.id,
        marks_obtained: v.value,
        system_type: activeExam.system_type,
        letter_grade: grade.letter_grade,
        gpa_point: grade.gpa_point,
        qawmi_division: grade.qawmi_division,
        is_deleted: false,
        created_at: nowIso,
      });
    }

    if (toSubmit.length === 0) {
      setFeedback({
        kind: 'err',
        text:
          lang === 'bn'
            ? 'জমা দেওয়ার আগে অন্তত একজন ছাত্রের নম্বর লিখুন।'
            : 'Enter marks for at least one student before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitMarks(toSubmit, activeExam.id);
      clearExamMarksDraft(activeExam.id, activeSubject.id);
      setDraftSavedAt(null);
      setFeedback({
        kind: 'ok',
        text:
          lang === 'bn'
            ? `${toSubmit.length} জন ছাত্রের নম্বর সফলভাবে সংরক্ষিত হয়েছে।`
            : `Submitted marks for ${toSubmit.length} students.`,
      });
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof Error ? error.message : 'Failed to submit exam marks.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#DCE3DF] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ex-select" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'পরীক্ষা নির্বাচন করুন' : 'Select Exam'}
            </label>
            <select
              id="ex-select"
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            >
              {activeExams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {lang === 'bn' ? ex.name_bn : ex.name_en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sub-select" className="block text-xs font-medium text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'বিষয় / কিতাব' : 'Subject / Kitab'}
            </label>
            <select
              id="sub-select"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full min-h-[48px] px-3.5 text-sm bg-[#F8FAF9] border border-[#DCE3DF] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            >
              {examSubjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {lang === 'bn' ? sub.name_bn : sub.name_en} ({sub.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeExam && activeSubject && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-[#EEF2F0] text-xs text-[#4B6159] font-mono tabular-nums">
            <span>
              {activeExam.system_type === 'alia_gpa' ? 'Alia GPA-5' : 'Qawmi / Befaq Division'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {lang === 'bn' ? 'পূর্ণমান: ' : 'Full: '}
              {activeSubject.full_marks}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {lang === 'bn' ? 'পাস: ' : 'Pass: '}
              {activeSubject.pass_marks}
            </span>
            {draftSavedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#9B6A26]">
                  {lang === 'bn' ? 'খসড়া সংরক্ষিত' : 'Draft saved'}
                </span>
              </>
            )}
          </div>
        )}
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

      {/* Student Mark Rows */}
      <div className="space-y-3">
        {roster.length === 0 ? (
          <div className="bg-white border border-[#DCE3DF] rounded-2xl p-8 text-center text-sm text-[#4B6159]">
            {lang === 'bn'
              ? 'এই বিষয়ের শ্রেণিতে কোনো ছাত্র নিবন্ধিত নেই।'
              : 'No students enrolled in this subject’s class.'}
          </div>
        ) : (
          roster.map((stu) => {
            const rawVal = marksMap[stu.id] ?? '';
            const valResult = validationResults.results[stu.id];
            const grade =
              valResult?.valid && valResult.value !== null && activeExam && activeSubject
                ? computeGrade(
                    valResult.value,
                    activeSubject.full_marks,
                    activeSubject.pass_marks,
                    activeExam.system_type,
                  )
                : null;

            return (
              <div
                key={stu.id}
                className="bg-white border border-[#DCE3DF] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#111C18]">
                    {lang === 'bn' ? stu.name_bn : stu.name_en}
                  </h3>
                  <p className="text-xs font-mono text-[#5B7068] tabular-nums">
                    {stu.student_code}
                    {grade ? ` · ${lang === 'bn' ? grade.label_bn : grade.label_en}` : ''}
                  </p>
                  {valResult && !valResult.valid && (
                    <p className="mt-1 text-xs font-medium text-[#B42318]">
                      {lang === 'bn' ? valResult.errorBn : valResult.errorEn}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={activeSubject?.full_marks ?? 100}
                    step="0.5"
                    aria-label={`${stu.name_en} marks`}
                    value={rawVal}
                    onChange={(e) => {
                      setFeedback(null);
                      setMarksMap((prev) => ({ ...prev, [stu.id]: e.target.value }));
                    }}
                    placeholder={`0–${activeSubject?.full_marks ?? 100}`}
                    className={`w-28 min-h-[48px] px-3 text-center text-base font-semibold font-mono tabular-nums rounded-xl border focus:outline-none focus:ring-2 ${
                      valResult && !valResult.valid
                        ? 'bg-[#FDF2F2] border-[#B42318] text-[#B42318] focus:ring-[#B42318]'
                        : 'bg-[#F8FAF9] border-[#DCE3DF] text-[#111C18] focus:ring-[#0F5C43]'
                    }`}
                  />
                  <span className="text-xs font-mono text-[#5B7068]">
                    / {activeSubject?.full_marks ?? 100}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleSaveDraft}
          disabled={roster.length === 0 || validationResults.hasError}
          className="min-h-[52px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-[#111C18] bg-white hover:bg-[#F1F5F3] border border-[#C6D4CE] disabled:opacity-50 rounded-xl transition-colors"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{lang === 'bn' ? 'খসড়া সংরক্ষণ করুন' : 'Save Draft'}</span>
        </button>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || roster.length === 0 || validationResults.hasError}
          className="min-h-[52px] inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-xl transition-colors"
        >
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          <span>
            {submitting
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Submitting...'
              : lang === 'bn'
                ? 'নম্বর চূড়ান্ত সংরক্ষণ করুন'
                : 'Submit Final Marks'}
          </span>
        </button>
      </div>
    </div>
  );
}
