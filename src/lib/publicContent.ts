import type { Language } from '../types/mms.ts';

export const PUBLIC_IMAGES = {
  heroCampus: '/src/assets/images/hero_madrasa_campus_1797701226824.jpg',
  hifzQuran: '/src/assets/images/dept_hifz_quran_1797701228863.jpg',
  kitabLibrary: '/src/assets/images/dept_kitab_library_1797701226892.jpg',
  archwayHeritage: '/src/assets/images/madrasa_archway_heritage_1797701227231.jpg',
} as const;

export interface ShuraMember {
  id: string;
  name_bn: string;
  name_en: string;
  role_bn: string;
  role_en: string;
  affiliation_bn: string;
  affiliation_en: string;
}

export const SHURA_COMMITTEE: ShuraMember[] = [
  {
    id: 'shura-01',
    name_bn: 'মাওলানা মুফতি আবদুর রহমান',
    name_en: 'Maulana Mufti Abdur Rahman',
    role_bn: 'মুহতামিম ও প্রধান মুফতি',
    role_en: 'Muhtamim & Chief Mufti',
    affiliation_bn: 'সভাপতি, মজলিসে শূরা',
    affiliation_en: 'Chair, Majlis-e-Shura',
  },
  {
    id: 'shura-02',
    name_bn: 'আলহাজ্ব হাবিবুর রহমান',
    name_en: 'Alhaj Habibur Rahman',
    role_bn: 'সহ-সভাপতি ও পৃষ্ঠপোষক',
    role_en: 'Vice Chair & Patron',
    affiliation_bn: 'বিশিষ্ট সমাজসেবক, ঢাকা',
    affiliation_en: 'Community Patron, Dhaka',
  },
  {
    id: 'shura-03',
    name_bn: 'অধ্যক্ষ ড. সাইফুল ইসলাম',
    name_en: 'Principal Dr. Saiful Islam',
    role_bn: 'শিক্ষাসচিব (আলিয়া শাখা)',
    role_en: 'Academic Secretary (Alia)',
    affiliation_bn: 'মাদরাসা শিক্ষা বোর্ড প্রতিনিধি',
    affiliation_en: 'BMEB Representative',
  },
  {
    id: 'shura-04',
    name_bn: 'মুফতি শামসুল হক',
    name_en: 'Mufti Shamsul Haque',
    role_bn: 'শায়খুল হাদিস ও নায়েবে মুহতামিম',
    role_en: 'Shaykhul Hadith & Deputy Muhtamim',
    affiliation_bn: 'বেফাকুল মাদারিসিল আরাবিয়া',
    affiliation_en: 'Befaqul Madarisil Arabia',
  },
  {
    id: 'shura-05',
    name_bn: 'মুহাম্মদ রফিকুল ইসলাম',
    name_en: 'Muhammad Rafiqul Islam',
    role_bn: 'নাজিম ও অর্থ সচিব',
    role_en: 'Nazim & Finance Secretary',
    affiliation_bn: 'অডিট ও স্বচ্ছতা কমিটি',
    affiliation_en: 'Audit & Transparency Committee',
  },
];

export const AFFILIATIONS = [
  {
    code: 'BEFAQ-40218',
    name_bn: 'বেফাকুল মাদারিসিল আরাবিয়া বাংলাদেশ',
    name_en: 'Befaqul Madarisil Arabia Bangladesh',
    type_bn: 'কওমি শিক্ষা বোর্ড',
    type_en: 'Qawmi Education Board',
  },
  {
    code: 'AL-HAIATUL ULYA',
    name_bn: 'আল-হাইআতুল উলয়া লিল-জামি‘আতিল কওমিয়া',
    name_en: 'Al-Haiatul Ulya Lil-Jamiatil Qawmia',
    type_bn: 'দাওরায়ে হাদিস (মাস্টার্স সমমান)',
    type_en: 'Dawra-e-Hadith Authority',
  },
  {
    code: 'EIIN-108452',
    name_bn: 'বাংলাদেশ মাদরাসা শিক্ষা বোর্ড (আলিয়া)',
    name_en: 'Bangladesh Madrasah Education Board (BMEB)',
    type_bn: 'ইবতেদায়ী, দাখিল ও আলিম',
    type_en: 'Ebtedayee, Dakhil & Alim',
  },
] as const;

