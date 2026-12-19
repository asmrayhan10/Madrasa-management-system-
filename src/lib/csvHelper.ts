import type { ClassMarhala, Student } from '../types/mms.ts';

export interface CsvImportRow {
  rowNumber: number;
  student_code: string;
  name_bn: string;
  name_en: string;
  class_marhala_id: string;
  roll_number: string;
  guardian_name_bn: string;
  guardian_phone: string;
  is_boarding: boolean;
  is_lillah_scholarship: boolean;
  opening_due_bdt: number;
  billing_month: string;
  errors: string[];
}

export const CSV_TEMPLATE_HEADER =
  'student_code,name_bn,name_en,class_marhala_id,roll_number,guardian_name_bn,guardian_phone,is_boarding,is_lillah_scholarship,opening_due_bdt,billing_month';

export const CSV_TEMPLATE_CONTENT = [
  CSV_TEMPLATE_HEADER,
  'DUB-26-101,মোঃ সালমান ফারসী,Md. Salman Farsi,cls-hifz-a,15,আবদুর রহিম মিয়া,+8801711880011,true,false,3200,2026-12',
  'DUB-26-102,ওমর ফারুক সিদ্দিকী,Omar Faruk Siddiqui,cls-dakhil-10,22,মোঃ ফারুক হোসেন,+8801811990022,false,false,1200,2026-12',
  'DUB-26-103,যাকারিয়া মাহমুদ,Zakaria Mahmud,cls-takmil,08,হাফেজ আবদুল আজিজ,+8801911770033,true,true,0,2026-12',
].join('\n');

/**
 * Neutralize spreadsheet formula injection characters (=, +, -, @, \t, \r) on CSV export.
 */
export function sanitizeCsvCell(value: string | number | boolean | undefined | null): string {
  const str = String(value ?? '');
  const trimmed = str.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (neutralized.includes(',') || neutralized.includes('"')) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function triggerCsvDownload(filename: string, csvText: string): void {
  const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Safe RFC-4180 CSV parser supporting quoted fields, commas inside quotes, CRLF/LF, and UTF-8 BOM.
 */
export function parseCsvMatrix(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function parseBool(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'হ্যাঁ';
}

export function validateStudentBalanceCsv(
  rawCsv: string,
  existingStudents: Student[],
  classes: ClassMarhala[],
): CsvImportRow[] {
  const matrix = parseCsvMatrix(rawCsv);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const colIndex = (name: string) => headers.indexOf(name);

  const existingCodes = new Set(existingStudents.map((s) => s.student_code.toLowerCase()));
  const validClassIds = new Set(classes.map((c) => c.id));
  const seenCodesInFile = new Set<string>();

  return matrix.slice(1, 101).map((cols, idx) => {
    const get = (name: string) => {
      const pos = colIndex(name);
      return pos >= 0 ? (cols[pos] ?? '').trim() : '';
    };

    const student_code = get('student_code');
    const name_bn = get('name_bn');
    const name_en = get('name_en') || name_bn;
    const class_marhala_id = get('class_marhala_id');
    const roll_number = get('roll_number') || String(idx + 1).padStart(2, '0');
    const guardian_name_bn = get('guardian_name_bn') || 'অভিভাবক';
    const guardian_phone = get('guardian_phone');
    const is_boarding = parseBool(get('is_boarding'));
    const is_lillah_scholarship = parseBool(get('is_lillah_scholarship'));
    const dueRaw = get('opening_due_bdt') || '0';
    const opening_due_bdt = Number(dueRaw);
    const billing_month = get('billing_month') || '2026-12';

    const errors: string[] = [];

    if (!student_code || !/^[a-zA-Z0-9_-]{3,40}$/.test(student_code)) {
      errors.push('student_code invalid (3-40 chars, A-Z/0-9/-)');
    } else if (existingCodes.has(student_code.toLowerCase())) {
      errors.push('Duplicate student_code already in database');
    } else if (seenCodesInFile.has(student_code.toLowerCase())) {
      errors.push('Duplicate student_code in CSV');
    } else {
      seenCodesInFile.add(student_code.toLowerCase());
    }

    if (!name_bn || name_bn.length > 160) {
      errors.push('name_bn is required');
    }

    if (!class_marhala_id || !validClassIds.has(class_marhala_id)) {
      errors.push(`Unknown class_marhala_id: ${class_marhala_id || '(empty)'}`);
    }

    if (!guardian_phone || guardian_phone.length < 6 || guardian_phone.length > 32) {
      errors.push('Valid guardian_phone required');
    }

    if (!Number.isFinite(opening_due_bdt) || opening_due_bdt < 0 || opening_due_bdt > 500000) {
      errors.push('opening_due_bdt must be 0 to 500000');
    }

    return {
      rowNumber: idx + 2,
      student_code,
      name_bn,
      name_en,
      class_marhala_id,
      roll_number,
      guardian_name_bn,
      guardian_phone,
      is_boarding,
      is_lillah_scholarship,
      opening_due_bdt: Number.isFinite(opening_due_bdt) ? Math.round(opening_due_bdt) : 0,
      billing_month,
      errors,
    };
  });
}
