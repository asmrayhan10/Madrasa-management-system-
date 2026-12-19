import type {
  Attendance,
  AttendanceStatus,
  AttendanceType,
  SmsQueueEntry,
} from '../types/mms.ts';

const ATTENDANCE_DRAFT_KEY = 'mms_ustaz_attendance_draft_v1';
const ATTENDANCE_QUEUE_KEY = 'mms_ustaz_attendance_queue_v1';
const SMS_QUEUE_KEY = 'mms_ustaz_sms_queue_v1';
const EXAM_MARKS_DRAFT_KEY = 'mms_ustaz_exam_marks_draft_v1';

export type AttendanceDraftMap = Record<string, AttendanceStatus>;

export interface ExamMarksDraftPayload {
  examId: string;
  subjectId: string;
  marks: Record<string, string>;
  savedAt: string;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or privacy mode fallback: keep app responsive
  }
}

export function attendanceDraftScopeKey(
  date: string,
  classId: string,
  type: AttendanceType,
): string {
  return `${date}__${classId}__${type}`;
}

export function loadAttendanceDraft(
  date: string,
  classId: string,
  type: AttendanceType,
): AttendanceDraftMap {
  const all = safeReadJson<Record<string, AttendanceDraftMap>>(ATTENDANCE_DRAFT_KEY, {});
  return all[attendanceDraftScopeKey(date, classId, type)] ?? {};
}

export function saveAttendanceDraft(
  date: string,
  classId: string,
  type: AttendanceType,
  map: AttendanceDraftMap,
): void {
  const all = safeReadJson<Record<string, AttendanceDraftMap>>(ATTENDANCE_DRAFT_KEY, {});
  all[attendanceDraftScopeKey(date, classId, type)] = map;
  safeWriteJson(ATTENDANCE_DRAFT_KEY, all);
}

export function clearAttendanceDraft(
  date: string,
  classId: string,
  type: AttendanceType,
): void {
  const all = safeReadJson<Record<string, AttendanceDraftMap>>(ATTENDANCE_DRAFT_KEY, {});
  delete all[attendanceDraftScopeKey(date, classId, type)];
  safeWriteJson(ATTENDANCE_DRAFT_KEY, all);
}

export function loadOfflineAttendanceQueue(): Attendance[] {
  return safeReadJson<Attendance[]>(ATTENDANCE_QUEUE_KEY, []);
}

export function saveOfflineAttendanceQueue(entries: Attendance[]): void {
  safeWriteJson(ATTENDANCE_QUEUE_KEY, entries);
}

export function loadOfflineSmsQueue(): SmsQueueEntry[] {
  return safeReadJson<SmsQueueEntry[]>(SMS_QUEUE_KEY, []);
}

export function saveOfflineSmsQueue(entries: SmsQueueEntry[]): void {
  safeWriteJson(SMS_QUEUE_KEY, entries);
}

export function loadExamMarksDraft(
  examId: string,
  subjectId: string,
): ExamMarksDraftPayload | null {
  const all = safeReadJson<Record<string, ExamMarksDraftPayload>>(EXAM_MARKS_DRAFT_KEY, {});
  return all[`${examId}__${subjectId}`] ?? null;
}

export function saveExamMarksDraft(payload: ExamMarksDraftPayload): void {
  const all = safeReadJson<Record<string, ExamMarksDraftPayload>>(EXAM_MARKS_DRAFT_KEY, {});
  all[`${payload.examId}__${payload.subjectId}`] = payload;
  safeWriteJson(EXAM_MARKS_DRAFT_KEY, all);
}

export function clearExamMarksDraft(examId: string, subjectId: string): void {
  const all = safeReadJson<Record<string, ExamMarksDraftPayload>>(EXAM_MARKS_DRAFT_KEY, {});
  delete all[`${examId}__${subjectId}`];
  safeWriteJson(EXAM_MARKS_DRAFT_KEY, all);
}
