import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { buildCardShareUrl, downloadVCard } from '../../lib/businessCard';
import { copyToClipboard } from '../../lib/cloudflareSql';
import type { DigitalBusinessCard } from '../../types/erp';
import { Modal } from '../Modal';
import { BusinessCardPreview } from './BusinessCardPreview';

interface PublicBusinessCardPageProps {
  slug: string;
}

export function PublicBusinessCardPage({ slug }: PublicBusinessCardPageProps) {
  const [card, setCard] = useState<DigitalBusinessCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [exchangeDone, setExchangeDone] = useState(false);
  const [exchangeBusy, setExchangeBusy] = useState(false);
  const [exchangeError, setExchangeError] = useState('');
  const [leadForm, setLeadForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    company: '',
    jobTitle: '',
    notes: '',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiRequest<{ card: DigitalBusinessCard }>(`/api/public/card/${encodeURIComponent(slug)}`, {
      skipAuthCheck: true,
    })
      .then((res) => {
        if (!active) return;
        setCard(res.card);
        document.title = `${res.card.displayName} — Digital Business Card`;
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Digital business card not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!qrOpen || !card) return;
    const shareUrl = buildCardShareUrl(card.slug);
    QRCode.toDataURL(shareUrl, { width: 320, margin: 2, color: { dark: '#09090b', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [card, qrOpen]);

  function handleSaveContact() {
    if (!card) return;
    downloadVCard(card);
    apiRequest(`/api/public/card/${encodeURIComponent(card.slug)}/vcf-track`, {
      method: 'POST',
      skipAuthCheck: true,
    }).catch(() => {
      // non-fatal metric tracking
    });
  }

  async function handleShare() {
    if (!card) return;
    const shareUrl = buildCardShareUrl(card.slug);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${card.displayName}${card.companyName ? ` · ${card.companyName}` : ''}`,
          text: card.jobTitle || 'Digital Business Card',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable, fall through to copy
      }
    }
    const ok = await copyToClipboard(shareUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }

  async function handleSubmitExchange(e: FormEvent) {
    e.preventDefault();
    if (!card) return;
    setExchangeBusy(true);
    setExchangeError('');
    try {
      await apiRequest(`/api/public/card/${encodeURIComponent(card.slug)}/exchange`, {
        method: 'POST',
        body: leadForm,
        skipAuthCheck: true,
      });
      setExchangeDone(true);
      setLeadForm({ fullName: '', email: '', phone: '', company: '', jobTitle: '', notes: '' });
    } catch (err) {
      setExchangeError(err instanceof Error ? err.message : 'Unable to send your contact details.');
    } finally {
      setExchangeBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center p-6 text-sm text-zinc-500">
        Loading digital business card...
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
          <h1 className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Card Not Available
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {error || 'This digital business card could not be found or has been unpublished.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 px-4 py-8 sm:py-12 flex flex-col items-center justify-center gap-4">
      <BusinessCardPreview
        card={card}
        onSaveContact={handleSaveContact}
        onExchangeContact={() => {
          setExchangeDone(false);
          setExchangeError('');
          setExchangeOpen(true);
        }}
        onOpenQr={() => setQrOpen(true)}
        onShare={() => void handleShare()}
        interactive
      />

      {copiedLink && (
        <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>Card link copied to clipboard</span>
        </div>
      )}

      {/* QR Code Share Modal */}
      <Modal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={`Share ${card.displayName}'s Card`}
        subtitle="Scan this QR code to open and save this digital business card on any phone."
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4 flex flex-col items-center">
          <div className="p-3 rounded-xl border border-zinc-200 bg-white">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Digital business card QR code" className="w-56 h-56" />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-xs text-zinc-400">
                Generating QR code...
              </div>
            )}
          </div>
          <div className="w-full grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!qrDataUrl) return;
                const a = document.createElement('a');
                a.href = qrDataUrl;
                a.download = `${card.slug}-qr.png`;
                a.click();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save QR PNG</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Contact Exchange Modal */}
      <Modal
        open={exchangeOpen}
        onClose={() => setExchangeOpen(false)}
        title={`Share your contact with ${card.displayName.split(' ')[0] || card.displayName}`}
        subtitle="Leave your details so they can follow up with you directly."
        maxWidthClass="max-w-md"
      >
        {exchangeDone ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <Check className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Contact details sent
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {card.displayName} can now view your info in their KSCAT-ERP Digital Card inbox.
            </p>
            <button
              type="button"
              onClick={() => setExchangeOpen(false)}
              className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitExchange} className="space-y-3">
            {exchangeError && (
              <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                {exchangeError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={leadForm.fullName}
                onChange={(e) => setLeadForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={leadForm.email}
                  onChange={(e) => setLeadForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={leadForm.phone}
                  onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Company
                </label>
                <input
                  type="text"
                  value={leadForm.company}
                  onChange={(e) => setLeadForm((p) => ({ ...p, company: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Job Title
                </label>
                <input
                  type="text"
                  value={leadForm.jobTitle}
                  onChange={(e) => setLeadForm((p) => ({ ...p, jobTitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Note (Optional)
              </label>
              <textarea
                rows={2}
                value={leadForm.notes}
                onChange={(e) => setLeadForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Great meeting you today!"
                className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExchangeOpen(false)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={exchangeBusy}
                style={{ backgroundColor: card.accentColor || '#c2410c' }}
                className="px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-60"
              >
                {exchangeBusy ? 'Sending...' : 'Send Contact'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
