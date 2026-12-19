import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  ClipboardEdit,
  FileSearch,
  HeartHandshake,
  MessageCircle,
  Pause,
  Phone,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { formatBdt } from '../../lib/i18n.ts';
import { MUHTAMIM_MESSAGE, PUBLIC_CONTACT_INFO, PUBLIC_IMAGES } from '../../lib/publicContent.ts';
import type {
  Department,
  HijriOffset,
  Language,
  Notice,
  PublicTransparencySummary,
  Setting,
} from '../../types/mms.ts';
import type { PublicRoute } from './PublicLayout.tsx';

interface HomePageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  mainSetting?: Setting;
  departments: Department[];
  publicNotices: Notice[];
  transparencySummaries: PublicTransparencySummary[];
  onNavigate: (route: PublicRoute) => void;
}

export function HomePage({
  lang,
  hijriOffset,
  mainSetting,
  departments,
  publicNotices,
  transparencySummaries,
  onNavigate,
}: HomePageProps) {
  const [tickerIndex, setTickerIndex] = useState(0);
  const [tickerPaused, setTickerPaused] = useState(false);

  const sortedNotices = [...publicNotices]
    .filter((n) => n.is_public && !n.is_deleted)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  useEffect(() => {
    if (tickerPaused || sortedNotices.length <= 1) return;
    const timer = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % sortedNotices.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [tickerPaused, sortedNotices.length]);

  const activeNotice = sortedNotices[tickerIndex];
  const msg = MUHTAMIM_MESSAGE[lang];
  const totalFundIncome = transparencySummaries.reduce((acc, s) => acc + s.total_income_bdt, 0);
  const totalFundExpense = transparencySummaries.reduce((acc, s) => acc + s.total_expense_bdt, 0);
  const hijriToday = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianToday = formatGregorianDate(lang);

  const institutionName =
    lang === 'bn'
      ? mainSetting?.institution_name_bn || 'জামিয়া দারুল উলূম বাংলাদেশ'
      : mainSetting?.institution_name_en || 'Jamia Darul Ulum Bangladesh';

  const affiliationLabel =
    mainSetting?.affiliation_type === 'alia'
      ? lang === 'bn'
        ? 'মাদরাসা বোর্ড (আলিয়া)'
        : 'BMEB Affiliated (Alia)'
      : mainSetting?.affiliation_type === 'qawmi'
        ? lang === 'bn'
          ? 'বেফাকুল মাদারিসিল আরাবিয়া (কওমি)'
          : 'Befaq Affiliated (Qawmi)'
        : lang === 'bn'
          ? 'বেফাক ও আলিয়া (BMEB) স্বীকৃত'
          : 'Befaq & BMEB Affiliated';

  const eiinCode = mainSetting?.eiin_or_befaq_code?.trim();
  const phoneDisplay = mainSetting?.phone?.trim() || PUBLIC_CONTACT_INFO.phoneDisplay;
  const phoneHref = `tel:${phoneDisplay.replace(/[^\d+]/g, '')}`;
  const whatsappHref = mainSetting?.phone?.trim()
    ? `https://wa.me/${mainSetting.phone.replace(/[^\d]/g, '')}`
    : PUBLIC_CONTACT_INFO.whatsappHref;

  const lastAuditRaw = transparencySummaries.reduce(
    (latest, item) => (item.updated_at && item.updated_at > latest ? item.updated_at : latest),
    '',
  );
  const lastAuditDate = lastAuditRaw ? lastAuditRaw.slice(0, 10) : '';

  return (
    <div>
      {/* 1. Calm, Focused Hero Banner */}
      <section className="relative bg-[#10241D] overflow-hidden">
        <img
          src={PUBLIC_IMAGES.heroCampus}
          alt={institutionName}
          referrerPolicy="no-referrer"
          className="w-full h-[320px] sm:h-[400px] lg:h-[440px] object-cover object-center opacity-70"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0D1E18]/95 via-[#0D1E18]/65 to-[#0D1E18]/30"
          aria-hidden="true"
        />
        <div className="absolute inset-0 flex items-end">
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-8 sm:pb-12">
            <p className="text-xs sm:text-sm font-medium text-[#D4B47C] tracking-wide mb-2 tabular-nums">
              {lang === 'bn' ? `স্থাপিত ১৯৯৮ · ${hijriToday}` : `Est. 1998 · ${hijriToday}`}
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-white leading-tight max-w-3xl [text-wrap:balance]">
              {institutionName}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#E0EAE5] leading-relaxed max-w-2xl">
              {lang === 'bn'
                ? 'বিশুদ্ধ দ্বীনি ইলম, কুরআন হিফজ ও আধুনিক নৈতিক শিক্ষার নির্ভরযোগ্য বিদ্যাপীঠ — স্বচ্ছ তহবিল ব্যবস্থাপনা ও অভিভাবকদের সাথে নিরবচ্ছিন্ন সংযোগ।'
                : 'Trusted scholarship across Hifz, Kitab, and Alia tracks, guided by transparent financial stewardship and direct guardian connection.'}
            </p>
          </div>
        </div>
      </section>

      {/* 1b. Compact Trust Strip */}
      <section
        aria-label={lang === 'bn' ? 'প্রাতিষ্ঠানিক যাচাইকৃত তথ্য' : 'Verified institution details'}
        className="bg-white border-b border-[#DCE3DF]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-[13px] text-[#2F443C]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#0F5C43]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{affiliationLabel}</span>
          </span>

          {eiinCode && (
            <span className="inline-flex items-center gap-1.5 text-[#4B6159]">
              <span className="text-[#6B7F77]">{lang === 'bn' ? 'কোড:' : 'Code:'}</span>
              <span className="font-mono font-medium tabular-nums text-[#111C18]">{eiinCode}</span>
            </span>
          )}

          <span className="inline-flex items-center gap-3">
            <a
              href={phoneHref}
              className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#111C18] hover:text-[#0F5C43] transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[#0F5C43] shrink-0" aria-hidden="true" />
              <span>{phoneDisplay}</span>
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0F5C43] hover:underline"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}</span>
            </a>
          </span>

          {lastAuditDate && (
            <span className="inline-flex items-center gap-1.5 text-[#4B6159] sm:ml-auto">
              <CalendarCheck className="w-3.5 h-3.5 text-[#0F5C43] shrink-0" aria-hidden="true" />
              <span>{lang === 'bn' ? 'সর্বশেষ নিরীক্ষা:' : 'Last audit:'}</span>
              <span className="font-mono tabular-nums text-[#111C18]">{lastAuditDate}</span>
            </span>
          )}
        </div>
      </section>

      {/* 1c. Three Prominent Action Tiles */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/admission')}
            className="group text-left bg-[#0F5C43] hover:bg-[#0B4734] text-white rounded-xl p-5 sm:p-6 transition-colors flex flex-col justify-between min-h-[120px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43]"
          >
            <div className="flex items-start justify-between gap-3">
              <ClipboardEdit className="w-6 h-6 text-[#D4B47C] shrink-0" aria-hidden="true" />
              <ArrowRight
                className="w-4 h-4 text-white/75 group-hover:translate-x-0.5 transition-transform shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="mt-4">
              <p className="text-lg font-bold leading-snug">
                {lang === 'bn' ? 'অনলাইন ভর্তি' : 'Admission'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#D7E8E1]">
                {lang === 'bn' ? 'আবেদন ফর্ম ও ট্র্যাকিং স্লিপ' : 'Apply online & print tracking slip'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/results')}
            className="group text-left bg-white hover:border-[#0F5C43]/60 border border-[#DCE3DF] rounded-xl p-5 sm:p-6 transition-colors flex flex-col justify-between min-h-[120px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43]"
          >
            <div className="flex items-start justify-between gap-3">
              <FileSearch className="w-6 h-6 text-[#0F5C43] shrink-0" aria-hidden="true" />
              <ArrowRight
                className="w-4 h-4 text-[#5B7068] group-hover:text-[#0F5C43] group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="mt-4">
              <p className="text-lg font-bold text-[#111C18] group-hover:text-[#0F5C43] leading-snug transition-colors">
                {lang === 'bn' ? 'ফলাফল / TC' : 'Result / TC'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#5B7068]">
                {lang === 'bn' ? 'মার্কশিট অনুসন্ধান ও সনদ যাচাই' : 'Search marksheet & verify TC'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/donate')}
            className="group text-left bg-white hover:border-[#0F5C43]/60 border border-[#DCE3DF] rounded-xl p-5 sm:p-6 transition-colors flex flex-col justify-between min-h-[120px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43]"
          >
            <div className="flex items-start justify-between gap-3">
              <HeartHandshake className="w-6 h-6 text-[#0F5C43] shrink-0" aria-hidden="true" />
              <ArrowRight
                className="w-4 h-4 text-[#5B7068] group-hover:text-[#0F5C43] group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            </div>
            <div className="mt-4">
              <p className="text-lg font-bold text-[#111C18] group-hover:text-[#0F5C43] leading-snug transition-colors">
                {lang === 'bn' ? 'দান করুন' : 'Donate'}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-[#5B7068]">
                {lang === 'bn' ? 'যাকাত, সাদাকাহ ও লিল্লাহ তহবিল' : 'Zakat, Sadaqah & Lillah funds'}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 2. Latest Notices Ticker */}
      {activeNotice && (
        <section className="bg-white border-b border-[#DCE3DF]" aria-label={lang === 'bn' ? 'সাম্প্রতিক নোটিশ' : 'Latest notices'}>
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
            <span className="text-xs font-semibold text-[#0F5C43] shrink-0 whitespace-nowrap">
              {lang === 'bn' ? 'সর্বশেষ নোটিশ' : 'Latest Notice'}
            </span>
            <span className="text-[#C7D2CC] shrink-0" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => onNavigate('/notices')}
              className="flex-1 min-w-0 text-left text-sm text-[#111C18] hover:text-[#0F5C43] truncate transition-colors"
            >
              {lang === 'bn' ? activeNotice.title_bn : activeNotice.title_en}
              <span className="hidden sm:inline text-xs text-[#5B7068] ml-2 tabular-nums">
                ({activeNotice.published_at})
              </span>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              {sortedNotices.length > 1 && (
                <button
                  type="button"
                  onClick={() => setTickerPaused((p) => !p)}
                  aria-label={tickerPaused ? 'Resume notices' : 'Pause notices'}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#4B6159] hover:bg-[#F0F4F2]"
                >
                  {tickerPaused ? <Play className="w-3.5 h-3.5" aria-hidden="true" /> : <Pause className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('/notices')}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-[#0F5C43] hover:underline whitespace-nowrap"
              >
                <span>{lang === 'bn' ? 'সবগুলো' : 'All'}</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3. Quick Stats Full-Width Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 -mt-0 pt-8 sm:pt-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#DCE3DF] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5ECE9]">
          <div className="p-5 sm:p-6">
            <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'মোট শিক্ষার্থী' : 'Active Students'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111C18]">
              {lang === 'bn' ? '১,২৪০+' : '1,240+'}
            </p>
            <p className="mt-1 text-xs text-[#4B6159]">{lang === 'bn' ? 'আবাসিক ও অনাবাসিক' : 'Boarding & day scholars'}</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'শিক্ষা বিভাগ' : 'Departments'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111C18]">
              {lang === 'bn' ? String(departments.length) : String(departments.length)}
            </p>
            <p className="mt-1 text-xs text-[#4B6159]">{lang === 'bn' ? 'হিফজ, কিতাব ও আলিয়া' : 'Hifz, Kitab & Alia'}</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'বোর্ড পাসের হার (২০২৫)' : 'Board Pass Rate (2025)'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0F5C43]">
              {lang === 'bn' ? '৯৯.২%' : '99.2%'}
            </p>
            <p className="mt-1 text-xs text-[#4B6159]">{lang === 'bn' ? 'বেফাক ও মাদরাসা বোর্ড' : 'Befaq & BMEB exams'}</p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'লিল্লাহ বৃত্তিপ্রাপ্ত' : 'Lillah Scholars'}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#111C18]">
              {lang === 'bn' ? '৩১০' : '310'}
            </p>
            <p className="mt-1 text-xs text-[#4B6159]">{lang === 'bn' ? 'বিনামূল্যে আহার ও আবাসন' : 'Free meals & boarding'}</p>
          </div>
        </div>
      </section>

      {/* 4. Muhtamim's Message (2-column asymmetric split with heritage courtyard image) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-14 sm:mt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 bg-[#E9EFEC] rounded-xl overflow-hidden border border-[#DCE3DF]">
            <img
              src={PUBLIC_IMAGES.archwayHeritage}
              alt={lang === 'bn' ? 'মাদরাসার বারান্দা ও প্রাঙ্গণ' : 'Madrasa arched courtyard veranda'}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-72 sm:h-80 lg:h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0F5C43] mb-2">
              {lang === 'bn' ? 'প্রশাসন ও আদর্শ' : 'Leadership & Vision'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#111C18] [text-wrap:balance]">
              {msg.title}
            </h2>
            <p className="mt-4 text-[15px] sm:text-base text-[#2F443C] leading-[1.8] max-w-2xl">
              {msg.body}
            </p>
            <div className="mt-6 pt-5 border-t border-[#DCE3DF]">
              <p className="text-base font-semibold text-[#111C18]">{msg.author}</p>
              <p className="text-sm text-[#5B7068]">{msg.designation}</p>
              <p className="mt-1 text-xs text-[#6B7F77] tabular-nums">
                {hijriToday} · {gregorianToday}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-4 text-sm font-medium">
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="inline-flex items-center gap-1.5 text-[#0F5C43] hover:underline"
              >
                <span>{lang === 'bn' ? 'মাদরাসার ইতিহাস ও শূরা কমিটি' : 'History & Shura Committee'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/fatwa')}
                className="inline-flex items-center gap-1.5 text-[#4B6159] hover:text-[#111C18] hover:underline"
              >
                <span>{lang === 'bn' ? 'দারুল ইফতায় প্রশ্ন করুন' : 'Ask Darul Ifta'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Academic Departments Snapshot */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-14 sm:mt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-xs font-medium text-[#0F5C43]">
              {lang === 'bn' ? 'শিক্ষা কার্যক্রম' : 'Academics'}
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-[#111C18]">
              {lang === 'bn' ? 'আমাদের বিভাগসমূহ' : 'Academic Departments'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/departments')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C43] hover:underline whitespace-nowrap"
          >
            <span>{lang === 'bn' ? 'বিস্তারিত ও ফি তালিকা' : 'View details & fee summary'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {departments.slice(0, 3).map((dept, idx) => (
            <button
              key={dept.id}
              type="button"
              onClick={() => onNavigate('/departments')}
              className="group text-left bg-white border border-[#DCE3DF] hover:border-[#0F5C43]/50 rounded-xl overflow-hidden transition-colors flex flex-col"
            >
              {idx < 2 ? (
                <div className="aspect-[4/3] bg-[#E9EFEC] overflow-hidden">
                  <img
                    src={idx === 0 ? PUBLIC_IMAGES.hifzQuran : PUBLIC_IMAGES.kitabLibrary}
                    alt={lang === 'bn' ? dept.name_bn : dept.name_en}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] bg-[#10241D] text-[#E6EEEA] p-6 flex flex-col justify-between">
                  <span className="text-xs font-mono text-[#D4B47C]">{dept.code}</span>
                  <div>
                    <p className="text-xl font-bold leading-snug">
                      {lang === 'bn' ? dept.name_bn : dept.name_en}
                    </p>
                    <p className="mt-1 text-xs text-[#C2D2CC]">
                      {dept.curriculum === 'both'
                        ? lang === 'bn' ? 'কওমি ও আলিয়া সমন্বিত' : 'Qawmi & Alia Combined'
                        : dept.curriculum === 'alia'
                          ? lang === 'bn' ? 'আলিয়া (BMEB)' : 'Alia (BMEB)'
                          : lang === 'bn' ? 'কওমি (বেফাক)' : 'Qawmi (Befaq)'}
                    </p>
                  </div>
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-[#5B7068]">
                    {dept.curriculum === 'qawmi'
                      ? lang === 'bn' ? 'কওমি / বেফাক' : 'Qawmi / Befaq'
                      : dept.curriculum === 'alia'
                        ? lang === 'bn' ? 'আলিয়া / BMEB' : 'Alia / BMEB'
                        : lang === 'bn' ? 'সমন্বিত কারিকুলাম' : 'Dual Curriculum'}
                    {dept.head_name_bn ? ` · ${dept.head_name_bn}` : ''}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-[#111C18] group-hover:text-[#0F5C43] transition-colors">
                    {lang === 'bn' ? dept.name_bn : dept.name_en}
                  </h3>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#0F5C43]">
                  {lang === 'bn' ? 'বিস্তারিত দেখুন' : 'Explore department'}
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Financial Transparency Teaser Band */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 mt-14 sm:mt-16">
        <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#0F5C43]">
              {lang === 'bn' ? 'বাংলাদেশ ২০২৬ স্বচ্ছতা নীতিমালা' : '2026 Financial Transparency'}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-[#111C18]">
              {lang === 'bn' ? 'তহবিলভিত্তিক বার্ষিক আয়-ব্যয়ের উন্মুক্ত হিসাব' : 'Public Annual Fund Summary'}
            </h2>
            <p className="mt-2 text-sm text-[#4B6159] leading-relaxed">
              {lang === 'bn'
                ? 'যাকাত, সাদাকাহ, লিল্লাহ বোর্ডিং ও নির্মাণ তহবিল সম্পূর্ণ পৃথকভাবে সংরক্ষিত। দাতারা যেকোনো সময় সমন্বিত আয় ও ব্যয়ের সারসংক্ষেপ যাচাই করতে পারেন।'
                : 'Zakat, Sadaqah, Lillah Boarding, and Construction funds are strictly segregated. Donors can inspect aggregate annual income and expense totals anytime.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
            <div className="grid grid-cols-2 gap-6 pr-2 tabular-nums">
              <div>
                <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'বার্ষিক আয় (২০২৬)' : 'Income (2026)'}</p>
                <p className="text-lg font-bold font-mono text-[#0F5C43]">{formatBdt(totalFundIncome, lang)}</p>
              </div>
              <div>
                <p className="text-xs text-[#5B7068]">{lang === 'bn' ? 'বার্ষিক ব্যয় (২০২৬)' : 'Expense (2026)'}</p>
                <p className="text-lg font-bold font-mono text-[#111C18]">{formatBdt(totalFundExpense, lang)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/donate')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap"
            >
              <span>{lang === 'bn' ? 'দান ও হিসাব দেখুন' : 'Donate & View Report'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
