import { ClipboardEdit, FileSearch, HeartHandshake, Menu, MessageCircle, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { formatAdjustedHijriDate, formatGregorianDate } from '../../lib/hijri.ts';
import { PUBLIC_CONTACT_INFO } from '../../lib/publicContent.ts';
import type { Branch, HijriOffset, Language, Setting } from '../../types/mms.ts';

export type PublicRoute =
  | '/'
  | '/about'
  | '/departments'
  | '/admission'
  | '/results'
  | '/notices'
  | '/donate'
  | '/fatwa'
  | '/contact';

interface PublicLayoutProps {
  route: PublicRoute;
  lang: Language;
  hijriOffset: HijriOffset;
  mainBranch?: Branch;
  mainSetting?: Setting;
  onChangeLang: (lang: Language) => void;
  onNavigate: (route: PublicRoute) => void;
  onOpenPortal: () => void;
  children: ReactNode;
}

const PRIMARY_NAV: Array<{ route: PublicRoute; bn: string; en: string }> = [
  { route: '/', bn: 'হোম', en: 'Home' },
  { route: '/departments', bn: 'বিভাগ', en: 'Departments' },
  { route: '/results', bn: 'ফলাফল', en: 'Results' },
  { route: '/notices', bn: 'নোটিশ', en: 'Notices' },
  { route: '/donate', bn: 'দান', en: 'Donate' },
];

const SECONDARY_NAV: Array<{ route: PublicRoute; bn: string; en: string }> = [
  { route: '/about', bn: 'পরিচিতি', en: 'About' },
  { route: '/fatwa', bn: 'দারুল ইফতা', en: 'Darul Ifta' },
  { route: '/contact', bn: 'যোগাযোগ', en: 'Contact' },
];

export function PublicLayout({
  route,
  lang,
  hijriOffset,
  mainBranch,
  mainSetting,
  onChangeLang,
  onNavigate,
  onOpenPortal,
  children,
}: PublicLayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const brandDisplay =
    lang === 'bn'
      ? mainSetting?.institution_name_bn || 'দারুল উলূম বিডি'
      : mainSetting?.institution_name_en || 'Darul Ulum BD';
  const safeLogoUrl =
    mainSetting?.logo_url && mainSetting.logo_url.startsWith('https://')
      ? mainSetting.logo_url
      : undefined;

  const hijriLabel = formatAdjustedHijriDate(hijriOffset, lang);
  const gregorianLabel = formatGregorianDate(lang);

  const handleNavClick = (target: PublicRoute) => {
    setDrawerOpen(false);
    onNavigate(target);
  };

  const whatsappHref = mainSetting?.phone
    ? `https://wa.me/${mainSetting.phone.replace(/[^\d]/g, '')}`
    : PUBLIC_CONTACT_INFO.whatsappHref;

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F7F9F8] text-[#111C18] pb-20 md:pb-0 print:pb-0 ${
        lang === 'en' ? 'lang-en' : ''
      }`}
    >
      {/* Single-Row Sticky Header: Logo/Name + Bangla/EN Toggle + Hamburger Menu */}
      <header className="no-print print:hidden sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-sm border-b border-[#DCE3DF]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNavClick('/')}
            className="inline-flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight text-[#0F5C43] whitespace-nowrap min-w-0 max-w-[220px] sm:max-w-[360px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43]"
          >
            {safeLogoUrl && (
              <img src={safeLogoUrl} alt="" className="w-6 h-6 rounded object-contain shrink-0" />
            )}
            <span className="truncate">{brandDisplay}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="inline-flex items-center p-0.5 bg-[#EFF3F1] border border-[#DCE3DF] rounded-lg"
              role="group"
              aria-label={lang === 'bn' ? 'ভাষা পরিবর্তন' : 'Language toggle'}
            >
              <button
                type="button"
                onClick={() => onChangeLang('bn')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#0F5C43] text-white'
                    : 'text-[#4B6159] hover:text-[#111C18]'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#0F5C43] text-white'
                    : 'text-[#4B6159] hover:text-[#111C18]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#111C18] hover:bg-[#EEF2F0] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5C43]"
            >
              {drawerOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over Navigation Drawer (all viewports) */}
      {drawerOpen && (
        <div className="no-print print:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/45" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <div className="relative ml-auto w-80 max-w-[85vw] h-full bg-white shadow-xl flex flex-col justify-between p-5 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E5ECE9]">
                <span className="text-base font-bold text-[#0F5C43] truncate pr-2">
                  {brandDisplay}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation"
                  className="w-10 h-10 inline-flex items-center justify-center rounded-lg hover:bg-[#F1F5F3] shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 px-3 text-xs text-[#5B7068] tabular-nums">
                {hijriLabel} · {gregorianLabel}
              </p>
              <nav className="mt-3 space-y-1" aria-label={lang === 'bn' ? 'প্রধান মেনু' : 'Primary navigation'}>
                {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                  const active = route === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => handleNavClick(item.route)}
                      className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors ${
                        active ? 'bg-[#ECF4F0] text-[#0F5C43]' : 'text-[#111C18] hover:bg-[#F4F7F6]'
                      }`}
                    >
                      {lang === 'bn' ? item.bn : item.en}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E5ECE9] space-y-2.5">
              <button
                type="button"
                onClick={() => handleNavClick('/admission')}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F5C43] hover:bg-[#0B4734] rounded-lg transition-colors"
              >
                {lang === 'bn' ? 'অনলাইন ভর্তি আবেদন' : 'Apply Online'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenPortal();
                }}
                className="w-full py-3 px-4 text-sm font-medium text-[#0F5C43] border border-[#0F5C43]/30 hover:bg-[#F2F7F4] rounded-lg transition-colors"
              >
                {lang === 'bn' ? 'ম্যানেজমেন্ট পোর্টাল লগইন' : 'Management Portal Login'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Sticky Mobile Bottom Action Bar (<768px, hidden on print) */}
      <nav
        aria-label={lang === 'bn' ? 'দ্রুত কার্যক্রম' : 'Quick actions'}
        className="no-print print:hidden md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-sm border-t border-[#DCE3DF] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4">
          <button
            type="button"
            onClick={() => handleNavClick('/admission')}
            className={`min-h-[56px] px-1 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              route === '/admission' ? 'text-[#0F5C43] bg-[#EFF6F2]' : 'text-[#4B6159] active:bg-[#F2F6F4]'
            }`}
          >
            <ClipboardEdit className="w-5 h-5" aria-hidden="true" />
            <span className="leading-none">{lang === 'bn' ? 'ভর্তি' : 'Admission'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('/results')}
            className={`min-h-[56px] px-1 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              route === '/results' ? 'text-[#0F5C43] bg-[#EFF6F2]' : 'text-[#4B6159] active:bg-[#F2F6F4]'
            }`}
          >
            <FileSearch className="w-5 h-5" aria-hidden="true" />
            <span className="leading-none">{lang === 'bn' ? 'ফলাফল' : 'Result'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('/donate')}
            className={`min-h-[56px] px-1 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              route === '/donate' ? 'text-[#0F5C43] bg-[#EFF6F2]' : 'text-[#4B6159] active:bg-[#F2F6F4]'
            }`}
          >
            <HeartHandshake className="w-5 h-5" aria-hidden="true" />
            <span className="leading-none">{lang === 'bn' ? 'দান' : 'Donate'}</span>
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[56px] px-1 py-2 flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#0F5C43] active:bg-[#EFF6F2] transition-colors"
          >
            <MessageCircle className="w-5 h-5" aria-hidden="true" />
            <span className="leading-none">{lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}</span>
          </a>
        </div>
      </nav>

      {/* Institutional Footer */}
      <footer className="no-print print:hidden bg-[#10241D] text-[#D7E3DE] mt-16 border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <p className="text-lg font-bold text-white">
              {brandDisplay}
            </p>
            <p className="mt-2 text-sm text-[#B7C8C1] leading-relaxed max-w-sm">
              {lang === 'bn'
                ? 'কওমি ও আলিয়া ধারার সমন্বয়ে বিশ্বস্ত দ্বীনি শিক্ষা এবং বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা নীতিমালা অনুযায়ী পরিচালিত প্রতিষ্ঠান।'
                : 'Integrated Qawmi and Alia Islamic education governed under Bangladesh 2026 financial transparency standards.'}
            </p>
            <p className="mt-3 text-xs font-mono text-[#D4B47C]">
              {mainSetting?.eiin_or_befaq_code || 'BEFAQ-40218 · EIIN-108452'}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              {lang === 'bn' ? 'গুরুত্বপূর্ণ লিংক' : 'Quick Links'}
            </h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-[#C4D3CD]">
              {[...PRIMARY_NAV, ...SECONDARY_NAV, { route: '/admission' as PublicRoute, bn: 'ভর্তি আবেদন', en: 'Admission' }].map(
                (item) => (
                  <li key={item.route}>
                    <button
                      type="button"
                      onClick={() => handleNavClick(item.route)}
                      className="hover:text-white transition-colors"
                    >
                      {lang === 'bn' ? item.bn : item.en}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              {lang === 'bn' ? 'প্রধান কার্যালয়' : 'Main Campus'}
            </h3>
            <p className="text-sm text-[#C4D3CD] leading-relaxed">
              {lang === 'bn'
                ? mainSetting?.address_bn ?? mainBranch?.address_bn ?? 'উত্তর যাত্রাবাড়ী, ঢাকা-১২০৪, বাংলাদেশ'
                : mainSetting?.address_en ?? mainBranch?.address_en ?? 'North Jatrabari, Dhaka-1204, Bangladesh'}
            </p>
            <p className="mt-2 text-sm font-mono tabular-nums text-[#E3ECE8]">
              {mainSetting?.phone ?? mainBranch?.phone ?? PUBLIC_CONTACT_INFO.phoneDisplay}
            </p>
            <p className="mt-1 text-xs text-[#9FB4AC]">
              {lang === 'bn' ? PUBLIC_CONTACT_INFO.officeHoursBn : PUBLIC_CONTACT_INFO.officeHoursEn}
            </p>
            <button
              type="button"
              onClick={onOpenPortal}
              className="mt-4 text-xs font-medium text-[#D4B47C] hover:text-[#E8CFA0] underline underline-offset-4"
            >
              {lang === 'bn' ? 'প্রশাসন, উস্তায ও হিসাবরক্ষক লগইন' : 'Admin, Ustaz & Accountant Portal'}
            </button>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9FB4AC]">
            <p>
              © 2026 {lang === 'bn' ? 'জামিয়া দারুল উলূম বাংলাদেশ' : 'Jamia Darul Ulum Bangladesh'}.{' '}
              {lang === 'bn' ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
            </p>
            <p className="tabular-nums">
              {hijriLabel} / {gregorianLabel}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
