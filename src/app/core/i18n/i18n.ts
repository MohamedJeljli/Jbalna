import { registerLocaleData } from '@angular/common';
import { Pipe, PipeTransform } from '@angular/core';

/**
 * Translations (English, French, Arabic).
 * The English text is the key: t('Explore') gives 'Explorer' in French, and the English text
 * itself when a translation is missing. The language is chosen once, before the app starts;
 * switching language saves the choice and reloads the page, so dates and numbers switch too.
 */
export type Lang = 'en' | 'fr' | 'ar';
export const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'ar', label: 'AR', name: 'العربية' },
];

const STORAGE_KEY = 'jbalna.lang';
let dictionary: Record<string, string> = {};

/** The language of this visit: the saved choice, otherwise the browser's language. */
export const lang: Lang = (() => {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage blocked: fall back to the browser language
  }
  const wanted = saved ?? navigator.language.slice(0, 2);
  return wanted === 'fr' || wanted === 'ar' ? wanted : 'en';
})();

/** Locale for Angular's date and number pipes. */
export const locale = lang === 'en' ? 'en-US' : lang;

/** Called in main.ts before the app starts: downloads only the dictionary of this language. */
export async function loadTranslations(): Promise<void> {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  if (lang === 'fr') {
    const [words, data] = await Promise.all([
      import('./fr.json'),
      import('@angular/common/locales/fr'),
    ]);
    dictionary = words.default;
    registerLocaleData(data.default);
  } else if (lang === 'ar') {
    const [words, data] = await Promise.all([
      import('./ar.json'),
      import('@angular/common/locales/ar'),
    ]);
    dictionary = words.default;
    registerLocaleData(data.default);
    // Oswald and Public Sans have no Arabic letters: add an Arabic font for this language only.
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;600;700&display=swap';
    document.head.appendChild(font);
  }
}

export function setLang(code: Lang): void {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // storage blocked: the choice cannot be kept
  }
  location.reload();
}

/** Translates a text. {name} placeholders are replaced by params: t('Hi, {name}', { name }). */
export function t(text: string, params?: Record<string, string | number>): string {
  const translated = dictionary[text] ?? text;
  if (!params) return translated;
  return translated.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

/**
 * Marks a text that is translated later (in a template with the t pipe), so the i18n check
 * (npm run i18n:check) knows it needs a translation. Returns the text unchanged.
 */
export function marker(text: string): string {
  return text;
}

/** In templates: {{ 'Explore' | t }} or {{ '{n} hikes' | t: { n: count } }} */
@Pipe({ name: 't' })
export class TranslatePipe implements PipeTransform {
  transform(text: string, params?: Record<string, string | number>): string {
    return t(text, params);
  }
}
