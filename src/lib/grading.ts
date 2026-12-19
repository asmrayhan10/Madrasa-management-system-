import type { ExamSystemType } from '../types/mms.ts';

export interface GradeResult {
  letter_grade?: string;
  gpa_point?: number;
  qawmi_division?: string;
  passed: boolean;
  label_bn: string;
  label_en: string;
}

export function validateMarkInput(
  rawValue: string,
  fullMarks: number,
): { valid: boolean; value: number | null; errorBn?: string; errorEn?: string } {
  const trimmed = rawValue.trim();
  if (trimmed === '') {
    return { valid: true, value: null };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      value: null,
      errorBn: 'সঠিক সংখ্যা লিখুন',
      errorEn: 'Enter a valid number',
    };
  }
  if (num < 0) {
    return {
      valid: false,
      value: null,
      errorBn: 'নম্বর ০-এর কম হতে পারে না',
      errorEn: 'Marks cannot be negative',
    };
  }
  if (num > fullMarks) {
    return {
      valid: false,
      value: null,
      errorBn: `পূর্ণমান ${fullMarks}-এর বেশি হতে পারে না`,
      errorEn: `Cannot exceed full marks (${fullMarks})`,
    };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

export function computeGrade(
  marks: number,
  fullMarks: number,
  passMarks: number,
  systemType: ExamSystemType,
): GradeResult {
  const pct = fullMarks > 0 ? (marks / fullMarks) * 100 : 0;

  if (systemType === 'alia_gpa') {
    if (marks < passMarks || pct < 33) {
      return { letter_grade: 'F', gpa_point: 0, passed: false, label_bn: 'F (অকৃতকার্য)', label_en: 'F (Fail)' };
    }
    if (pct >= 80) {
      return { letter_grade: 'A+', gpa_point: 5.0, passed: true, label_bn: 'A+ (৫.০০)', label_en: 'A+ (5.00)' };
    }
    if (pct >= 70) {
      return { letter_grade: 'A', gpa_point: 4.0, passed: true, label_bn: 'A (৪.০০)', label_en: 'A (4.00)' };
    }
    if (pct >= 60) {
      return { letter_grade: 'A-', gpa_point: 3.5, passed: true, label_bn: 'A- (৩.৫০)', label_en: 'A- (3.50)' };
    }
    if (pct >= 50) {
      return { letter_grade: 'B', gpa_point: 3.0, passed: true, label_bn: 'B (৩.০০)', label_en: 'B (3.00)' };
    }
    if (pct >= 40) {
      return { letter_grade: 'C', gpa_point: 2.0, passed: true, label_bn: 'C (২.০০)', label_en: 'C (2.00)' };
    }
    return { letter_grade: 'D', gpa_point: 1.0, passed: true, label_bn: 'D (১.০০)', label_en: 'D (1.00)' };
  }

  // Qawmi / Befaq division grading
  if (marks < passMarks || pct < 33) {
    return { qawmi_division: 'রাসেব (Rasib)', passed: false, label_bn: 'রাসেব (অকৃতকার্য)', label_en: 'Rasib (Fail)' };
  }
  if (pct >= 80) {
    return { qawmi_division: 'মুমতাজ (Mumtaz)', passed: true, label_bn: 'মুমতাজ (Mumtaz)', label_en: 'Mumtaz (Star)' };
  }
  if (pct >= 65) {
    return {
      qawmi_division: 'জায়্যিদ জিদ্দান (Jayyid Jiddan)',
      passed: true,
      label_bn: 'জায়্যিদ জিদ্দান',
      label_en: 'Jayyid Jiddan (1st)',
    };
  }
  if (pct >= 50) {
    return { qawmi_division: 'জায়্যিদ (Jayyid)', passed: true, label_bn: 'জায়্যিদ', label_en: 'Jayyid (2nd)' };
  }
  return { qawmi_division: 'মাকবুল (Maqbul)', passed: true, label_bn: 'মাকবুল', label_en: 'Maqbul (Pass)' };
}
