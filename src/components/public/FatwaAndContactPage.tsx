import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Search,
  Send,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { PUBLIC_CONTACT_INFO, PUBLIC_IMAGES } from '../../lib/publicContent.ts';
import type { Branch, Fatwa, HijriOffset, Language, Setting } from '../../types/mms.ts';
import { ListSkeleton, NetworkStatusBanner } from './PublicFeedback.tsx';

interface FatwaPageProps {
  lang: Language;
  hijriOffset: HijriOffset;
  branches: Branch[];
  fatwas: Fatwa[];
  isLoading?: boolean;
  onSubmitFatwa: (fatwa: Fatwa) => Promise<{ persistedLive: boolean }>;
}

const FATWA_CATEGORIES = [
  { id: 'all', bn: 'সব বিষয়', en: 'All Topics' },
  { id: 'যাকাত ও ফিতরা', bn: 'যাকাত ও ফিতরা', en: 'Zakat & Fitrah' },
  { id: 'সালাত ও ইবাদত', bn: 'সালাত ও ইবাদত', en: 'Salah & Worship' },
  { id: 'মুয়ামালাত ও লেনদেন', bn: 'মুয়ামালাত ও লেনদেন', en: 'Finance & Dealings' },
  { id: 'পারিবারিক মাসয়ালা', bn: 'পারিবারিক মাসয়ালা', en: 'Family & Nikah' },
  { id: 'সাধারণ', bn: 'সাধারণ', en: 'General' },
] as const;

