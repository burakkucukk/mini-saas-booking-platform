import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../api/client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const FavoritesContext = createContext({ isFavorite: () => false, toggle: async () => {}, enabled: false });

/** Favourite business ids of the signed-in customer, with optimistic toggling. Inert for guests and owners. */
export function FavoritesProvider({ children }) {
  const { isCustomer } = useAuth();
  const toast = useToast();
  const { t } = useTranslation();
  const [ids, setIds] = useState(() => new Set());

  useEffect(() => {
    if (!isCustomer) {
      setIds(new Set());
      return undefined;
    }
    let cancelled = false;
    api
      .get('/customer/favorites')
      .then((res) => !cancelled && setIds(new Set(res.data.favorites.map((f) => f.id))))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isCustomer]);

  const toggle = useCallback(
    async (business) => {
      const wasFavorite = ids.has(business.id);
      const apply = (on) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (on) next.add(business.id);
          else next.delete(business.id);
          return next;
        });
      apply(!wasFavorite);
      try {
        if (wasFavorite) await api.delete(`/customer/favorites/${business.id}`);
        else await api.post(`/customer/favorites/${business.id}`);
        toast.success(wasFavorite ? t('favorites.removed', { name: business.name }) : t('favorites.saved', { name: business.name }));
      } catch (err) {
        apply(wasFavorite);
        toast.error(parseError(err).message);
      }
    },
    [ids, toast, t]
  );

  const value = useMemo(() => ({ enabled: isCustomer, isFavorite: (id) => ids.has(id), toggle, ids }), [isCustomer, ids, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
