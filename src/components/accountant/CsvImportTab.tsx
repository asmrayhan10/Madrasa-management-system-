import { Download, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CSV_TEMPLATE_CONTENT,
  triggerCsvDownload,
  validateStudentBalanceCsv,
  type CsvImportRow,
} from '../../lib/csvHelper.ts';
import { formatBdt } from '../../lib/i18n.ts';
import type { Language, MmsDataset } from '../../types/mms.ts';

interface CsvImportTabProps {
  lang: Language;
  dataset: MmsDataset;
  onBulkImport: (validRows: CsvImportRow[]) => Promise<number>;
}

export function CsvImportTab({ lang, dataset, onBulkImport }: CsvImportTabProps) {
  const [rawCsv, setRawCsv] = useState('');
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const parsedRows = useMemo(() => {
    if (!rawCsv.trim()) return [];
    return validateStudentBalanceCsv(rawCsv, dataset.students, dataset.classes_marhalas);
  }, [rawCsv, dataset.students, dataset.classes_marhalas]);

  const validRows = useMemo(() => parsedRows.filter((r) => r.errors.length === 0), [parsedRows]);
  const invalidCount = parsedRows.length - validRows.length;
  const totalOpeningDue = useMemo(
    () => validRows.reduce((s, r) => s + r.opening_due_bdt, 0),
    [validRows],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setFeedback({
        type: 'err',
        text: lang === 'bn' ? 'ফাইলের আকার ১ MB এর বেশি হতে পারবে না।' : 'CSV file must be under 1 MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRawCsv(String(reader.result ?? ''));
      setFeedback(null);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    setFeedback(null);
    try {
      const count = await onBulkImport(validRows);
      setRawCsv('');
      setFeedback({
        type: 'ok',
        text:
          lang === 'bn'
            ? `${count} জন ছাত্র ও তাদের প্রারম্ভিক বকেয়া সফলভাবে যুক্ত এবং অডিট লগে নথিভুক্ত হয়েছে।`
            : `Successfully imported ${count} student(s) and opening balances with audit trail.`,
      });
    } catch (error) {
      setFeedback({
        type: 'err',
        text: error instanceof Error ? error.message : 'Bulk import failed.',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`px-4 py-3 text-sm rounded-lg border ${
            feedback.type === 'ok'
              ? 'bg-[#ECF5F1] border-[#C2DCD0] text-[#0D4D38]'
              : 'bg-[#FDF2F2] border-[#F5C6C6] text-[#9B1C1C]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <section className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#111C18]">
              {lang === 'bn'
                ? 'CSV বাল্ক ছাত্র ও প্রারম্ভিক বকেয়া ইমপোর্ট'
                : 'CSV Bulk Student & Opening Balance Import'}
            </h2>
            <p className="text-xs text-[#4B6159] mt-1">
              {lang === 'bn'
                ? 'একবারে সর্বোচ্চ ১০০ জন ছাত্র, অভিভাবক ফোন, রোল ও প্রারম্ভিক বকেয়া (BDT ৳) যাচাই করে ইমপোর্ট করুন।'
                : 'Validate and import up to 100 students, guardians, enrollments, and opening dues (BDT ৳).'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => triggerCsvDownload('madrasa-students-template.csv', CSV_TEMPLATE_CONTENT)}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F3F6F4] rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'bn' ? 'টেমপ্লেট CSV' : 'Download Template'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRawCsv(CSV_TEMPLATE_CONTENT);
                setFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-medium text-[#0F5C43] border border-[#C2DCD0] hover:bg-[#ECF5F1] rounded-lg whitespace-nowrap"
            >
              <span>{lang === 'bn' ? 'নমুনা CSV লোড করুন' : 'Load Sample CSV'}</span>
            </button>
          </div>
        </div>

        {/* Upload Input */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 border border-dashed border-[#B7C7C0] rounded-xl p-5 flex flex-col items-center justify-center text-center bg-[#F9FBFA]">
            <Upload className="w-6 h-6 text-[#0F5C43] mb-2" aria-hidden="true" />
            <p className="text-xs font-medium text-[#111C18]">
              {lang === 'bn' ? 'CSV ফাইল নির্বাচন করুন (UTF-8)' : 'Select UTF-8 CSV File'}
            </p>
            <p className="text-[11px] text-[#5B7068] mt-1">
              {lang === 'bn' ? 'সর্বোচ্চ আকার ১ MB' : 'Max 1 MB · max 100 rows'}
            </p>
            <label className="mt-3 px-4 py-2 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg cursor-pointer">
              <span>{lang === 'bn' ? 'ফাইল বাছুন' : 'Browse File'}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="lg:col-span-8">
            <label htmlFor="csv-paste" className="block text-xs text-[#4B6159] mb-1.5">
              {lang === 'bn' ? 'অথবা সরাসরি CSV ডেটা পেস্ট করুন' : 'Or paste CSV rows directly'}
            </label>
            <textarea
              id="csv-paste"
              rows={5}
              value={rawCsv}
              onChange={(e) => {
                setRawCsv(e.target.value);
                setFeedback(null);
              }}
              placeholder="student_code,name_bn,name_en,class_marhala_id,roll_number,guardian_name_bn,guardian_phone,is_boarding,is_lillah_scholarship,opening_due_bdt,billing_month"
              className="w-full p-3 text-xs font-mono border border-[#DCE3DF] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F5C43]"
            />
          </div>
        </div>

        {/* Available class_marhala_id Reference */}
        <p className="text-[11px] text-[#5B7068] font-mono">
          {lang === 'bn' ? 'বৈধ class_marhala_id: ' : 'Valid class_marhala_id values: '}
          {dataset.classes_marhalas.map((c) => c.id).join(', ')}
        </p>
      </section>

      {/* Live Validation Preview Table */}
      {parsedRows.length > 0 && (
        <section className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EEF2F0] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#3E524B] tabular-nums">
              <span className="font-semibold text-[#0F5C43]">
                {validRows.length} {lang === 'bn' ? 'টি সঠিক' : 'valid'}
              </span>
              <span className="mx-2 text-[#B3C2BC]">·</span>
              <span className={invalidCount > 0 ? 'font-semibold text-[#9B1C1C]' : ''}>
                {invalidCount} {lang === 'bn' ? 'টি ত্রুটিপূর্ণ' : 'invalid'}
              </span>
              <span className="mx-2 text-[#B3C2BC]">·</span>
              <span>
                {lang === 'bn' ? 'মোট প্রারম্ভিক বকেয়া: ' : 'Total Opening Due: '}
                <strong className="font-mono">{formatBdt(totalOpeningDue, lang)}</strong>
              </span>
            </div>

            <button
              type="button"
              disabled={validRows.length === 0 || importing}
              onClick={handleConfirmImport}
              className="min-h-[40px] px-5 text-xs font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-50 rounded-lg whitespace-nowrap"
            >
              {importing
                ? lang === 'bn'
                  ? 'ইমপোর্ট হচ্ছে...'
                  : 'Importing...'
                : lang === 'bn'
                  ? `${validRows.length} টি সঠিক সারি ইমপোর্ট করুন`
                  : `Import ${validRows.length} Valid Row(s)`}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAF9] border-b border-[#DCE3DF]">
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">#</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'কোড / রোল' : 'Code / Roll'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'ছাত্র ও শ্রেণি' : 'Student & Class'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'অভিভাবক ফোন' : 'Guardian Phone'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159] text-right">
                    {lang === 'bn' ? 'বকেয়া (৳)' : 'Due (BDT)'}
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-[#4B6159]">
                    {lang === 'bn' ? 'যাচাই অবস্থা' : 'Validation'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0]">
                {parsedRows.map((row) => (
                  <tr
                    key={`${row.rowNumber}-${row.student_code}`}
                    className={row.errors.length > 0 ? 'bg-[#FDF6F6]' : 'hover:bg-[#F9FBFA]'}
                  >
                    <td className="px-4 py-2.5 font-mono text-xs text-[#5B7068]">
                      {row.rowNumber}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap">
                      {row.student_code || '—'} · #{row.roll_number}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      <span className="font-medium text-[#111C18]">{row.name_bn || '—'}</span>
                      <span className="block font-mono text-[10px] text-[#5B7068]">
                        {row.class_marhala_id || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-[#3E524B] whitespace-nowrap">
                      {row.guardian_phone || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                      {formatBdt(row.opening_due_bdt, lang)}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {row.errors.length === 0 ? (
                        <span className="text-[#0F5C43] font-medium">
                          {lang === 'bn' ? 'সঠিক' : 'Valid'}
                        </span>
                      ) : (
                        <span className="text-[#9B1C1C]">{row.errors.join('; ')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
