import type { HijriOffset, Language } from '../types/mms.ts';

/**
 * Computes formatted Hijri date adjusted by the branch setting `hijri_day_offset` (-1, 0, or +1)
 * for local moon sighting in Bangladesh.
 */
export function formatAdjustedHijriDate(offset: HijriOffset, lang: Language, baseDate = new Date()): string {
  const adjusted = new Date(baseDate.getTime() + offset * 24 * 60 * 60 * 1000);
  const locale = lang === 'bn' ? 'bn-BD-u-ca-islamic-umalqura' : 'en-BD-u-ca-islamic-umalqura';
  try {
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(adjusted);
  } catch {
    return new Intl.DateTimeFormat('en-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(adjusted);
  }
}

export function formatGregorianDate(lang: Language, baseDate = new Date()): string {
  const locale = lang === 'bn' ? 'bn-BD' : 'en-BD';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(baseDate);
}
