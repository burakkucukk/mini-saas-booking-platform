import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { setLanguage } from '../../i18n';

const VARIANTS = {
  light: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900',
  dark: 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white',
  ghost: 'border-transparent text-slate-600 hover:bg-slate-100',
};

/** Globe + "EN / TR" switch: one click flips the language, the active one is highlighted. */
export default function LanguageToggle({ variant = 'light', className = '' }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'tr' ? 'tr' : 'en';
  const next = lang === 'en' ? 'tr' : 'en';
  const active = variant === 'dark' ? 'text-white' : 'text-indigo-600';
  const idle = variant === 'dark' ? 'text-slate-500' : 'text-slate-400';

  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      aria-label={t('language.switchTo', { language: t(`language.${next}`) })}
      title={t('language.switchTo', { language: t(`language.${next}`) })}
      className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs sm:h-9 sm:gap-1.5 sm:px-2.5 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${VARIANTS[variant]} ${className}`}
    >
      <Globe size={15} aria-hidden="true" />
      <span className={lang === 'en' ? active : idle}>EN</span>
      <span className={idle} aria-hidden="true">/</span>
      <span className={lang === 'tr' ? active : idle}>TR</span>
    </button>
  );
}
