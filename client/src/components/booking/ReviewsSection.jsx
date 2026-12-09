import { useEffect, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../../api/client';
import { Card, EmptyState, Skeleton } from '../ui';
import { RatingSummary, ReviewItem } from '../reviews/ReviewParts';

/** "Verified Reviews" block at the bottom of the public booking page. */
export default function ReviewsSection({ slug }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);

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

  return (
    <section aria-labelledby="reviews-heading" className="mt-12">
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
