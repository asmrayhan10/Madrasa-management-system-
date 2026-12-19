import { ArrowRight, Building2, Globe, LogIn, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { SEED_DATASET } from '../data/seedData.ts';
import { formatAdjustedHijriDate, formatGregorianDate } from '../lib/hijri.ts';
import { ROLE_LABELS, t } from '../lib/i18n.ts';
import type { Language, MmsUser, RoleId } from '../types/mms.ts';

const HERO_IMAGE = '/src/assets/images/madrasa_courtyard_architecture_1797694085113.jpg';

interface LoginScreenProps {
  lang: Language;
  onChangeLang: (lang: Language) => void;
  onGoogleSignIn: () => Promise<void>;
  onSelectDemoPreview: (roleId: RoleId) => void;
  onBackToPublicSite?: () => void;
  authError: string | null;
}

export function LoginScreen({
  lang,
  onChangeLang,
  onGoogleSignIn,
  onSelectDemoPreview,
  onBackToPublicSite,
  authError,
}: LoginScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const demoUsers: MmsUser[] = SEED_DATASET.users;
  const hijriDate = formatAdjustedHijriDate(0, lang);
  const gregorianDate = formatGregorianDate(lang);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className={`min-h-screen bg-[#F6F8F7] grid grid-cols-1 lg:grid-cols-12 items-stretch ${lang === 'en' ? 'lang-en' : ''}`}>
      {/* Left Architectural Anchor Panel */}
      <aside className="relative lg:col-span-5 min-h-[300px] lg:min-h-screen bg-[#10241D] overflow-hidden flex flex-col justify-between p-8 lg:p-12">
        {!imageFailed && (
          <img
            src={HERO_IMAGE}
            alt="Darul Ulum Bangladesh campus courtyard"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0D1E18]/95 via-[#0D1E18]/60 to-[#0D1E18]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-white">
            <Building2 className="w-5 h-5 text-[#D4B47C]" aria-hidden="true" />
            <span className="text-lg font-semibold tracking-tight whitespace-nowrap">
              {t(lang, 'brand')}
            </span>
          </div>
          <span className="text-xs text-[#DCE8E3] font-mono tabular-nums whitespace-nowrap">
            {hijriDate}
          </span>
        </div>

        <div className="relative z-10 max-w-md mt-16 lg:mt-0">
          <p className="text-xs text-[#D4B47C] tracking-wide">
            {gregorianDate} · {lang === 'bn' ? 'শিক্ষাবর্ষ ২০২৬ / ১৪৪৭–১৪৪৮ হিজরি' : 'Session 2026 / 1447–1448 AH'}
          </p>
          <h1 className="mt-3 text-3xl lg:text-4xl font-semibold text-white leading-tight text-balance">
            {t(lang, 'brandFull')}
          </h1>
          <p className="mt-4 text-sm lg:text-base text-[#DCE8E3] leading-relaxed">
            {t(lang, 'tagline')}
          </p>

          <div className="mt-8 pt-6 border-t border-white/15 flex items-start gap-3">
            <ShieldCheck className="w-4 h-4 text-[#D4B47C] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-[#C7D8D1] leading-relaxed">
              {t(lang, 'policyNote')}
            </p>
          </div>
        </div>
      </aside>

      {/* Right Authentication & Demo Role Selector */}
      <main className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#DCE3DF]">
            <div>
              <h2 className="text-2xl font-semibold text-[#111C18]">
                {t(lang, 'loginTitle')}
              </h2>
              <p className="mt-1.5 text-sm text-[#4B6159]">
                {t(lang, 'loginSubtitle')}
              </p>
            </div>

            {/* Segmented Language Toggle */}
            <div
              className="flex items-center p-1 bg-[#E7ECEA] rounded-lg shrink-0"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'bn'
                    ? 'bg-white text-[#111C18] shadow-xs'
                    : 'text-[#4B6159] hover:text-[#111C18]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-[#111C18] shadow-xs'
                    : 'text-[#4B6159] hover:text-[#111C18]'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {authError && (
            <div className="mt-5 p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F5C6C6] text-sm text-[#9B1C1C]">
              {authError}
            </div>
          )}

          {/* Primary Real Google Sign-In CTA */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-medium text-white bg-[#0F5C43] hover:bg-[#0B4734] disabled:opacity-60 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43] whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{signingIn ? t(lang, 'signingIn') : t(lang, 'signInGoogle')}</span>
            </button>
            {onBackToPublicSite && (
              <button
                type="button"
                onClick={onBackToPublicSite}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#0F5C43] bg-white border border-[#C6D8D1] hover:bg-[#ECF3F0] rounded-lg transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'bn' ? 'পাবলিক ওয়েবসাইট' : 'Public Website'}</span>
              </button>
            )}
          </div>

          {/* Demo Role Accounts Table (1 per role) */}
          <section className="mt-10" aria-labelledby="demo-roles-heading">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 mb-3">
              <h3 id="demo-roles-heading" className="text-sm font-semibold text-[#111C18]">
                {t(lang, 'demoAccountsTitle')}
              </h3>
              <span className="text-xs text-[#4B6159] font-mono tabular-nums">
                5 RBAC {lang === 'bn' ? 'ভূমিকা' : 'roles'} · 29 {lang === 'bn' ? 'কালেকশন' : 'collections'}
              </span>
            </div>
            <p className="text-xs text-[#4B6159] leading-relaxed mb-4">
              {t(lang, 'demoAccountsHint')}
            </p>

            <div className="bg-white border border-[#DCE3DF] rounded-xl divide-y divide-[#E9EFEC] overflow-hidden">
              {demoUsers.map((user) => {
                const roleLabel = ROLE_LABELS[user.role_id];
                return (
                  <div
                    key={user.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#F8FAF9] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-medium text-[#111C18]">
                          {lang === 'bn' ? roleLabel.bn : roleLabel.en}
                        </span>
                        <span className="text-[#9AB0A8]" aria-hidden="true">·</span>
                        <span className="text-xs text-[#4B6159]">
                          {lang === 'bn' ? user.name_bn : user.name_en}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-mono text-[#5B7068] truncate">
                        {user.email}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDemoPreview(user.role_id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F5C43] border border-[#C6D8D1] hover:bg-[#ECF3F0] rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{t(lang, 'previewRole')}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
