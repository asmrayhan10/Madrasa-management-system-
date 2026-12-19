import { Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import type { AffiliationType, HijriOffset, Language, Setting } from '../../types/mms.ts';

interface SettingsTabProps {
  lang: Language;
  setting?: Setting;
  onUpdateHijriOffset: (offset: HijriOffset) => Promise<void>;
  onSaveSettings: (
    settingId: string,
    updates: Partial<
      Pick<
        Setting,
        | 'institution_name_bn'
        | 'institution_name_en'
        | 'eiin_or_befaq_code'
        | 'address_bn'
        | 'address_en'
        | 'phone'
        | 'email'
        | 'logo_url'
        | 'affiliation_type'
        | 'hijri_day_offset'
        | 'current_gregorian_year'
        | 'current_hijri_year'
      >
    >,
  ) => Promise<void>;
}

const AFFILIATION_OPTIONS: Array<{ value: AffiliationType; bn: string; en: string; descBn: string; descEn: string }> = [
  {
    value: 'both',
    bn: 'উভয় (আলিয়া ও কওমি)',
    en: 'Both (Alia & Qawmi)',
    descBn: 'BMEB ও বেফাক / আল-হাইআতুল উলয়া',
    descEn: 'BMEB + Befaq / Al-Haiatul Ulya',
  },
  {
    value: 'qawmi',
    bn: 'কওমি / বেফাক',
    en: 'Qawmi / Befaq',
    descBn: 'বেফাকুল মাদারিসিল আরাবিয়া',
    descEn: 'Befaq / Al-Haiatul Ulya',
  },
  {
    value: 'alia',
    bn: 'আলিয়া (BMEB)',
    en: 'Alia (BMEB)',
    descBn: 'বাংলাদেশ মাদরাসা শিক্ষা বোর্ড',
    descEn: 'Bangladesh Madrasah Education Board',
  },
];

export function SettingsTab({
  lang,
  setting,
  onUpdateHijriOffset,
  onSaveSettings,
}: SettingsTabProps) {
  const [nameBn, setNameBn] = useState(setting?.institution_name_bn ?? '');
  const [nameEn, setNameEn] = useState(setting?.institution_name_en ?? '');
  const [eiinOrBefaq, setEiinOrBefaq] = useState(setting?.eiin_or_befaq_code ?? '');
  const [addressBn, setAddressBn] = useState(setting?.address_bn ?? '');
  const [addressEn, setAddressEn] = useState(setting?.address_en ?? '');
  const [phone, setPhone] = useState(setting?.phone ?? '');
  const [email, setEmail] = useState(setting?.email ?? '');
  const [logoUrl, setLogoUrl] = useState(setting?.logo_url ?? '');
  const [affiliation, setAffiliation] = useState<AffiliationType>(setting?.affiliation_type ?? 'both');
  const [hijriOffset, setHijriOffset] = useState<HijriOffset>(setting?.hijri_day_offset ?? 0);
  const [gregorianYear, setGregorianYear] = useState(setting?.current_gregorian_year ?? '2026');
  const [hijriYear, setHijriYear] = useState(setting?.current_hijri_year ?? '1447-1448');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!setting) return;
    setNameBn(setting.institution_name_bn);
    setNameEn(setting.institution_name_en);
    setEiinOrBefaq(setting.eiin_or_befaq_code ?? '');
    setAddressBn(setting.address_bn ?? '');
    setAddressEn(setting.address_en ?? '');
    setPhone(setting.phone ?? '');
    setEmail(setting.email ?? '');
    setLogoUrl(setting.logo_url ?? '');
    setAffiliation(setting.affiliation_type ?? 'both');
    setHijriOffset(setting.hijri_day_offset);
    setGregorianYear(setting.current_gregorian_year);
    setHijriYear(setting.current_hijri_year);
  }, [setting]);

  const handleOffsetToggle = async (next: HijriOffset) => {
    setHijriOffset(next);
    setSavedMsg(null);
    setErrorMsg(null);
    await onUpdateHijriOffset(next);
    setSavedMsg(
      lang === 'bn'
        ? `হিজরি চাঁদ দেখা সমন্বয় (${next > 0 ? `+${next}` : next} দিন) তাৎক্ষণিকভাবে সর্বত্র কার্যকর হয়েছে।`
        : `Hijri day offset (${next > 0 ? `+${next}` : next}) applied globally immediately.`,
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!setting) return;
    setErrorMsg(null);
    setSavedMsg(null);

    const trimmedLogo = logoUrl.trim();
    if (trimmedLogo && !trimmedLogo.startsWith('https://')) {
      setErrorMsg(
        lang === 'bn'
          ? 'নিরাপত্তার জন্য লোগো URL অবশ্যই https:// দিয়ে শুরু হতে হবে (অথবা খালি রাখুন)।'
          : 'For security, Logo URL must start with https:// (or leave blank).',
      );
      return;
    }

    if (nameBn.trim().length < 2 || nameEn.trim().length < 2) {
      setErrorMsg(
        lang === 'bn'
          ? 'প্রতিষ্ঠানের বাংলা ও ইংরেজি নাম আবশ্যক।'
          : 'Both Bangla and English institution names are required.',
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings(setting.id, {
        institution_name_bn: nameBn.trim(),
        institution_name_en: nameEn.trim(),
        eiin_or_befaq_code: eiinOrBefaq.trim(),
        address_bn: addressBn.trim(),
        address_en: addressEn.trim(),
        phone: phone.trim(),
        email: email.trim(),
        logo_url: trimmedLogo,
        affiliation_type: affiliation,
        hijri_day_offset: hijriOffset,
        current_gregorian_year: gregorianYear.trim(),
        current_hijri_year: hijriYear.trim(),
      });
      setSavedMsg(
        lang === 'bn'
          ? 'প্রতিষ্ঠানের সেটিংস সফলভাবে সংরক্ষিত ও অডিট লগে নথিভুক্ত হয়েছে।'
          : 'Institution settings saved and recorded in audit_logs.',
      );
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Live Hijri Moon Sighting Offset Card */}
      <section className="bg-[#10241D] text-white rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#D4B47C]">
              {lang === 'bn' ? 'বাংলাদেশ চাঁদ দেখা সমন্বয় (তাৎক্ষণিক কার্যকর)' : 'Moon Sighting Adjustment (Instant Global Sync)'}
            </p>
            <h2 className="mt-1 text-lg font-bold">
              {lang === 'bn' ? 'হিজরি দিন সমন্বয় (hijri_day_offset)' : 'Hijri Day Offset (-1 / 0 / +1)'}
            </h2>
            <p className="mt-1 text-xs text-[#C7D6D0]">
              {lang === 'bn'
                ? 'এখানে পরিবর্তন করলে ড্যাশবোর্ড, রশিদ, আইডি কার্ড এবং পাবলিক ওয়েবসাইটের সকল হিজরি তারিখ সাথে সাথে বদলে যাবে।'
                : 'Changes take effect immediately across the dashboard, receipts, ID cards, and public website.'}
            </p>
          </div>

          <div className="flex items-center p-1 bg-white/10 rounded-lg shrink-0" role="group" aria-label="Hijri day offset">
            {([-1, 0, 1] as HijriOffset[]).map((val) => {
              const active = hijriOffset === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleOffsetToggle(val)}
                  className={`px-4 py-2 text-sm font-mono font-semibold rounded-md transition-colors ${
                    active ? 'bg-white text-[#10241D]' : 'text-[#D7E3DE] hover:text-white'
                  }`}
                >
                  {val > 0 ? `+${val}` : String(val)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#C7D6D0]">
            {lang === 'bn' ? 'বর্তমান প্রদর্শিত তারিখ:' : 'Live Displayed Date:'}
          </span>
          <span className="font-mono tabular-nums text-[#D4B47C] font-semibold">
            {formatAdjustedHijriDate(hijriOffset, lang)} · {formatGregorianDate(lang)}
          </span>
        </div>
      </section>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F2CACA] text-xs text-[#912020]">
          {errorMsg}
        </div>
      )}
      {savedMsg && (
        <div className="p-3.5 rounded-lg bg-[#ECF5F1] border border-[#BFD9CC] text-xs font-medium text-[#0F4A36]">
          {savedMsg}
        </div>
      )}

      {/* Institution Profile Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#DCE3DF] rounded-xl p-6 space-y-6">
        <div className="border-b border-[#EAEFEA] pb-3">
          <h3 className="text-base font-bold text-[#111C18]">
            {lang === 'bn' ? 'প্রতিষ্ঠানের পরিচিতি ও অধিভুক্তি সেটিংস' : 'Institution Profile & Affiliation'}
          </h3>
          <p className="text-xs text-[#5B7068] mt-0.5">
            {lang === 'bn'
              ? 'এই তথ্যগুলো রশিদ, আইডি কার্ড, প্রবেশপত্র ও পাবলিক ওয়েবসাইটে ব্যবহৃত হয়।'
              : 'Used across receipts, printed ID/admit cards, and the public-facing website.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name-bn" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'মাদরাসার নাম (বাংলা) *' : 'Madrasa Name (Bangla) *'}
            </label>
            <input
              id="set-name-bn"
              type="text"
              required
              maxLength={200}
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="set-name-en" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'মাদরাসার নাম (ইংরেজি) *' : 'Madrasa Name (English) *'}
            </label>
            <input
              id="set-name-en"
              type="text"
              required
              maxLength={200}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-addr-bn" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'ঠিকানা (বাংলা)' : 'Address (Bangla)'}
            </label>
            <input
              id="set-addr-bn"
              type="text"
              maxLength={300}
              value={addressBn}
              onChange={(e) => setAddressBn(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="set-addr-en" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'ঠিকানা (ইংরেজি)' : 'Address (English)'}
            </label>
            <input
              id="set-addr-en"
              type="text"
              maxLength={300}
              value={addressEn}
              onChange={(e) => setAddressEn(e.target.value)}
              className="w-full h-11 px-3.5 text-sm bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="set-phone" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
            </label>
            <input
              id="set-phone"
              type="text"
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="set-email" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'ইমেইল' : 'Email'}
            </label>
            <input
              id="set-email"
              type="email"
              maxLength={200}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="set-code" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'EIIN / বেফাক কোড' : 'EIIN / Befaq Code'}
            </label>
            <input
              id="set-code"
              type="text"
              maxLength={64}
              value={eiinOrBefaq}
              onChange={(e) => setEiinOrBefaq(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
        </div>

        {/* Logo URL */}
        <div className="space-y-2">
          <label htmlFor="set-logo-url" className="block text-xs font-medium text-[#2A3F37]">
            {lang === 'bn' ? 'লোগো URL (HTTPS লিংক, ঐচ্ছিক)' : 'Logo URL (HTTPS link, optional)'}
          </label>
          <div className="flex items-center gap-3">
            <input
              id="set-logo-url"
              type="url"
              maxLength={400}
              placeholder="https://example.com/madrasa-logo.png"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              className="flex-1 h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
            {logoUrl.startsWith('https://') && (
              <img
                src={logoUrl}
                alt="Logo preview"
                className="w-11 h-11 rounded-lg border border-[#DCE3DF] bg-white object-contain p-1 shrink-0"
              />
            )}
          </div>
        </div>

        {/* Affiliation Type */}
        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#2A3F37]">
            {lang === 'bn' ? 'বোর্ড অধিভুক্তির ধরন' : 'Affiliation Type'}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {AFFILIATION_OPTIONS.map((opt) => {
              const active = affiliation === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAffiliation(opt.value)}
                  className={`text-left p-3.5 rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#EEF6F2] border-[#0F5C43] ring-1 ring-[#0F5C43]'
                      : 'bg-white border-[#DCE3DF] hover:border-[#0F5C43]/45'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#111C18]">
                    {lang === 'bn' ? opt.bn : opt.en}
                  </p>
                  <p className="text-xs text-[#5B7068] mt-0.5">
                    {lang === 'bn' ? opt.descBn : opt.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Academic Session Years */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-gyear" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'চলতি গ্রেগরিয়ান বর্ষ' : 'Current Gregorian Year'}
            </label>
            <input
              id="set-gyear"
              type="text"
              maxLength={16}
              value={gregorianYear}
              onChange={(e) => setGregorianYear(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="set-hyear" className="block text-xs font-medium text-[#2A3F37] mb-1.5">
              {lang === 'bn' ? 'চলতি হিজরি বর্ষ' : 'Current Hijri Year'}
            </label>
            <input
              id="set-hyear"
              type="text"
              maxLength={16}
              value={hijriYear}
              onChange={(e) => setHijriYear(e.target.value)}
              className="w-full h-11 px-3.5 text-sm font-mono bg-white border border-[#CFD9D4] rounded-lg"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[#EAEFEA] flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {saving
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : lang === 'bn'
                ? 'সেটিংস সংরক্ষণ করুন'
                : 'Save Institution Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