export const INSTITUTION_HISTORY = {
  bn: {
    foundedYear: '১৯৯৮ খ্রি. / ১৪১৯ হিজরি',
    paragraphs: [
      '১৯৯৮ খ্রিস্টাব্দে (১৪১৯ হিজরি) ঢাকার যাত্রাবাড়ীতে একদল নিবেদিতপ্রাণ উলামায়ে কেরাম ও ধর্মপ্রাণ এলাকাবাসীর উদ্যোগে মাত্র ৩২ জন ছাত্র নিয়ে “জামিয়া দারুল উলূম বাংলাদেশ”-এর যাত্রা শুরু হয়।',
      'সময়ের পরিক্রমায় প্রতিষ্ঠানটি এখন কওমি ও আলিয়া উভয় ধারার সমন্বয়ে একটি পূর্ণাঙ্গ দ্বীনি শিক্ষাপ্রতিষ্ঠান হিসেবে গড়ে উঠেছে। হিফজুল কুরআন, নাজেরা, কিতাব (ইবতেদাইয়্যাহ থেকে তাকমীল/দাওরায়ে হাদিস), কিরাআত এবং আলিয়া দাখিল-আলিম বিভাগে বর্তমানে ১,২৪০+ ছাত্র অধ্যয়ন করছে।',
      'বাংলাদেশ ২০২৬ আর্থিক স্বচ্ছতা ও জবাবদিহিতা নীতিমালা অনুসারে আমাদের সাধারণ, যাকাত, সাদাকাহ, লিল্লাহ বোর্ডিং এবং নির্মাণ তহবিল সম্পূর্ণ পৃথক হিসাব ও অপরিবর্তনীয় অডিট লগের মাধ্যমে পরিচালিত হয়।',
    ],
  },
  en: {
    foundedYear: '1998 CE / 1419 AH',
    paragraphs: [
      'Established in 1998 (1419 AH) in Jatrabari, Dhaka, Jamia Darul Ulum Bangladesh began with 32 students under the guidance of dedicated scholars and local community patrons.',
      'Over nearly three decades, it has grown into a multi-branch institution combining traditional Qawmi scholarship and national Alia education—serving over 1,240 students across Hifz, Nazera, Kitab (up to Dawra-e-Hadith), Qiraat, and Dakhil/Alim tracks.',
      'In accordance with the Bangladesh 2026 Financial Transparency & Accountability Policy, our General, Zakat, Sadaqah, Lillah Boarding, and Construction funds are strictly segregated and tracked under immutable audit logs.',
    ],
  },
} as const;

export const MUHTAMIM_MESSAGE = {
  bn: {
    title: 'মুহতামিমের বাণী',
    author: 'মাওলানা মুফতি আবদুর রহমান',
    designation: 'মুহতামিম ও প্রধান মুফতি, জামিয়া দারুল উলূম বাংলাদেশ',
    body: 'বিসমিল্লাহির রাহমানির রাহীম। ইলমে ওহী অর্জন এবং নৈতিক চরিত্র গঠনের মাধ্যমে যোগ্য আলেম, হাফেজ ও সুনাগরিক তৈরি করাই আমাদের মূল লক্ষ্য। আধুনিক প্রযুক্তির সদ্ব্যবহার করে অভিভাবকদের জন্য হাজিরা, হিফজ অগ্রগতি ও ফলাফল সহজলভ্য করার পাশাপাশি প্রতিটি টাকার আমানতদারী ও স্বচ্ছ হিসাব সংরক্ষণকে আমরা সর্বোচ্চ অগ্রাধিকার দিই। আল্লাহ তায়ালা আমাদের এই প্রচেষ্টা কবুল করুন।',
  },
  en: {
    title: 'Message from the Muhtamim',
    author: 'Maulana Mufti Abdur Rahman',
    designation: 'Muhtamim & Chief Mufti, Jamia Darul Ulum Bangladesh',
    body: 'Our mission is to nurture principled scholars, Huffaz, and responsible citizens grounded in sacred knowledge and sound character. Alongside modern tools for attendance, Hifz tracking, and results, we uphold strict amanah—every contribution to Zakat, Sadaqah, and Lillah Boarding is ring-fenced, audited, and publicly reported in aggregate.',
  },
} as const;

