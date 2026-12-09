import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageSquareText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../api/client';
import { Card, EmptyState, Skeleton } from '../ui';
import { RatingSummary, ReviewItem } from '../reviews/ReviewParts';

/** "Verified Reviews" block at the bottom of the public booking page. */
export default function ReviewsSection({ slug }) {
  const { t } = useTranslation();
  const { hash } = useLocation();
  const sectionRef = useRef(null);
  const [data, setData] = useState(null);
  const [highlight, setHighlight] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/public/${slug}/reviews`)
      .then((res) => !cancelled && setData(res.data))
      .catch(() => !cancelled && setData({ reviewCount: 0, avgRating: null, distribution: {}, reviews: [] }));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Deep link (#reviews, e.g. from a "review reply" notification): scroll once the reviews have loaded and flash a ring.
  useEffect(() => {
    if (hash !== '#reviews' || data === null) return undefined;
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setHighlight(true);
    const timer = setTimeout(() => setHighlight(false), 2500);
    return () => clearTimeout(timer);
  }, [hash, data]);

  return (
    <section
      id="reviews"
      ref={sectionRef}
      aria-labelledby="reviews-heading"
      className={`mt-12 scroll-mt-6 rounded-2xl transition-shadow duration-700 ${highlight ? 'ring-4 ring-indigo-200 ring-offset-8' : 'ring-0 ring-transparent'}`}
    >
      <h2 id="reviews-heading" className="mb-4 text-xl font-bold tracking-tight text-slate-900">
        {t('reviews.verifiedReviews')}
      </h2>
      {data === null ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : data.reviewCount === 0 ? (
        <Card className="border-slate-200/80">
          <EmptyState icon={MessageSquareText} title={t('reviews.publicEmptyTitle')} description={t('reviews.publicEmptyHint')} />
        </Card>
      ) : (
        <Card className="border-slate-200/80 p-5">
          <RatingSummary summary={data} />
          <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100 pt-6">
            {data.reviews.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
