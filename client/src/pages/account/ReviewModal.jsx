import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { parseError } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Button, Modal } from '../../components/ui';
import { StarPicker } from '../../components/reviews/Stars';

export default function ReviewModal({ appointment: a, onClose, onDone }) {
  const toast = useToast();
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) {
      setError(t('reviewModal.chooseRating'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post('/customer/reviews', { appointmentId: a.id, rating, comment });
      toast.success(t('reviewModal.published'));
      onDone(a.id);
    } catch (err) {
      const { status, code, message, fields } = parseError(err);
      if (code === 'ALREADY_REVIEWED') onDone(a.id);
      setError(fields.comment || fields.rating || message);
      toast.error(message);
      if (status === 409) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t('reviewModal.title')}>
      <form onSubmit={submit} noValidate>
        <p className="-mt-2 mb-5 text-sm text-slate-500">
          {t('reviewModal.howWas')} <span className="font-medium text-slate-700">{a.service.title}</span> {t('reschedule.at')} <span className="font-medium text-slate-700">{a.business.name}</span>?
        </p>
        <div className="flex flex-col items-center rounded-xl bg-slate-50 py-5">
          <StarPicker value={rating} onChange={(n) => { setRating(n); setError(''); }} />
          <p className="mt-2 h-5 text-sm font-medium text-amber-600">{rating ? t(`reviewModal.label${rating}`) : ''}</p>
        </div>
        <label htmlFor="review-comment" className="mb-1.5 mt-5 block text-sm font-medium text-slate-700">
          {t('reviewModal.experience')} <span className="font-normal text-slate-400">{t('common.optional')}</span>
        </label>
        <textarea
          id="review-comment"
          rows={4}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('reviewModal.placeholder')}
          className="block w-full rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />
        {error && <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>}
        <p className="mt-2 text-xs text-slate-400">{t('reviewModal.verifiedNote')}</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={saving}>
            {t('reviewModal.publish')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
