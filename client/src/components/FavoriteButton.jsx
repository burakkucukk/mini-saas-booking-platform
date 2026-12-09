import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useFavorites } from '../context/FavoritesContext';

/** Heart toggle; renders nothing unless a customer is signed in. `business` needs { id, name }. */
export default function FavoriteButton({ business, className = '' }) {
  const { enabled, isFavorite, toggle } = useFavorites();
  const { t } = useTranslation();
  if (!enabled || !business) return null;
  const active = isFavorite(business.id);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={active ? t('favorites.removeAria', { name: business.name }) : t('favorites.saveAria', { name: business.name })}
      title={active ? t('favorites.remove') : t('favorites.save')}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(business);
      }}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm backdrop-blur transition hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${className}`}
    >
      <Heart size={17} className={active ? 'fill-rose-500 text-rose-500' : 'text-slate-600'} />
    </button>
  );
}
