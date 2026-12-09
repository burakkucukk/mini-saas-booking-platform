import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Modal } from '../ui';
import { printHtml } from '../../utils/receipt';
import { buildInvoiceReceiptHtml } from '../../utils/invoiceReceipt';

/** Shows the printable receipt in a preview frame with a Print / Save as PDF action. */
export default function InvoiceReceiptModal({ invoice, businessName, onClose }) {
  const { t } = useTranslation();
  const html = invoice ? buildInvoiceReceiptHtml(invoice, businessName) : '';
  return (
    <Modal open={Boolean(invoice)} onClose={onClose} title={t('receipt.title')}>
      <iframe title={t('receipt.preview')} srcDoc={html} sandbox="" className="h-[22rem] w-full rounded-lg border border-slate-200 bg-white" />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          {t('common.close')}
        </Button>
        <Button icon={Printer} onClick={() => printHtml(html)}>
          {t('receipt.print')}
        </Button>
      </div>
    </Modal>
  );
}
