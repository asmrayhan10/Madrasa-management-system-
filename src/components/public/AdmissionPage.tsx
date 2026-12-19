import { ArrowLeft, ArrowRight, CheckCircle2, Upload } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState, type ChangeEvent } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { formatBdt } from '../../lib/i18n.ts';
import { PUBLIC_PAYMENT_CHANNELS } from '../../lib/publicContent.ts';
import type {
  AdmissionApplication,
  Branch,
  ClassMarhala,
  Department,
  FeeHead,
  HijriOffset,
  Language,
  PaymentMethod,
} from '../../types/mms.ts';
import { NetworkStatusBanner } from './PublicFeedback.tsx';
import { SlipActions } from './SlipActions.tsx';

interface AdmissionPageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  branches: Branch[];
  departments: Department[];
  classes: ClassMarhala[];
  feeHeads: FeeHead[];
  onSubmitAdmission: (app: AdmissionApplication) => Promise<void>;
}

const ADMISSION_DRAFT_KEY = 'jdu_admission_draft_v1';

const STEPS = [
  { id: 1, bn: 'ছাত্রের তথ্য', en: 'Student Info' },
  { id: 2, bn: 'অভিভাবকের তথ্য', en: 'Guardian Info' },
  { id: 3, bn: 'বিভাগ ও ছবি', en: 'Dept & Photo' },
  { id: 4, bn: 'ফি ও জমা', en: 'Payment & Submit' },
];

type AdmissionField =
  | 'studentNameBn'
  | 'studentNameEn'
  | 'dob'
  | 'guardianNameBn'
  | 'guardianPhone'
  | 'guardianAddressBn'
  | 'photo'
  | 'transactionId';

interface AdmissionDraft {
  step: number;
  branchId: string;
  studentNameBn: string;
  studentNameEn: string;
  dob: string;
  gender: 'male' | 'female';
  previousInstitution: string;
  isBoarding: boolean;
  guardianNameBn: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianAddressBn: string;
  departmentId: string;
  classId: string;
  photoFilename: string;
  paymentMethod: PaymentMethod;
  transactionId: string;
  savedAt: string;
}

