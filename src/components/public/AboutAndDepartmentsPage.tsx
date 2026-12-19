import { ArrowRight } from 'lucide-react';
import { formatBdt } from '../../lib/i18n.ts';
import { AFFILIATIONS, INSTITUTION_HISTORY, PUBLIC_IMAGES, SHURA_COMMITTEE } from '../../lib/publicContent.ts';
import type { ClassMarhala, Department, FeeHead, Language } from '../../types/mms.ts';
import type { PublicRoute } from './PublicLayout.tsx';

interface AboutPageProps {
  lang: Language;
  onNavigate: (route: PublicRoute) => void;
}

export function AboutPage({ lang, onNavigate }: AboutPageProps) {
  const history = INSTITUTION_HISTORY[lang];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      {/* Header */}
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-[#0F5C43]">
          {lang === 'bn' ? `আমাদের পরিচিতি · ${history.foundedYear}` : `About Us · ${history.foundedYear}`}
        </p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-[#111C18] [text-wrap:balance]">
          {lang === 'bn' ? 'ইতিহাস, শূরা কমিটি ও বোর্ড স্বীকৃতি' : 'Heritage, Shura Committee & Affiliations'}
        </h1>
      </div>

      {/* History + Heritage Photo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl font-bold text-[#111C18]">
            {lang === 'bn' ? 'প্রতিষ্ঠানের ইতিহাস' : 'Institutional History'}
          </h2>
          {history.paragraphs.map((p, idx) => (
            <p key={idx} className="text-[15px] leading-[1.8] text-[#2F443C]">
              {p}
            </p>
          ))}
        </div>
        <div className="lg:col-span-5">
          <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
            <img
              src={PUBLIC_IMAGES.kitabLibrary}
              alt={lang === 'bn' ? 'মাদরাসার দারুল কিতাব ও পাঠাগার' : 'Madrasa seminary library'}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover"
            />
            <p className="p-4 text-xs text-[#5B7068]">
              {lang === 'bn'
                ? 'কেন্দ্রীয় কুতুবখানা ও গবেষণা পাঠাগার — আরবি, উর্দু ও বাংলা ১২,০০০+ কিতাবের সংগ্রহ।'
                : 'Central Kutubkhana & Research Library — over 12,000 volumes in Arabic, Urdu, and Bangla.'}
            </p>
          </div>
        </div>
      </section>

      {/* Affiliation Badges (clean editorial hairline tiles — no pill clutter) */}
      <section>
        <h2 className="text-xl font-bold text-[#111C18] mb-5">
          {lang === 'bn' ? 'শিক্ষা বোর্ড স্বীকৃতি ও নিবন্ধন' : 'Board Affiliations & Accreditation'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {AFFILIATIONS.map((aff) => (
            <div key={aff.code} className="bg-white border border-[#DCE3DF] rounded-xl p-5">
              <p className="text-xs font-mono font-semibold text-[#0F5C43] tabular-nums">{aff.code}</p>
              <h3 className="mt-2 text-base font-semibold text-[#111C18] leading-snug">
                {lang === 'bn' ? aff.name_bn : aff.name_en}
              </h3>
              <p className="mt-1.5 text-xs text-[#5B7068]">
                {lang === 'bn' ? aff.type_bn : aff.type_en}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Majlis-e-Shura / Committee Table */}
      <section>
        <h2 className="text-xl font-bold text-[#111C18] mb-5">
          {lang === 'bn' ? 'মজলিসে শূরা ও পরিচালনা কমিটি' : 'Majlis-e-Shura & Governing Committee'}
        </h2>
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3DF] bg-[#F4F7F6] text-xs font-semibold text-[#4B6159]">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">{lang === 'bn' ? 'নাম' : 'Name'}</th>
                  <th className="px-4 py-3">{lang === 'bn' ? 'পদবী' : 'Role'}</th>
                  <th className="px-4 py-3">{lang === 'bn' ? 'দায়িত্ব / পরিচয়' : 'Affiliation'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFEC] text-sm">
                {SHURA_COMMITTEE.map((member, idx) => (
                  <tr key={member.id} className="hover:bg-[#F9FBFA]">
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#5B7068]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#111C18]">
                      {lang === 'bn' ? member.name_bn : member.name_en}
                    </td>
                    <td className="px-4 py-3.5 text-[#0F5C43]">
                      {lang === 'bn' ? member.role_bn : member.role_en}
                    </td>
                    <td className="px-4 py-3.5 text-[#4B6159]">
                      {lang === 'bn' ? member.affiliation_bn : member.affiliation_en}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/departments')}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
        >
          <span>{lang === 'bn' ? 'বিভাগসমূহ ও ফি দেখুন' : 'Explore Departments & Fees'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface DepartmentsPageProps {
  lang: Language;
  departments: Department[];
  classes: ClassMarhala[];
  feeHeads: FeeHead[];
  onNavigate: (route: PublicRoute) => void;
}

export function DepartmentsPage({
  lang,
  departments,
  classes,
  feeHeads,
  onNavigate,
}: DepartmentsPageProps) {
  const admissionFee = feeHeads.find((f) => f.code === 'ADM')?.default_amount_bdt ?? 3500;
  const tuitionFee = feeHeads.find((f) => f.code === 'TUI')?.default_amount_bdt ?? 1200;
  const boardingFee = feeHeads.find((f) => f.code === 'BRD')?.default_amount_bdt ?? 3200;
  const examFee = feeHeads.find((f) => f.code === 'EXM')?.default_amount_bdt ?? 500;

  const getDeptImage = (code: string): string | null => {
    if (code === 'HIFZ' || code === 'NAZERA') return PUBLIC_IMAGES.hifzQuran;
    if (code === 'KITAB') return PUBLIC_IMAGES.kitabLibrary;
    return null;
  };

  const getDeptDescription = (code: string): string => {
    if (lang === 'bn') {
      switch (code) {
        case 'HIFZ':
          return 'তাজবীদ, মাখরাজ ও দৈনিক সবক-সাতসবক-মঞ্জিল পদ্ধতির মাধ্যমে অভিজ্ঞ হাফেজদের তত্ত্বাবধানে পূর্ণ কুরআন হিফজ।';
        case 'NAZERA':
          return 'কায়দা, আমপারা ও শুদ্ধভাবে কুরআন তিলাওয়াত শিক্ষার পাশাপাশি মৌলিক মাসআলা, দোয়া ও আদব।';
        case 'KITAB':
          return 'বেফাকুল মাদারিস ও আল-হাইআতুল উলয়ার সিলেবাসে ইবতেদাইয়্যাহ থেকে দাওরায়ে হাদিস (তাকমীল) পর্যন্ত।';
        case 'QIRAAT':
          return 'ইলমুল কিরাআত ও উচ্চতর তাজবীদ চর্চা — আসাতীয ও হিফজ সম্পন্ন ছাত্রদের জন্য বিশেষ প্রশিক্ষণ।';
        default:
          return 'বাংলাদেশ মাদরাসা শিক্ষা বোর্ডের (BMEB) অধীনে ইবতেদায়ী ১ম শ্রেণি থেকে দাখিল ও আলিম (বিজ্ঞান/মানবিক)।';
      }
    }
    switch (code) {
      case 'HIFZ':
        return 'Structured Quran memorization with daily sabaq, sabaq para, and manzil tracking under experienced Huffaz.';
      case 'NAZERA':
        return 'Foundational Qaida, Ampara, and fluent recitation alongside essential daily duas and etiquette.';
      case 'KITAB':
        return 'Classical Islamic sciences following Befaq and Al-Haiatul Ulya from Ibtidaiyyah to Dawra-e-Hadith (Takmil).';
      case 'QIRAAT':
        return 'Specialized Qiraat and advanced Tajweed training for Huffaz and aspiring reciters.';
      default:
        return 'National BMEB Alia curriculum from Class 1 through Dakhil and Alim (SSC/HSC equivalent).';
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0F5C43]">
            {lang === 'bn' ? 'একাডেমিক বিভাগসমূহ' : 'Academic Programs'}
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold text-[#111C18]">
            {lang === 'bn' ? 'বিভাগ ও আনুমানিক ফি বিবরণী' : 'Departments & Fee Summary'}
          </h1>
          <p className="mt-2 text-sm text-[#4B6159] leading-relaxed">
            {lang === 'bn'
              ? 'কওমি/বেফাক এবং আলিয়া (BMEB) উভয় ধারার শ্রেণি ও মারহালাসমূহ এবং অসচ্ছল ছাত্রদের জন্য লিল্লাহ বোর্ডিং বৃত্তির সুবিধা।'
              : 'Dual-track Qawmi/Befaq and Alia/BMEB programs with Lillah Boarding scholarships available for deserving students.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/admission')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <span>{lang === 'bn' ? 'ভর্তি আবেদন করুন' : 'Apply for Admission'}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Department Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {departments.filter((d) => !d.is_deleted).map((dept) => {
          const deptClasses = classes.filter((c) => c.department_id === dept.id && !c.is_deleted);
          const imgSrc = getDeptImage(dept.code);
          const hasBoarding = dept.code !== 'ALIA';

          return (
            <article key={dept.id} className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden flex flex-col">
              {imgSrc && (
                <div className="aspect-[16/9] bg-[#E9EFEC] overflow-hidden">
                  <img
                    src={imgSrc}
                    alt={lang === 'bn' ? dept.name_bn : dept.name_en}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#5B7068] font-medium">
                    <span className="font-mono text-[#0F5C43]">{dept.code}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>
                      {dept.curriculum === 'qawmi'
                        ? lang === 'bn' ? 'কওমি / বেফাক' : 'Qawmi / Befaq'
                        : dept.curriculum === 'alia'
                          ? lang === 'bn' ? 'আলিয়া / BMEB' : 'Alia / BMEB'
                          : lang === 'bn' ? 'উভয় ধারা' : 'Dual Track'}
                    </span>
                  </p>
                  <h2 className="mt-1.5 text-xl font-bold text-[#111C18]">
                    {lang === 'bn' ? dept.name_bn : dept.name_en}
                  </h2>
                  <p className="mt-2 text-sm text-[#4B6159] leading-relaxed">
                    {getDeptDescription(dept.code)}
                  </p>

                  {deptClasses.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-[#EDF2EF]">
                      <p className="text-xs font-medium text-[#5B7068] mb-1.5">
                        {lang === 'bn' ? 'অন্তর্ভুক্ত শ্রেণি / মারহালা:' : 'Classes / Marhalas:'}
                      </p>
                      <p className="text-xs text-[#2F443C] leading-relaxed">
                        {deptClasses.map((c) => (lang === 'bn' ? c.name_bn : c.name_en)).join(' · ')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Fee summary strip */}
                <dl className="mt-5 pt-4 border-t border-[#DCE3DF] grid grid-cols-3 gap-3 text-xs tabular-nums">
                  <div>
                    <dt className="text-[#5B7068]">{lang === 'bn' ? 'ভর্তি ফি' : 'Admission'}</dt>
                    <dd className="mt-0.5 text-sm font-semibold font-mono text-[#111C18]">
                      {formatBdt(admissionFee, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5B7068]">{lang === 'bn' ? 'মাসিক বেতন' : 'Tuition/mo'}</dt>
                    <dd className="mt-0.5 text-sm font-semibold font-mono text-[#111C18]">
                      {formatBdt(tuitionFee, lang)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5B7068]">
                      {hasBoarding
                        ? lang === 'bn' ? 'বোর্ডিং/মাস' : 'Boarding/mo'
                        : lang === 'bn' ? 'পরীক্ষা ফি' : 'Exam Fee'}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold font-mono text-[#0F5C43]">
                      {formatBdt(hasBoarding ? boardingFee : examFee, lang)}
                    </dd>
                  </div>
                </dl>
              </div>
            </article>
          );
        })}
      </div>

      {/* Full Fee Table */}
      <section>
        <h2 className="text-xl font-bold text-[#111C18] mb-4">
          {lang === 'bn' ? 'ফি খাত সারসংক্ষেপ (BDT ৳)' : 'Standard Fee Schedule (BDT ৳)'}
        </h2>
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3DF] bg-[#F4F7F6] text-xs font-semibold text-[#4B6159]">
                  <th className="px-4 py-3">{lang === 'bn' ? 'কোড' : 'Code'}</th>
                  <th className="px-4 py-3">{lang === 'bn' ? 'খাতের নাম' : 'Fee Head'}</th>
                  <th className="px-4 py-3">{lang === 'bn' ? 'ধরন' : 'Frequency'}</th>
                  <th className="px-4 py-3 text-right">{lang === 'bn' ? 'পরিমাণ (BDT)' : 'Amount (BDT)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFEC] text-sm">
                {feeHeads.filter((f) => !f.is_deleted).map((fee) => (
                  <tr key={fee.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#5B7068]">{fee.code}</td>
                    <td className="px-4 py-3 font-medium text-[#111C18]">
                      {lang === 'bn' ? fee.name_bn : fee.name_en}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4B6159]">
                      {fee.frequency === 'monthly'
                        ? lang === 'bn' ? 'মাসিক' : 'Monthly'
                        : fee.frequency === 'one_time'
                          ? lang === 'bn' ? 'এককালীন' : 'One-time'
                          : fee.frequency === 'annual'
                            ? lang === 'bn' ? 'বার্ষিক' : 'Annual'
                            : lang === 'bn' ? 'প্রতি পরীক্ষা' : 'Per Exam'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0F5C43]">
                      {formatBdt(fee.default_amount_bdt, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-3 text-xs text-[#5B7068]">
          {lang === 'bn'
            ? '* এতিম ও আর্থিকভাবে অসচ্ছল ছাত্রদের জন্য যাচাই সাপেক্ষে লিল্লাহ বোর্ডিং ও আংশিক/পূর্ণ বেতন মওকুফের ব্যবস্থা রয়েছে।'
            : '* Full or partial fee waivers and free Lillah Boarding are available for verified orphans and financially needy students.'}
        </p>
      </section>
    </div>
  );
}
