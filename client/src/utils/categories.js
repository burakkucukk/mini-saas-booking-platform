import i18n from '../i18n';
import { Building2, Heart, Scissors, Shirt, Sparkles, Stethoscope, Store } from 'lucide-react';

/** Business categories shared by the explore page, settings form and public booking page. */
export const CATEGORIES = [
  { value: 'barber', get label() { return i18n.t('category.barber'); }, icon: Scissors, gradient: 'from-amber-400 to-orange-500', pin: '#f59e0b' },
  { value: 'clinic', get label() { return i18n.t('category.clinic'); }, icon: Stethoscope, gradient: 'from-sky-400 to-blue-600', pin: '#2563eb' },
  { value: 'dietitian', get label() { return i18n.t('category.dietitian'); }, icon: Heart, gradient: 'from-emerald-400 to-teal-600', pin: '#059669' },
  { value: 'tailor', get label() { return i18n.t('category.tailor'); }, icon: Shirt, gradient: 'from-teal-500 to-cyan-700', pin: '#0f766e' },
  { value: 'beauty', get label() { return i18n.t('category.beauty'); }, icon: Sparkles, gradient: 'from-pink-400 to-rose-600', pin: '#db2777' },
  { value: 'other', get label() { return i18n.t('category.other'); }, icon: Store, gradient: 'from-slate-400 to-slate-600', pin: '#64748b' },
];

export const ALL_CATEGORY = { value: 'all', get label() { return i18n.t('category.all'); }, icon: Building2 };

const BY_VALUE = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]));

export const categoryMeta = (value) => BY_VALUE[value] || BY_VALUE.other;

/** Hand-picked brand colours offered in the profile editor. */
export const ACCENT_PRESETS = ['#4f46e5', '#2563eb', '#0f766e', '#059669', '#d97706', '#e11d48', '#db2777', '#7c3aed', '#0f172a'];

/** Istanbul neighbourhoods offered when browser location is unavailable. */
export const ISTANBUL_AREAS = [
  { key: 'taksim', name: 'Istanbul Center (Taksim)', lat: 41.0369, lng: 28.985 },
  { key: 'kadikoy', name: 'Kadikoy', lat: 40.9903, lng: 29.0277 },
  { key: 'besiktas', name: 'Besiktas', lat: 41.0422, lng: 29.0083 },
  { key: 'sisli', name: 'Sisli / Nisantasi', lat: 41.0489, lng: 28.9943 },
  { key: 'uskudar', name: 'Uskudar', lat: 41.0226, lng: 29.0153 },
  { key: 'beyoglu', name: 'Beyoglu', lat: 41.0319, lng: 28.9835 },
];

export const ISTANBUL_CENTER = [41.0255, 29.0];