function loadAdmissionDraft(): AdmissionDraft | null {
  try {
    const raw = window.localStorage.getItem(ADMISSION_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdmissionDraft>;
    if (typeof parsed !== 'object' || parsed === null) return null;
    return {
      step: typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 4 ? parsed.step : 1,
      branchId: typeof parsed.branchId === 'string' ? parsed.branchId : '',
      studentNameBn: typeof parsed.studentNameBn === 'string' ? parsed.studentNameBn : '',
      studentNameEn: typeof parsed.studentNameEn === 'string' ? parsed.studentNameEn : '',
      dob: typeof parsed.dob === 'string' && parsed.dob ? parsed.dob : '2015-01-15',
      gender: parsed.gender === 'female' ? 'female' : 'male',
      previousInstitution: typeof parsed.previousInstitution === 'string' ? parsed.previousInstitution : '',
      isBoarding: typeof parsed.isBoarding === 'boolean' ? parsed.isBoarding : true,
      guardianNameBn: typeof parsed.guardianNameBn === 'string' ? parsed.guardianNameBn : '',
      guardianRelation: typeof parsed.guardianRelation === 'string' ? parsed.guardianRelation : '',
      guardianPhone: typeof parsed.guardianPhone === 'string' ? parsed.guardianPhone : '',
      guardianAddressBn: typeof parsed.guardianAddressBn === 'string' ? parsed.guardianAddressBn : '',
      departmentId: typeof parsed.departmentId === 'string' ? parsed.departmentId : '',
      classId: typeof parsed.classId === 'string' ? parsed.classId : '',
      photoFilename: typeof parsed.photoFilename === 'string' ? parsed.photoFilename : '',
      paymentMethod:
        parsed.paymentMethod === 'nagad' || parsed.paymentMethod === 'bank' || parsed.paymentMethod === 'cash'
          ? parsed.paymentMethod
          : 'bkash',
      transactionId: typeof parsed.transactionId === 'string' ? parsed.transactionId : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

function clearAdmissionDraftStorage(): void {
  try {
    window.localStorage.removeItem(ADMISSION_DRAFT_KEY);
  } catch {
    // Ignore storage access failures in private browsing
  }
}

function hasDraftContent(d: Omit<AdmissionDraft, 'savedAt'>): boolean {
  return Boolean(
    d.studentNameBn.trim() ||
      d.studentNameEn.trim() ||
      d.previousInstitution.trim() ||
      d.guardianNameBn.trim() ||
      d.guardianPhone.trim() ||
      d.guardianAddressBn.trim() ||
      d.photoFilename.trim() ||
      d.transactionId.trim(),
  );
}

const INPUT_BASE =
  'w-full min-h-[48px] px-3.5 py-2.5 text-base bg-white border rounded-lg text-[#111C18] placeholder:text-[#748981] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]';

export function AdmissionPage({
  lang,
  hijriOffset,
  branches,
  departments,
  classes,
  feeHeads,
  onSubmitAdmission,
}: AdmissionPageProps) {
  const [initialDraft] = useState<AdmissionDraft | null>(() =>
    typeof window !== 'undefined' ? loadAdmissionDraft() : null,
  );

  const [step, setStep] = useState(initialDraft?.step ?? 1);
  const [branchId, setBranchId] = useState(
    initialDraft?.branchId || branches[0]?.id || 'branch-dhaka-main',
  );
  const [studentNameBn, setStudentNameBn] = useState(initialDraft?.studentNameBn ?? '');
  const [studentNameEn, setStudentNameEn] = useState(initialDraft?.studentNameEn ?? '');
  const [dob, setDob] = useState(initialDraft?.dob || '2015-01-15');
  const [gender, setGender] = useState<'male' | 'female'>(initialDraft?.gender ?? 'male');
  const [previousInstitution, setPreviousInstitution] = useState(
    initialDraft?.previousInstitution ?? '',
  );
  const [isBoarding, setIsBoarding] = useState(initialDraft?.isBoarding ?? true);

  const [guardianNameBn, setGuardianNameBn] = useState(initialDraft?.guardianNameBn ?? '');
  const [guardianRelation, setGuardianRelation] = useState(
    initialDraft?.guardianRelation || (lang === 'bn' ? 'পিতা' : 'Father'),
  );
  const [guardianPhone, setGuardianPhone] = useState(initialDraft?.guardianPhone ?? '');
  const [guardianAddressBn, setGuardianAddressBn] = useState(initialDraft?.guardianAddressBn ?? '');

  const [departmentId, setDepartmentId] = useState(
    initialDraft?.departmentId || departments[0]?.id || 'dept-hifz',
  );
  const filteredClasses = classes.filter((c) => c.department_id === departmentId && !c.is_deleted);
  const [classId, setClassId] = useState(
    initialDraft?.classId || filteredClasses[0]?.id || classes[0]?.id || 'cls-hifz-a',
  );

  const [photoFilename, setPhotoFilename] = useState(initialDraft?.photoFilename ?? '');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialDraft?.paymentMethod ?? 'bkash',
  );
  const [transactionId, setTransactionId] = useState(initialDraft?.transactionId ?? '');

  const [draftSavedLocal, setDraftSavedLocal] = useState<boolean>(() =>
    Boolean(initialDraft && hasDraftContent(initialDraft)),
  );
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AdmissionField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedApp, setSubmittedApp] = useState<AdmissionApplication | null>(null);

  useEffect(() => {
    if (filteredClasses.length > 0 && !filteredClasses.some((c) => c.id === classId)) {
      setClassId(filteredClasses[0].id);
    }
  }, [departmentId, filteredClasses, classId]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  // Auto-save form draft to localStorage
  useEffect(() => {
    if (submittedApp) return;
    const draftPayload: AdmissionDraft = {
      step,
      branchId,
      studentNameBn,
      studentNameEn,
      dob,
      gender,
      previousInstitution,
      isBoarding,
      guardianNameBn,
      guardianRelation,
      guardianPhone,
      guardianAddressBn,
      departmentId,
      classId,
      photoFilename,
      paymentMethod,
      transactionId,
      savedAt: new Date().toISOString(),
    };
    if (!hasDraftContent(draftPayload)) {
      return;
    }
    try {
      window.localStorage.setItem(ADMISSION_DRAFT_KEY, JSON.stringify(draftPayload));
      setDraftSavedLocal(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    submittedApp,
    step,
    branchId,
    studentNameBn,
    studentNameEn,
    dob,
    gender,
    previousInstitution,
    isBoarding,
    guardianNameBn,
    guardianRelation,
    guardianPhone,
    guardianAddressBn,
    departmentId,
    classId,
    photoFilename,
    paymentMethod,
    transactionId,
  ]);

  const clearFieldError = (field: AdmissionField) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setFormError(null);
  };

  const resetFormState = () => {
    clearAdmissionDraftStorage();
    setDraftSavedLocal(false);
    setStep(1);
    setStudentNameBn('');
    setStudentNameEn('');
    setDob('2015-01-15');
    setGender('male');
    setPreviousInstitution('');
    setIsBoarding(true);
    setGuardianNameBn('');
    setGuardianRelation(lang === 'bn' ? 'পিতা' : 'Father');
    setGuardianPhone('');
    setGuardianAddressBn('');
    setPhotoFilename('');
    setPaymentMethod('bkash');
    setTransactionId('');
    setFieldErrors({});
    setFormError(null);
    if (photoPreviewUrl) {
      URL.revokeObjectURL(photoPreviewUrl);
      setPhotoPreviewUrl(null);
    }
  };

  const admissionFee = feeHeads.find((f) => f.code === 'ADM')?.default_amount_bdt ?? 500;
  const applicationFee = Math.min(admissionFee, 500);
  const hijriNow = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianNow = formatGregorianDate(lang);

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    clearFieldError('photo');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFieldErrors((prev) => ({
        ...prev,
        photo:
          lang === 'bn'
            ? 'শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করুন।'
            : 'Only JPG, PNG, or WebP images are allowed.',
      }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFieldErrors((prev) => ({
        ...prev,
        photo:
          lang === 'bn'
            ? 'ছবির আকার সর্বোচ্চ ২ এমবি হতে পারবে।'
            : 'Photo must be 2 MB or smaller.',
      }));
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFilename(file.name.slice(0, 120));
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const collectStepErrors = (targetStep: number): Partial<Record<AdmissionField, string>> => {
    const errs: Partial<Record<AdmissionField, string>> = {};
    if (targetStep === 1) {
      if (studentNameBn.trim().length < 2) {
        errs.studentNameBn =
          lang === 'bn'
            ? 'ছাত্রের বাংলা নাম কমপক্ষে ২ অক্ষরে লিখুন।'
            : 'Enter student name in Bangla (min 2 chars).';
      }
      if (studentNameEn.trim().length < 2) {
        errs.studentNameEn =
          lang === 'bn'
            ? 'ছাত্রের ইংরেজি নাম কমপক্ষে ২ অক্ষরে লিখুন।'
            : 'Enter student name in English (min 2 chars).';
      }
      if (!dob) {
        errs.dob =
          lang === 'bn' ? 'জন্ম তারিখ নির্বাচন করুন।' : 'Please select date of birth.';
      }
    }
    if (targetStep === 2) {
      if (guardianNameBn.trim().length < 2) {
        errs.guardianNameBn =
          lang === 'bn' ? 'অভিভাবকের পূর্ণ নাম লিখুন।' : 'Please enter guardian name.';
      }
      const digitsOnly = guardianPhone.replace(/[^\d]/g, '');
      if (digitsOnly.length < 10 || digitsOnly.length > 15) {
        errs.guardianPhone =
          lang === 'bn'
            ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
            : 'Please enter a valid mobile number (e.g. 017XXXXXXXX).';
      }
      if (guardianAddressBn.trim().length < 3) {
        errs.guardianAddressBn =
          lang === 'bn'
            ? 'বর্তমান ঠিকানা (গ্রাম/মহল্লা, থানা, জেলা) লিখুন।'
            : 'Please enter current address.';
      }
    }
    if (targetStep === 4) {
      if (transactionId.trim().length < 4) {
        errs.transactionId =
          lang === 'bn'
            ? 'বিকাশ/নগদ/ব্যাংক ট্রানজেকশন আইডি (TrxID) লিখুন।'
            : 'Please enter payment Transaction ID (TrxID).';
      }
    }
    return errs;
  };

  const validateStep = (targetStep: number): boolean => {
    const errs = collectStepErrors(targetStep);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (targetStep === 1) {
        delete next.studentNameBn;
        delete next.studentNameEn;
        delete next.dob;
      } else if (targetStep === 2) {
        delete next.guardianNameBn;
        delete next.guardianPhone;
        delete next.guardianAddressBn;
      } else if (targetStep === 4) {
        delete next.transactionId;
      }
      return { ...next, ...errs };
    });
    if (Object.keys(errs).length > 0) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে চিহ্নিত ঘরগুলো সঠিকভাবে পূরণ করুন।'
          : 'Please fix the highlighted fields before continuing.',
      );
      return false;
    }
    setFormError(null);
    return true;
  };

  const handleNext = () => {
    if (validateStep(step)) setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async () => {
    const step1Errs = collectStepErrors(1);
    const step2Errs = collectStepErrors(2);
    const step4Errs = collectStepErrors(4);
    const allErrs = { ...step1Errs, ...step2Errs, ...step4Errs };
    if (Object.keys(allErrs).length > 0) {
      setFieldErrors(allErrs);
      if (Object.keys(step1Errs).length > 0) setStep(1);
      else if (Object.keys(step2Errs).length > 0) setStep(2);
      else setStep(4);
      setFormError(
        lang === 'bn'
          ? 'আবেদন জমা দেওয়ার আগে চিহ্নিত ঘরগুলো সঠিকভাবে পূরণ করুন।'
          : 'Please correct the highlighted fields before submitting.',
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const nowIso = new Date().toISOString();
      const rand = Math.floor(1000 + Math.random() * 9000);
      const trackingId = `DUB-ADM-${new Date().getFullYear().toString().slice(-2)}${rand}`;
      const app: AdmissionApplication = {
        id: `adm-${Date.now()}-${rand}`,
        tracking_id: trackingId,
        branch_id: branchId,
        department_id: departmentId,
        class_marhala_id: classId,
        student_name_bn: studentNameBn.trim().slice(0, 160),
        student_name_en: studentNameEn.trim().slice(0, 160),
        date_of_birth: dob,
        gender,
        previous_institution: previousInstitution.trim().slice(0, 200) || undefined,
        is_boarding: isBoarding,
        guardian_name_bn: guardianNameBn.trim().slice(0, 160),
        guardian_relation: guardianRelation.trim().slice(0, 64) || 'পিতা',
        guardian_phone: guardianPhone.trim().slice(0, 32),
        guardian_address_bn: guardianAddressBn.trim().slice(0, 300),
        photo_filename: photoFilename || undefined,
        payment_method: paymentMethod,
        transaction_id: transactionId.trim().toUpperCase().slice(0, 80),
        fee_amount_bdt: applicationFee,
        status: 'pending',
        hijri_date_label: hijriNow,
        gregorian_year: String(new Date().getFullYear()),
        is_deleted: false,
        created_at: nowIso,
      };
      await onSubmitAdmission(app);
      clearAdmissionDraftStorage();
      setDraftSavedLocal(false);
      setSubmittedApp(app);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'আবেদন জমা দেওয়া যায়নি। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
            : 'Failed to submit application.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedApp) {
    const dept = departments.find((d) => d.id === submittedApp.department_id);
    const cls = classes.find((c) => c.id === submittedApp.class_marhala_id);
    const branch = branches.find((b) => b.id === submittedApp.branch_id);
    const shareMessage =
      lang === 'bn'
        ? `জামিয়া দারুল উলূম বাংলাদেশ — অনলাইন ভর্তি আবেদন স্লিপ\nট্র্যাকিং আইডি: ${submittedApp.tracking_id}\nছাত্র: ${submittedApp.student_name_bn}\nবিভাগ: ${dept?.name_bn ?? '—'}\nতারিখ: ${submittedApp.hijri_date_label} / ${gregorianNow}\nস্ট্যাটাস: পেন্ডিং (যাচাইয়ের অপেক্ষায়)`
        : `Jamia Darul Ulum Bangladesh — Online Admission Slip\nTracking ID: ${submittedApp.tracking_id}\nStudent: ${submittedApp.student_name_en}\nDepartment: ${dept?.name_en ?? '—'}\nDate: ${submittedApp.hijri_date_label} / ${gregorianNow}\nStatus: Pending Verification`;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-5">
        <div className="no-print print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#0F5C43]">
            <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-bold text-[#111C18]">
                {lang === 'bn' ? 'ভর্তি আবেদন সফলভাবে জমা হয়েছে' : 'Application Submitted Successfully'}
              </h1>
              <p className="text-xs text-[#4B6159]">
                {lang === 'bn'
                  ? 'স্ট্যাটাস: পেন্ডিং (অফিস যাচাইয়ের অপেক্ষায়)'
                  : 'Status: Pending Office Verification'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedApp(null);
              resetFormState();
            }}
            className="min-h-[48px] px-4 py-2.5 text-sm font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F2F5F4] rounded-lg transition-colors whitespace-nowrap"
          >
            {lang === 'bn' ? 'নতুন আবেদন' : 'New Application'}
          </button>
        </div>

        <SlipActions
          lang={lang}
          idValue={submittedApp.tracking_id}
          idLabelBn="ট্র্যাকিং আইডি"
          idLabelEn="Tracking ID"
          shareMessage={shareMessage}
        />

        {/* Printable Tracking ID Slip */}
        <article className="print-area print-area-a4 bg-white border border-[#DCE3DF] print:border-[#111C18] print:rounded-none rounded-xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#DCE3DF]">
            <div>
              <h2 className="text-xl font-bold text-[#0F5C43]">
                {lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}
              </h2>
              <p className="text-xs text-[#4B6159] mt-0.5">
                {lang === 'bn' ? branch?.address_bn : branch?.address_en} · {branch?.phone}
              </p>
              <p className="mt-2 text-sm font-semibold text-[#111C18]">
                {lang === 'bn' ? 'অনলাইন ভর্তি আবেদন ট্র্যাকিং স্লিপ' : 'Online Admission Tracking Slip'}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs text-[#4B6159] tabular-nums">
              <p className="font-mono text-base font-bold text-[#111C18]">{submittedApp.tracking_id}</p>
              <p className="mt-1">{submittedApp.hijri_date_label}</p>
              <p>{gregorianNow}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
            <dl className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাত্রের নাম (বাংলা)' : 'Student Name (BN)'}</dt>
                <dd className="font-semibold text-[#111C18]">{submittedApp.student_name_bn}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাত্রের নাম (ইংরেজি)' : 'Student Name (EN)'}</dt>
                <dd className="font-medium text-[#111C18]">{submittedApp.student_name_en}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'বিভাগ' : 'Department'}</dt>
                <dd className="font-medium text-[#111C18]">{lang === 'bn' ? dept?.name_bn : dept?.name_en}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'শ্রেণি / মারহালা' : 'Class / Marhala'}</dt>
                <dd className="font-medium text-[#111C18]">{lang === 'bn' ? cls?.name_bn : cls?.name_en}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'অভিভাবক ও ফোন' : 'Guardian & Phone'}</dt>
                <dd className="font-medium text-[#111C18]">
                  {submittedApp.guardian_name_bn} ({submittedApp.guardian_relation})
                  <span className="block font-mono text-xs text-[#4B6159]">{submittedApp.guardian_phone}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'আবাসিক অবস্থা' : 'Residency'}</dt>
                <dd className="font-medium text-[#111C18]">
                  {submittedApp.is_boarding
                    ? lang === 'bn' ? 'আবাসিক (বোর্ডিং)' : 'Residential (Boarding)'
                    : lang === 'bn' ? 'অনাবাসিক' : 'Non-Residential'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'পেমেন্ট তথ্য' : 'Payment Reference'}</dt>
                <dd className="font-mono text-xs text-[#111C18]">
                  {submittedApp.payment_method.toUpperCase()} · {submittedApp.transaction_id} · {formatBdt(submittedApp.fee_amount_bdt, lang)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'আবেদনের অবস্থা' : 'Status'}</dt>
                <dd className="font-semibold text-[#9A5B13]">
                  {lang === 'bn' ? 'পেন্ডিং (যাচাইয়ের অপেক্ষায়)' : 'Pending Verification'}
                </dd>
              </div>
            </dl>

            <div className="sm:col-span-4 flex flex-col items-center gap-4">
              {photoPreviewUrl && (
                <img
                  src={photoPreviewUrl}
                  alt={submittedApp.student_name_en}
                  className="w-24 h-28 object-cover rounded-lg border border-[#DCE3DF]"
                />
              )}
              <div className="p-2.5 bg-white border border-[#DCE3DF] rounded-lg">
                <QRCodeSVG value={`DARUL-ULUM-ADM:${submittedApp.tracking_id}:${submittedApp.transaction_id}`} size={92} />
              </div>
              <p className="text-[11px] font-mono text-[#5B7068] text-center">
                {lang === 'bn' ? 'ভর্তি পরীক্ষার দিন এই স্লিপটি সঙ্গে আনুন' : 'Bring this slip on admission test day'}
              </p>
            </div>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div>
        <p className="text-xs font-medium text-[#0F5C43]">
          {lang === 'bn' ? `শিক্ষাবর্ষ ২০২৬ / ১৪৪৭–১৪৪৮ হিজরি · ${hijriNow}` : `Session 2026 / 1447–1448 AH · ${hijriNow}`}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-[#111C18]">
          {lang === 'bn' ? 'অনলাইন ভর্তি আবেদন ফরম' : 'Online Admission Application'}
        </h1>
        <p className="mt-1.5 text-sm text-[#4B6159]">
          {lang === 'bn'
            ? 'চারটি সহজ ধাপে আবেদন সম্পন্ন করুন এবং তাৎক্ষণিক প্রিন্টযোগ্য ট্র্যাকিং আইডি স্লিপ সংগ্রহ করুন।'
            : 'Complete the four-step form below to receive an instant printable Tracking ID slip.'}
        </p>
      </div>

      {/* Offline / Draft Saved Banner */}
      <NetworkStatusBanner
        lang={lang}
        draftNotice={
          draftSavedLocal
            ? lang === 'bn'
              ? 'আপনার আবেদনের খসড়া ব্রাউজারে স্বয়ংক্রিয়ভাবে সংরক্ষিত হচ্ছে।'
              : 'Your application draft is automatically saved locally.'
            : null
        }
        onClearDraft={draftSavedLocal ? resetFormState : undefined}
      />

      {/* Stepper */}
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <li key={s.id} className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (s.id < step || validateStep(step)) setStep(s.id);
                }}
                className={`w-full min-h-[48px] text-left pt-2.5 border-t-2 transition-colors ${
                  active
                    ? 'border-[#0F5C43] text-[#0F5C43]'
                    : completed
                      ? 'border-[#0F5C43]/60 text-[#111C18]'
                      : 'border-[#DCE3DF] text-[#6B7F77]'
                }`}
              >
                <span className="text-[11px] font-mono tabular-nums block">0{s.id}</span>
                <span className="text-xs font-medium truncate block">{lang === 'bn' ? s.bn : s.en}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Form Card */}
      <div className="bg-white border border-[#DCE3DF] rounded-xl p-5 sm:p-8 space-y-6">
        {formError && (
          <div className="p-3.5 text-sm text-[#8F2A24] bg-[#FDF2F2] border border-[#F2CACA] rounded-lg" role="alert">
            {formError}
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-branch">
                {lang === 'bn' ? 'ক্যাম্পাস / শাখা' : 'Campus / Branch'}
              </label>
              <select
                id="adm-branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className={`${INPUT_BASE} border-[#CBD5D0]`}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'bn' ? b.name_bn : b.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-name-bn">
                {lang === 'bn' ? 'ছাত্রের নাম (বাংলায়) *' : 'Student Name (Bangla) *'}
              </label>
              <input
                id="adm-name-bn"
                type="text"
                value={studentNameBn}
                aria-invalid={Boolean(fieldErrors.studentNameBn)}
                onChange={(e) => {
                  setStudentNameBn(e.target.value);
                  clearFieldError('studentNameBn');
                }}
                placeholder="যেমন: মুহাম্মদ ইউসুফ"
                className={`${INPUT_BASE} ${fieldErrors.studentNameBn ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.studentNameBn && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.studentNameBn}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-name-en">
                {lang === 'bn' ? 'ছাত্রের নাম (ইংরেজিতে) *' : 'Student Name (English) *'}
              </label>
              <input
                id="adm-name-en"
                type="text"
                value={studentNameEn}
                aria-invalid={Boolean(fieldErrors.studentNameEn)}
                onChange={(e) => {
                  setStudentNameEn(e.target.value);
                  clearFieldError('studentNameEn');
                }}
                placeholder="e.g. Muhammad Yusuf"
                className={`${INPUT_BASE} ${fieldErrors.studentNameEn ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.studentNameEn && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.studentNameEn}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-dob">
                {lang === 'bn' ? 'জন্ম তারিখ *' : 'Date of Birth *'}
              </label>
              <input
                id="adm-dob"
                type="date"
                value={dob}
                aria-invalid={Boolean(fieldErrors.dob)}
                onChange={(e) => {
                  setDob(e.target.value);
                  clearFieldError('dob');
                }}
                className={`${INPUT_BASE} ${fieldErrors.dob ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.dob && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.dob}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-gender">
                {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
              </label>
              <select
                id="adm-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                className={`${INPUT_BASE} border-[#CBD5D0]`}
              >
                <option value="male">{lang === 'bn' ? 'ছাত্র (পুরুষ)' : 'Male'}</option>
                <option value="female">{lang === 'bn' ? 'ছাত্রী (মহিলা)' : 'Female'}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-prev">
                {lang === 'bn' ? 'পূর্ববর্তী প্রতিষ্ঠান (ঐচ্ছিক)' : 'Previous Institution (Optional)'}
              </label>
              <input
                id="adm-prev"
                type="text"
                value={previousInstitution}
                onChange={(e) => setPreviousInstitution(e.target.value)}
                placeholder={lang === 'bn' ? 'পূর্বের মাদরাসা বা স্কুলের নাম' : 'Previous madrasa or school'}
                className={`${INPUT_BASE} border-[#CBD5D0]`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-3 min-h-[48px] text-sm sm:text-base text-[#111C18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBoarding}
                  onChange={(e) => setIsBoarding(e.target.checked)}
                  className="w-5 h-5 accent-[#0F5C43]"
                />
                <span>{lang === 'bn' ? 'আবাসিক / বোর্ডিং সুবিধার আবেদন করছি' : 'Requesting residential / hostel boarding'}</span>
              </label>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-grd-name">
                {lang === 'bn' ? 'অভিভাবকের নাম *' : 'Guardian Name *'}
              </label>
              <input
                id="adm-grd-name"
                type="text"
                value={guardianNameBn}
                aria-invalid={Boolean(fieldErrors.guardianNameBn)}
                onChange={(e) => {
                  setGuardianNameBn(e.target.value);
                  clearFieldError('guardianNameBn');
                }}
                placeholder={lang === 'bn' ? 'পিতা / মাতা / অভিভাবকের নাম' : 'Father / mother / guardian'}
                className={`${INPUT_BASE} ${fieldErrors.guardianNameBn ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.guardianNameBn && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.guardianNameBn}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-grd-rel">
                {lang === 'bn' ? 'সম্পর্ক' : 'Relation'}
              </label>
              <input
                id="adm-grd-rel"
                type="text"
                value={guardianRelation}
                onChange={(e) => setGuardianRelation(e.target.value)}
                className={`${INPUT_BASE} border-[#CBD5D0]`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-grd-phone">
                {lang === 'bn' ? 'মোবাইল নম্বর (SMS ও যোগাযোগের জন্য) *' : 'Mobile Number (for SMS & updates) *'}
              </label>
              <input
                id="adm-grd-phone"
                type="tel"
                inputMode="tel"
                value={guardianPhone}
                aria-invalid={Boolean(fieldErrors.guardianPhone)}
                onChange={(e) => {
                  setGuardianPhone(e.target.value);
                  clearFieldError('guardianPhone');
                }}
                placeholder="017XXXXXXXX"
                className={`${INPUT_BASE} font-mono tabular-nums ${fieldErrors.guardianPhone ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.guardianPhone && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.guardianPhone}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-grd-addr">
                {lang === 'bn' ? 'বর্তমান ঠিকানা *' : 'Current Address *'}
              </label>
              <textarea
                id="adm-grd-addr"
                rows={3}
                value={guardianAddressBn}
                aria-invalid={Boolean(fieldErrors.guardianAddressBn)}
                onChange={(e) => {
                  setGuardianAddressBn(e.target.value);
                  clearFieldError('guardianAddressBn');
                }}
                placeholder={lang === 'bn' ? 'গ্রাম/মহল্লা, থানা, জেলা' : 'Area, Thana, District'}
                className={`${INPUT_BASE} min-h-[96px] ${fieldErrors.guardianAddressBn ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
              />
              {fieldErrors.guardianAddressBn && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                  {fieldErrors.guardianAddressBn}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-dept">
                  {lang === 'bn' ? 'বিভাগ নির্বাচন করুন' : 'Select Department'}
                </label>
                <select
                  id="adm-dept"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className={`${INPUT_BASE} border-[#CBD5D0]`}
                >
                  {departments.filter((d) => !d.is_deleted).map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === 'bn' ? d.name_bn : d.name_en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-class">
                  {lang === 'bn' ? 'শ্রেণি / মারহালা' : 'Class / Marhala'}
                </label>
                <select
                  id="adm-class"
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className={`${INPUT_BASE} border-[#CBD5D0]`}
                >
                  {(filteredClasses.length > 0 ? filteredClasses : classes).map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'bn' ? c.name_bn : c.name_en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border border-dashed border-[#B7C7C0] rounded-xl p-5 bg-[#F8FAF9]">
              <p className="text-sm font-medium text-[#374B44] mb-2">
                {lang === 'bn' ? 'ছাত্রের পাসপোর্ট সাইজ ছবি (JPG/PNG, সর্বোচ্চ ২ এমবি)' : 'Student Passport Photo (JPG/PNG, max 2 MB)'}
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {photoPreviewUrl && (
                  <img
                    src={photoPreviewUrl}
                    alt="Applicant preview"
                    className="w-20 h-24 object-cover rounded-lg border border-[#DCE3DF] shrink-0"
                  />
                )}
                <div className="space-y-2">
                  <label className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 text-sm font-semibold text-[#0F5C43] bg-white border border-[#0F5C43]/30 hover:bg-[#F0F7F4] rounded-lg cursor-pointer transition-colors">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'bn' ? 'ছবি নির্বাচন করুন' : 'Choose Photo'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="sr-only" />
                  </label>
                  {fieldErrors.photo && (
                    <p role="alert" className="text-xs font-medium text-[#9B2226]">
                      {fieldErrors.photo}
                    </p>
                  )}
                  {photoFilename && (
                    <p className="text-xs text-[#4B6159] font-mono truncate max-w-xs">{photoFilename}</p>
                  )}
                  <p className="text-xs text-[#5B7068]">
                    {lang === 'bn'
                      ? 'দ্রুত লোডের জন্য ছবিটি আপনার প্রিন্টেবল ট্র্যাকিং স্লিপে দেখানো হবে; ডেটাবেসে ফাইলের নাম সংরক্ষিত থাকে।'
                      : 'For fast 3G/4G loading, the photo renders directly on your printable slip while only its reference name is saved.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div className="p-4 bg-[#F4F8F6] border border-[#D4E0DA] rounded-xl text-sm">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-[#111C18]">
                  {lang === 'bn' ? 'আবেদন ফরম ফি' : 'Application Form Fee'}
                </span>
                <span className="text-lg font-bold font-mono tabular-nums text-[#0F5C43]">
                  {formatBdt(applicationFee, lang)}
                </span>
              </div>
              <p className="mt-2 text-xs text-[#4B6159] leading-relaxed">
                bKash: <strong className="font-mono">{PUBLIC_PAYMENT_CHANNELS.bkash.number}</strong> · Nagad:{' '}
                <strong className="font-mono">{PUBLIC_PAYMENT_CHANNELS.nagad.number}</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-method">
                  {lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Channel'}
                </label>
                <select
                  id="adm-method"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className={`${INPUT_BASE} border-[#CBD5D0]`}
                >
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="bank">{lang === 'bn' ? 'ব্যাংক ডিপোজিট' : 'Bank Deposit'}</option>
                  <option value="cash">{lang === 'bn' ? 'অফিসে নগদ (টোকেন)' : 'Cash at Office'}</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#374B44] mb-1.5" htmlFor="adm-trx">
                  {lang === 'bn' ? 'ট্রানজেকশন আইডি (TrxID) *' : 'Transaction ID (TrxID) *'}
                </label>
                <input
                  id="adm-trx"
                  type="text"
                  inputMode={paymentMethod === 'bkash' || paymentMethod === 'nagad' ? 'tel' : 'text'}
                  value={transactionId}
                  aria-invalid={Boolean(fieldErrors.transactionId)}
                  onChange={(e) => {
                    setTransactionId(e.target.value);
                    clearFieldError('transactionId');
                  }}
                  placeholder="e.g. BKS8K29LQM"
                  className={`${INPUT_BASE} font-mono uppercase ${fieldErrors.transactionId ? 'border-[#C84B4B]' : 'border-[#CBD5D0]'}`}
                />
                {fieldErrors.transactionId && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                    {fieldErrors.transactionId}
                  </p>
                )}
              </div>
            </div>

            <dl className="pt-4 border-t border-[#E5ECE9] grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'ছাত্র' : 'Student'}</dt>
                <dd className="font-medium text-[#111C18]">{studentNameBn || '—'} ({studentNameEn || '—'})</dd>
              </div>
              <div>
                <dt className="text-xs text-[#5B7068]">{lang === 'bn' ? 'অভিভাবক ফোন' : 'Guardian Phone'}</dt>
                <dd className="font-mono text-[#111C18]">{guardianPhone || '—'}</dd>
              </div>
            </dl>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="pt-5 border-t border-[#E5ECE9] flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 text-sm font-medium text-[#111C18] border border-[#DCE3DF] hover:bg-[#F2F5F4] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'bn' ? 'পূর্ববর্তী' : 'Back'}</span>
            </button>
          ) : (
            <span />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
            >
              <span>{lang === 'bn' ? 'পরবর্তী ধাপ' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
            >
              <span>
                {submitting
                  ? lang === 'bn' ? 'জমা হচ্ছে...' : 'Submitting...'
                  : lang === 'bn' ? 'আবেদন জমা দিন' : 'Submit Application'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