export function FatwaPage({
  lang,
  hijriOffset,
  branches,
  fatwas,
  isLoading = false,
  onSubmitFatwa,
}: FatwaPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Ask form state
  const [askerName, setAskerName] = useState('');
  const [questionCategory, setQuestionCategory] = useState<string>('যাকাত ও ফিতরা');
  const [questionBn, setQuestionBn] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    fatwaNumber: string;
    persistedLive: boolean;
  } | null>(null);

  const publishedFatwas = useMemo(
    () =>
      fatwas.filter(
        (f) => f.is_public && !f.is_deleted && (f.status === 'published' || f.status === 'answered'),
      ),
    [fatwas],
  );

  const filteredFatwas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedFatwas.filter((f) => {
      if (selectedCategory !== 'all' && f.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        f.fatwa_number.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.question_bn.toLowerCase().includes(q) ||
        (f.question_en ?? '').toLowerCase().includes(q) ||
        f.answer_bn.toLowerCase().includes(q) ||
        (f.answer_en ?? '').toLowerCase().includes(q)
      );
    });
  }, [publishedFatwas, searchQuery, selectedCategory]);

  const handleAskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanedBn = questionBn.trim();
    if (cleanedBn.length < 10) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে অন্তত ১০ অক্ষরের স্পষ্ট প্রশ্ন লিখুন।'
          : 'Please write a clear question of at least 10 characters.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const stamp = Date.now().toString().slice(-5);
      const fatwaNumber = `FTW-${new Date().getFullYear()}-Q${stamp}`;
      const mainBranchId = branches.find((b) => b.is_main)?.id ?? branches[0]?.id ?? 'branch-dhaka-main';

      const newFatwa: Fatwa = {
        id: `ftw-q-${Date.now()}`,
        branch_id: mainBranchId,
        fatwa_number: fatwaNumber,
        category: questionCategory,
        question_bn: cleanedBn,
        question_en: questionEn.trim() || undefined,
        answer_bn: '',
        asker_name: askerName.trim() || undefined,
        status: 'pending',
        is_public: false,
        is_deleted: false,
        created_at: nowIso,
      };

      const { persistedLive } = await onSubmitFatwa(newFatwa);
      setSubmittedRef({ fatwaNumber, persistedLive });
      setAskerName('');
      setQuestionBn('');
      setQuestionEn('');
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : lang === 'bn'
            ? 'প্রশ্ন জমা দেওয়া যায়নি। আবার চেষ্টা করুন।'
            : 'Could not submit question. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      {/* Page Header */}
      <div className="border-b border-[#DCE3DF] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#0F5C43]">
            {lang === 'bn' ? 'দারুল ইফতা ও ফতোয়া বিভাগ' : 'Darul Ifta & Fatwa Desk'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111C18]">
            {lang === 'bn' ? 'ইসলামি প্রশ্নোত্তর ও ফতোয়া সংকলন' : 'Islamic Q&A & Verified Fatwas'}
          </h1>
          <p className="mt-2 text-sm text-[#4B6159] max-w-2xl leading-relaxed">
            {lang === 'bn'
              ? 'প্রকাশিত ফতোয়া অনুসন্ধান করুন অথবা সরাসরি আমাদের মুফতি সাহেবানদের কাছে আপনার মাসয়ালা জানতে প্রশ্ন পাঠান।'
              : 'Search published rulings or submit your question privately for review by our qualified Mufti panel.'}
          </p>
        </div>
        <p className="text-xs text-[#5B7068] tabular-nums shrink-0">
          {formatAdjustedHijriDate(hijriOffset, lang)} · {formatGregorianDate(lang)}
        </p>
      </div>

      <NetworkStatusBanner lang={lang} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left: Searchable Published Fatwas */}
        <section className="lg:col-span-7 space-y-5">
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5B7068] absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'বিষয়, প্রশ্ন বা ফতোয়া নম্বর দিয়ে খুঁজুন...'
                    : 'Search by topic, question, or fatwa number...'
                }
                className="w-full min-h-[48px] pl-10 pr-4 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] placeholder:text-[#748981] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {FATWA_CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F5C43] text-white border-[#0F5C43]'
                        : 'bg-white text-[#3F554D] border-[#DCE3DF] hover:border-[#0F5C43]/40 hover:text-[#111C18]'
                    }`}
                  >
                    {lang === 'bn' ? cat.bn : cat.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-xs text-[#5B7068] tabular-nums">
            {lang === 'bn'
              ? `প্রকাশিত ফতোয়া: ${filteredFatwas.length}টি`
              : `Published rulings: ${filteredFatwas.length}`}
          </div>

          {isLoading ? (
            <ListSkeleton count={4} />
          ) : filteredFatwas.length === 0 ? (
            <div className="bg-white border border-[#DCE3DF] rounded-xl p-8 text-center">
              <p className="text-sm text-[#4B6159]">
                {lang === 'bn'
                  ? 'আপনার অনুসন্ধানের সাথে মিলে যায় এমন কোনো প্রকাশিত ফতোয়া পাওয়া যায়নি।'
                  : 'No published Fatwa matched your search filter.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#DCE3DF] border border-[#DCE3DF] rounded-xl bg-white overflow-hidden">
              {filteredFatwas.map((fatwa) => {
                const isOpen = expandedId === fatwa.id;
                const dateIso = (fatwa.published_at || fatwa.created_at).slice(0, 10);
                const parsedDate = new Date(dateIso);
                const hijriDate = Number.isNaN(parsedDate.getTime())
                  ? ''
                  : formatAdjustedHijriDate(hijriOffset, lang, parsedDate);
                return (
                  <article key={fatwa.id}>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : fatwa.id)}
                      aria-expanded={isOpen}
                      className="w-full p-5 min-h-[48px] text-left flex items-start justify-between gap-4 hover:bg-[#FAFBF9] transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B7068] tabular-nums">
                          <span className="px-2 py-0.5 rounded bg-[#EEF6F2] text-[#0F5C43] font-medium">
                            {fatwa.category}
                          </span>
                          {hijriDate && <span>{hijriDate}</span>}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{dateIso}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-[#0F5C43]">{fatwa.fatwa_number}</span>
                        </div>
                        <h2 className="text-base font-semibold text-[#111C18] leading-snug">
                          {lang === 'bn' ? fatwa.question_bn : fatwa.question_en || fatwa.question_bn}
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
                      <div className="px-5 pb-5 pt-0 space-y-3">
                        <div className="pt-4 border-t border-[#EAEFEA]">
                          <p className="text-xs font-semibold text-[#0F5C43] mb-1.5">
                            {lang === 'bn' ? 'শরয়ী উত্তর / সমাধান' : 'Ruling / Answer'}
                          </p>
                          <p className="text-sm sm:text-base text-[#243730] leading-relaxed whitespace-pre-line">
                            {lang === 'bn' ? fatwa.answer_bn : fatwa.answer_en || fatwa.answer_bn}
                          </p>
                        </div>
                        <p className="text-xs text-[#5B7068]">
                          {lang === 'bn'
                            ? 'উত্তর প্রদান: দারুল ইফতা বিভাগ, জামিয়া দারুল উলূম বাংলাদেশ'
                            : 'Issued by: Darul Ifta Panel, Jamia Darul Ulum Bangladesh'}
                        </p>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Public Ask-a-Question Form */}
        <section className="lg:col-span-5">
          <div className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-5 lg:sticky lg:top-20">
            <div>
              <h2 className="text-lg font-bold text-[#111C18]">
                {lang === 'bn' ? 'নতুন প্রশ্ন পাঠান' : 'Submit a Question'}
              </h2>
              <p className="mt-1 text-xs text-[#4B6159] leading-relaxed">
                {lang === 'bn'
                  ? 'আপনার প্রশ্নটি গোপনে মুফতি বোর্ডের নিকট জমা হবে। যাচাই ও উত্তর প্রদানের পর উপযুক্ত মনে হলে তা প্রকাশ করা হবে।'
                  : 'Your question is submitted privately to the Mufti panel. It remains hidden until reviewed and answered.'}
              </p>
            </div>

            {submittedRef && (
              <div className="p-4 rounded-lg bg-[#EEF6F2] border border-[#BFD9CC] text-sm text-[#10382B] space-y-1.5">
                <p className="font-semibold">
                  {lang === 'bn' ? 'আপনার প্রশ্ন সফলভাবে গৃহীত হয়েছে।' : 'Your question has been submitted.'}
                </p>
                <p className="text-xs tabular-nums">
                  {lang === 'bn' ? 'রেফারেন্স নম্বর: ' : 'Reference ID: '}
                  <span className="font-mono font-semibold">{submittedRef.fatwaNumber}</span>
                </p>
                <p className="text-xs text-[#36594C]">
                  {submittedRef.persistedLive
                    ? lang === 'bn'
                      ? 'প্রশ্নটি যাচাইয়ের জন্য দারুল ইফতা ডেটাবেসে (pending) সংরক্ষিত হয়েছে।'
                      : 'Saved in the Darul Ifta database as pending review.'
                    : lang === 'bn'
                      ? 'প্রিভিউ মোডে প্রশ্নটি স্থানীয়ভাবে গৃহীত হয়েছে। লাইভ ডেটাবেস সিড করার পর স্থায়ীভাবে সংরক্ষিত হবে।'
                      : 'Recorded in local preview mode. It will persist to Firestore once the database is seeded.'}
                </p>
              </div>
            )}

            {formError && (
              <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F2CACA] text-xs text-[#912020]">
                {formError}
              </div>
            )}

            <form onSubmit={handleAskSubmit} className="space-y-4">
              <div>
                <label htmlFor="fatwa-category" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'মাসয়ালার বিষয়' : 'Category'}
                </label>
                <select
                  id="fatwa-category"
                  value={questionCategory}
                  onChange={(e) => setQuestionCategory(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                >
                  {FATWA_CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {lang === 'bn' ? cat.bn : cat.en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fatwa-asker" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'আপনার নাম (ঐচ্ছিক)' : 'Your Name (Optional)'}
                </label>
                <input
                  id="fatwa-asker"
                  type="text"
                  maxLength={80}
                  value={askerName}
                  onChange={(e) => setAskerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'নাম গোপন রাখতে খালি রাখুন' : 'Leave blank to stay anonymous'}
                  className="w-full min-h-[48px] px-3.5 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] placeholder:text-[#748981] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>

              <div>
                <label htmlFor="fatwa-question-bn" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'আপনার প্রশ্ন (বাংলায় লিখুন) *' : 'Question (Bangla or primary text) *'}
                </label>
                <textarea
                  id="fatwa-question-bn"
                  rows={4}
                  required
                  minLength={10}
                  maxLength={1500}
                  value={questionBn}
                  aria-invalid={Boolean(formError)}
                  onChange={(e) => {
                    setQuestionBn(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={
                    lang === 'bn'
                      ? 'আপনার শরয়ী প্রশ্নটি বিস্তারিতভাবে এখানে লিখুন...'
                      : 'Write your question clearly here...'
                  }
                  className={`w-full min-h-[120px] p-3.5 text-base bg-white border rounded-lg text-[#111C18] placeholder:text-[#748981] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43] ${
                    formError ? 'border-[#C84B4B]' : 'border-[#CFD9D4]'
                  }`}
                />
                {formError && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#9B2226]">
                    {formError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="fatwa-question-en" className="block text-sm font-medium text-[#2A3F37] mb-1.5">
                  {lang === 'bn' ? 'ইংরেজি বিবরণ (ঐচ্ছিক)' : 'English Note (Optional)'}
                </label>
                <input
                  id="fatwa-question-en"
                  type="text"
                  maxLength={300}
                  value={questionEn}
                  onChange={(e) => setQuestionEn(e.target.value)}
                  placeholder={lang === 'bn' ? 'ঐচ্ছিক ইংরেজি অনুবাদ' : 'Optional English summary'}
                  className="w-full min-h-[48px] px-3.5 text-base bg-white border border-[#CFD9D4] rounded-lg text-[#111C18] placeholder:text-[#748981] focus:outline-none focus:ring-2 focus:ring-[#0F5C43]/30 focus:border-[#0F5C43]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-4 inline-flex items-center justify-center gap-2 text-base font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {submitting
                  ? lang === 'bn'
                    ? 'জমা হচ্ছে...'
                    : 'Submitting...'
                  : lang === 'bn'
                    ? 'প্রশ্ন জমা দিন'
                    : 'Submit Question'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

interface ContactPageProps {
  lang: Language;
  branches: Branch[];
  mainSetting?: Setting;
}

const FEATURED_BAYANS = [
  {
    id: 'bayan-01',
    titleBn: 'ইলমে ওহীর গুরুত্ব ও ছাত্রদের আদব',
    titleEn: 'Importance of Sacred Knowledge & Student Adab',
    speakerBn: 'মাওলানা মুফতি আবদুর রহমান',
    speakerEn: 'Maulana Mufti Abdur Rahman',
    duration: '38:15',
  },
  {
    id: 'bayan-02',
    titleBn: 'যাকাত ও লিল্লাহ তহবিলের শরয়ী আমানতদারী',
    titleEn: 'Shariah Accountability in Zakat & Lillah Funds',
    speakerBn: 'মুফতি শামসুল হক',
    speakerEn: 'Mufti Shamsul Haque',
    duration: '29:40',
  },
] as const;

export function ContactPage({ lang, branches, mainSetting }: ContactPageProps) {
  const [mapLoaded, setMapLoaded] = useState(false);
  const [activeBayanId, setActiveBayanId] = useState<string | null>(null);

  const activeBranches = useMemo(() => branches.filter((b) => !b.is_deleted), [branches]);
  const primaryPhone = mainSetting?.phone || PUBLIC_CONTACT_INFO.phoneDisplay;
  const primaryEmail = mainSetting?.email || PUBLIC_CONTACT_INFO.email;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      {/* Header */}
      <div className="border-b border-[#DCE3DF] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#0F5C43]">
            {lang === 'bn' ? 'যোগাযোগ ও ক্যাম্পাস তথ্য' : 'Contact & Campus Directory'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111C18]">
            {lang === 'bn' ? 'আমাদের সাথে সরাসরি যোগাযোগ করুন' : 'Reach Our Campus Offices'}
          </h1>
          <p className="mt-2 text-sm text-[#4B6159] max-w-2xl leading-relaxed">
            {lang === 'bn'
              ? 'ভর্তি, দান/যাকাত, ফলাফল অথবা দারুল ইফতা সংক্রান্ত তথ্যের জন্য সরাসরি কল বা হোয়াটসঅ্যাপ করুন।'
              : 'Call or message us on WhatsApp directly for admissions, donations, academic results, or Darul Ifta inquiries.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <a
            href={PUBLIC_CONTACT_INFO.phoneHref}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors whitespace-nowrap"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            {lang === 'bn' ? 'কল করুন' : 'Call Now'}
          </a>
          <a
            href={PUBLIC_CONTACT_INFO.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F5C43] bg-white border border-[#0F5C43]/35 hover:bg-[#EEF6F2] rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            {lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
          </a>
        </div>
      </div>

      {/* Campus & Branch Directory */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {activeBranches.map((branch) => (
          <div
            key={branch.id}
            className="bg-white border border-[#DCE3DF] rounded-xl p-6 flex flex-col justify-between gap-4"
          >
            <div>
              <p className="text-xs text-[#5B7068]">
                <span className="font-mono text-[#0F5C43] font-medium">{branch.code}</span>
                {branch.is_main && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{lang === 'bn' ? 'প্রধান শাখা' : 'Main Campus'}</span>
                  </>
                )}
              </p>
              <h2 className="mt-1.5 text-lg font-bold text-[#111C18]">
                {lang === 'bn' ? branch.name_bn : branch.name_en}
              </h2>
              <p className="mt-2 text-sm text-[#4B6159] leading-relaxed">
                {lang === 'bn'
                  ? branch.address_bn ?? `${branch.city}, বাংলাদেশ`
                  : branch.address_en ?? `${branch.city}, Bangladesh`}
              </p>
            </div>
            <div className="pt-3 border-t border-[#EAEFEA] space-y-1 text-xs text-[#3F554D] tabular-nums">
              <p className="font-mono">{branch.phone ?? primaryPhone}</p>
              <p>{lang === 'bn' ? PUBLIC_CONTACT_INFO.officeHoursBn : PUBLIC_CONTACT_INFO.officeHoursEn}</p>
            </div>
          </div>
        ))}

        {/* Direct Inquiry Card */}
        <div className="bg-[#10241D] text-[#E3ECE8] rounded-xl p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-[#D4B47C] font-medium">
              {lang === 'bn' ? 'কেন্দ্রীয় হেল্পডেস্ক' : 'Central Helpdesk'}
            </p>
            <h2 className="mt-1.5 text-lg font-bold text-white">
              {lang === 'bn' ? 'অফিস সময় ও ইমেইল' : 'Office Hours & Email'}
            </h2>
            <p className="mt-2 text-sm text-[#C4D3CD] leading-relaxed">
              {lang === 'bn' ? PUBLIC_CONTACT_INFO.officeHoursBn : PUBLIC_CONTACT_INFO.officeHoursEn}
            </p>
            <p className="mt-2 text-sm font-mono tabular-nums text-white">{primaryPhone}</p>
            <p className="mt-1 text-xs font-mono text-[#B7C8C1] break-all">{primaryEmail}</p>
          </div>
          <p className="pt-3 border-t border-white/10 text-xs text-[#9FB4AC]">
            {lang === 'bn'
              ? 'শুক্রবার ও সরকারি ছুটির দিনে অফিস বন্ধ থাকে।'
              : 'Closed on Fridays and national public holidays.'}
          </p>
        </div>
      </section>

      {/* Click-to-Load Media Slots (Fast for BD 3G/4G) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Google Maps Embed Slot */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#EAEFEA] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#111C18]">
                {lang === 'bn' ? 'ক্যাম্পাস লোকেশন ম্যাপ' : 'Campus Location Map'}
              </h2>
              <p className="text-xs text-[#5B7068]">
                {lang === 'bn' ? 'উত্তর যাত্রাবাড়ী, ঢাকা-১২০৪' : 'North Jatrabari, Dhaka-1204'}
              </p>
            </div>
            <a
              href={PUBLIC_CONTACT_INFO.googleMapsOpenUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5C43] hover:underline whitespace-nowrap shrink-0"
            >
              {lang === 'bn' ? 'Google Maps-এ খুলুন' : 'Open in Maps'}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="relative h-72 bg-[#EDF3F0] flex items-center justify-center">
            {mapLoaded ? (
              <iframe
                title={lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ অবস্থান' : 'Jamia Darul Ulum Bangladesh Map'}
                src={PUBLIC_CONTACT_INFO.googleMapsEmbedUrl}
                className="w-full h-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            ) : (
              <div className="text-center px-6 space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[#D4DFDA] flex items-center justify-center text-[#0F5C43]">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="text-sm font-medium text-[#111C18]">
                  {lang === 'bn'
                    ? 'মোবাইল ডেটা সাশ্রয়ের জন্য ম্যাপটি ক্লিক করলে লোড হবে'
                    : 'Click below to load the map (saves mobile data)'}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#5B7068]">
                  {PUBLIC_CONTACT_INFO.mapCoords.lat}° N, {PUBLIC_CONTACT_INFO.mapCoords.lng}° E
                </p>
                <button
                  type="button"
                  onClick={() => setMapLoaded(true)}
                  className="min-h-[48px] inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
                >
                  {lang === 'bn' ? 'ইন্টারেক্টিভ ম্যাপ লোড করুন' : 'Load Map View'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* YouTube Bayan Placeholder Slot */}
        <div className="bg-white border border-[#DCE3DF] rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#EAEFEA] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#111C18]">
                {lang === 'bn' ? 'নির্বাচিত বয়ান ও দরস (ভিডিও)' : 'Featured Bayan & Lectures'}
              </h2>
              <p className="text-xs text-[#5B7068]">
                {lang === 'bn' ? 'অফিসিয়াল ইউটিউব চ্যানেল প্লেসহোল্ডার' : 'Official YouTube bayan embed slot'}
              </p>
            </div>
          </div>

          <div className="relative h-52 bg-[#10241D] overflow-hidden">
            <img
              src={PUBLIC_IMAGES.kitabLibrary}
              alt={lang === 'bn' ? 'দরস ও বয়ান লাইব্রেরি' : 'Madrasa lecture library'}
              className="w-full h-full object-cover opacity-45"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#10241D]/90 via-[#10241D]/45 to-transparent flex flex-col items-center justify-center text-center px-6">
              {activeBayanId ? (
                <div className="space-y-2 max-w-sm">
                  <p className="text-xs font-medium text-[#D4B47C]">
                    {lang === 'bn' ? 'ইউটিউব ভিডিও প্লেসহোল্ডার প্রস্তুত' : 'YouTube Bayan Embed Slot'}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {(() => {
                      const item = FEATURED_BAYANS.find((b) => b.id === activeBayanId);
                      return item ? (lang === 'bn' ? item.titleBn : item.titleEn) : '';
                    })()}
                  </p>
                  <p className="text-xs text-[#C7D6D0]">
                    {lang === 'bn'
                      ? 'লাইভ ইউটিউব চ্যানেল লিংক যুক্ত হলে এখানেই সরাসরি ভিডিও প্লে হবে।'
                      : 'Connect the official YouTube video ID in institution settings to stream directly here.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveBayanId(null)}
                    className="mt-1 text-xs text-[#D4B47C] underline underline-offset-4"
                  >
                    {lang === 'bn' ? 'বন্ধ করুন' : 'Close preview'}
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveBayanId(FEATURED_BAYANS[0].id)}
                    aria-label={lang === 'bn' ? 'বয়ান প্রিভিউ খুলুন' : 'Open bayan preview'}
                    className="w-14 h-14 rounded-full bg-[#0F5C43] hover:bg-[#0B4734] text-white flex items-center justify-center transition-colors shadow-lg"
                  >
                    <Play className="w-6 h-6 ml-0.5" aria-hidden="true" />
                  </button>
                  <p className="mt-3 text-sm font-medium text-white">
                    {lang === 'bn'
                      ? 'জুমার বয়ান ও ইলমি মজলিস (ক্লিক করে দেখুন)'
                      : 'Jummah Bayan & Academic Discourses (Tap to preview)'}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="divide-y divide-[#EAEFEA]">
            {FEATURED_BAYANS.map((bayan) => (
              <button
                key={bayan.id}
                type="button"
                onClick={() => setActiveBayanId(bayan.id)}
                className="w-full px-6 py-3 text-left flex items-center justify-between gap-4 hover:bg-[#F5F8F6] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#111C18] truncate">
                    {lang === 'bn' ? bayan.titleBn : bayan.titleEn}
                  </p>
                  <p className="text-xs text-[#5B7068]">
                    {lang === 'bn' ? bayan.speakerBn : bayan.speakerEn}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#0F5C43] shrink-0">
                  {bayan.duration}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
