import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import tr from './locales/tr.json';

export const LANG_KEY = 'mini_saas_lang';
export const LANGUAGES = ['en', 'tr'];

/** English is always the default; Turkish only when the user explicitly picked it (no browser-language detection). */
function storedLanguage() {
  try {
    const value = localStorage.getItem(LANG_KEY);
    return LANGUAGES.includes(value) ? value : 'en';
  } catch {
    return 'en';
  }
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, tr: { translation: tr } },
  lng: storedLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

document.documentElement.lang = i18n.language;
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

/** Persists the choice and switches the UI language. */
export function setLanguage(lng) {
  if (!LANGUAGES.includes(lng)) return;
  try {
    localStorage.setItem(LANG_KEY, lng);
  } catch {
    /* storage unavailable: the choice just won't persist */
  }
  i18n.changeLanguage(lng);
}

/** BCP-47 locale for Intl formatting in the active language. */
export const currentLocale = () => (i18n.language === 'tr' ? 'tr-TR' : 'en-US');

export default i18n;
