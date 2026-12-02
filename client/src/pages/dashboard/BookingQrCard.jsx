import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button, Card, Skeleton } from '../../components/ui';
import BookingLink from '../../components/layout/BookingLink';
import { bookingUrl } from '../../utils/format';

const EXPORT_SIZE = 1024; // px, print-ready; the on-screen preview is the same image scaled down

/** "Share Your Booking Page": link + live QR code generated in the browser (no external API). */
export default function BookingQrCard() {
  const { business } = useAuth();
  const toast = useToast();
  const url = bookingUrl(business.slug);
  const [qr, setQr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { width: EXPORT_SIZE, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } })
      .then((dataUrl) => !cancelled && setQr(dataUrl))
      .catch(() => !cancelled && toast.error('Could not generate the QR code.'));
    return () => {
      cancelled = true;
    };
  }, [url, toast]);

  const download = () => {
    const link = document.createElement('a');
    link.href = qr;
    link.download = `${business.slug}-booking-qr.png`;
    link.click();
    toast.success('QR code downloaded.');
  };

  return (
    <Card className="overflow-hidden border-slate-200/80">
      <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center">
        <div className="mx-auto shrink-0 md:mx-0">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-2.5 shadow-sm">
            {qr ? <img src={qr} alt={`QR code for ${url}`} className="h-36 w-36" /> : <Skeleton className="h-36 w-36" />}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-indigo-600">
            <QrCode size={18} />
            <h2 className="font-semibold text-slate-900">Share Your Booking Page</h2>
          </div>
          <p className="mt-1.5 max-w-md text-sm text-slate-500">
            Print the QR code for your window or counter, or send the link on Instagram, WhatsApp and Google so clients can book on their own.
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full rounded-xl bg-slate-900 p-3 sm:max-w-xs">
              <BookingLink compact />
            </div>
            <Button variant="secondary" icon={Download} onClick={download} disabled={!qr}>
              Download QR Code
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