export const PUBLIC_PAYMENT_CHANNELS = {
  bkash: { label: 'bKash Merchant', number: '01711-000101', noteBn: 'পেমেন্ট / সেন্ড মানি (রেফারেন্সে নাম বা ট্র্যাকিং আইডি লিখুন)', noteEn: 'Payment / Send Money (add name or tracking ID as reference)' },
  nagad: { label: 'Nagad Merchant', number: '01811-000202', noteBn: 'মার্চেন্ট পেমেন্ট (ট্রানজেকশন আইডি সংরক্ষণ করুন)', noteEn: 'Merchant Payment (keep your TrxID)' },
  bank: { label: 'Islami Bank Bangladesh PLC', number: 'A/C: 2050-11202-004819204', noteBn: 'যাত্রাবাড়ী শাখা, ঢাকা · রাউটিং: 125273452', noteEn: 'Jatrabari Branch, Dhaka · Routing: 125273452' },
} as const;

export const PUBLIC_CONTACT_INFO = {
  phoneDisplay: '+880 1711-000101',
  phoneHref: 'tel:+8801711000101',
  whatsappHref: 'https://wa.me/8801711000101?text=Assalamu%20Alaikum%2C%20I%20would%20like%20information%20about%20Jamia%20Darul%20Ulum%20Bangladesh.',
  email: 'info@darululum-bd.edu.bd',
  officeHoursBn: 'শনিবার – বৃহস্পতিবার, সকাল ৮:০০ – বিকেল ৪:৩০',
  officeHoursEn: 'Saturday – Thursday, 8:00 AM – 4:30 PM',
  mapCoords: { lat: 23.7104, lng: 90.4352 },
  googleMapsOpenUrl: 'https://maps.google.com/?q=23.7104,90.4352',
  googleMapsEmbedUrl: 'https://maps.google.com/maps?q=23.7104,90.4352&z=15&output=embed',
} as const;

export function downloadNoticeTextFile(params: {
  title: string;
  body: string;
  date: string;
  hijriDate: string;
  category: string;
  lang: Language;
}): void {
  const header =
    params.lang === 'bn'
      ? 'জামিয়া দারুল উলূম বাংলাদেশ — আনুষ্ঠানিক বিজ্ঞপ্তি'
      : 'Jamia Darul Ulum Bangladesh — Official Notice';
  const content = [
    header,
    '========================================',
    `${params.lang === 'bn' ? 'শিরোনাম' : 'Title'}: ${params.title}`,
    `${params.lang === 'bn' ? 'বিভাগ' : 'Category'}: ${params.category}`,
    `${params.lang === 'bn' ? 'তারিখ (গ্রেগরিয়ান)' : 'Date (Gregorian)'}: ${params.date}`,
    `${params.lang === 'bn' ? 'হিজরি তারিখ' : 'Hijri Date'}: ${params.hijriDate}`,
    '',
    params.body,
    '',
    '----------------------------------------',
    'North Jatrabari, Dhaka-1204 · +880 1711-000101',
  ].join('\n');

  const blob = new Blob([`\uFEFF${content}`], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeSlug = params.title.toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]+/gi, '-').slice(0, 40);
  a.download = `notice-${safeSlug || params.date}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
