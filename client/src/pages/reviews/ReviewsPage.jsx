import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquareReply, MessageSquareText, Pencil, Star } from 'lucide-react';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui';
import { RatingSummary, ReviewItem } from '../../components/reviews/ReviewParts';

const FILTERS = [
  { id: 'all', label: 'reviews.allReviews' },
  { id: 'unanswered', label: 'reviews.unanswered' },
];

function ReplyEditor({ review, onSaved }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.ownerReply || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (!text.trim()) {
      setError(t('reviews.writeReply'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch(`/business/reviews/${review.id}/reply`, { reply: text });
      onSaved(data.review);
      setEditing(false);
      toast.success(review.ownerReply ? t('reviews.replyUpdated') : t('reviews.replyPublished'));
    } catch (err) {
      const { message, fields } = parseError(err);
      setError(fields.reply || message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <Button variant="secondary" icon={review.ownerReply ? Pencil : MessageSquareReply} className="mt-3 px-3 py-2" onClick={() => { setText(review.ownerReply || ''); setEditing(true); }}>
        {review.ownerReply ? t('reviews.editReply') : t('reviews.reply')}
      </Button>
    );
  }
  return (
    <form onSubmit={save} className="mt-3" noValidate>
      <label htmlFor={`reply-${review.id}`} className="sr-only">
        {t('reviews.yourReply')}
      </label>
      <textarea
        id={`reply-${review.id}`}
        rows={3}
        maxLength={1000}
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('reviews.replyPlaceholder')}
        className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
      />
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-xs text-slate-400">{text.length}/1000</span>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="px-3 py-2" onClick={() => setEditing(false)} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" className="px-3 py-2" loading={saving}>
            {review.ownerReply ? t('reviews.saveReply') : t('reviews.publishReply')}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function ReviewsPage() {
  const toast = useToast();
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      setData((await api.get('/business/reviews')).data);
    } catch (err) {
      toast.error(parseError(err).message);
      setData((prev) => prev ?? { summary: { avgRating: null, reviewCount: 0, distribution: {}, unansweredCount: 0 }, reviews: [] });
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => (data ? data.reviews.filter((r) => filter === 'all' || !r.ownerReply) : []), [data, filter]);

  const onSaved = (updated) =>
    setData((prev) => {
      const reviews = prev.reviews.map((r) => (r.id === updated.id ? updated : r));
      return { reviews, summary: { ...prev.summary, unansweredCount: reviews.filter((r) => !r.ownerReply).length } };
    });

  return (
    <>
      <PageHeader title={t('reviews.title')} description={t('reviews.description')} />

      {data === null ? (
        <div className="space-y-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
        </div>
      ) : data.summary.reviewCount === 0 ? (
        <Card>
          <EmptyState icon={MessageSquareText} title={t('reviews.emptyTitle')} description={t('reviews.emptyHint')} />
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="p-6">
            <RatingSummary summary={data.summary} />
          </Card>

          <div className="flex items-center gap-2" role="tablist" aria-label={t('reviews.filter')}>
            {FILTERS.map((f) => (
              <button
                key={f.id}
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  filter === f.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t(f.label)}
                {f.id === 'unanswered' && data.summary.unansweredCount > 0 && (
                  <span className={`ml-2 rounded-full px-1.5 text-xs ${filter === f.id ? 'bg-white/20' : 'bg-amber-100 text-amber-700'}`}>{data.summary.unansweredCount}</span>
                )}
              </button>
            ))}
          </div>

          <Card className="p-5">
            {visible.length === 0 ? (
              <EmptyState icon={Star} title={t('reviews.allCaughtUpTitle')} description={t('reviews.allCaughtUpHint')} />
            ) : (
              <ul className="divide-y divide-slate-100">
                {visible.map((r) => (
                  <ReviewItem key={r.id} review={r} footer={<ReplyEditor key={`${r.id}-${r.ownerRepliedAt}`} review={r} onSaved={onSaved} />} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
