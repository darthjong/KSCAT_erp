import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, MessageCircle, QrCode, Smartphone } from 'lucide-react';
import {
  buildCardShareUrl,
  formatViberAddUri,
  generateBrandedQrPng,
  generateBrandedQrSvg,
  generateVCardText,
} from '../../lib/businessCard';
import { copyToClipboard, downloadTextFile } from '../../lib/cloudflareSql';
import type { DigitalBusinessCard } from '../../types/erp';
import { Modal } from '../Modal';

type ShareMode = 'link' | 'vcard' | 'viber';

interface ShareCardQrModalProps {
  open: boolean;
  onClose: () => void;
  card: DigitalBusinessCard;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
}

export function ShareCardQrModal({ open, onClose, card, onNotify }: ShareCardQrModalProps) {
  const [mode, setMode] = useState<ShareMode>('link');
  const [qrPngUrl, setQrPngUrl] = useState('');
  const [qrSvg, setQrSvg] = useState('');
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => buildCardShareUrl(card.slug), [card.slug]);
  const vcardText = useMemo(() => generateVCardText(card), [card]);
  const viberNumber = card.viber || card.phone || '';
  const viberUri = useMemo(() => formatViberAddUri(viberNumber), [viberNumber]);

  const activePayload = useMemo(() => {
    if (mode === 'vcard') return vcardText;
    if (mode === 'viber') return viberUri || shareUrl;
    return shareUrl;
  }, [mode, shareUrl, vcardText, viberUri]);

  const accent = card.accentColor || '#0369a1';

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setQrPngUrl('');
    setQrSvg('');

    generateBrandedQrPng(activePayload, accent, card.companyLogoUrl || undefined, 512)
      .then((url) => {
        if (!cancelled) setQrPngUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrPngUrl('');
      });

    generateBrandedQrSvg(activePayload, accent)
      .then((svg) => {
        if (!cancelled) setQrSvg(svg);
      })
      .catch(() => {
        if (!cancelled) setQrSvg('');
      });

    return () => {
      cancelled = true;
    };
  }, [accent, activePayload, card.companyLogoUrl, open]);

  async function handleCopy() {
    const text = mode === 'vcard' ? vcardText : mode === 'viber' ? viberUri || shareUrl : shareUrl;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      onNotify?.(mode === 'vcard' ? 'vCard text copied.' : 'Share link copied to clipboard.');
      setTimeout(() => setCopied(false), 1800);
    }
  }

  function handleDownloadPng() {
    if (!qrPngUrl) return;
    const a = document.createElement('a');
    a.href = qrPngUrl;
    a.download = `${card.slug || 'card'}-${mode}-qr.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onNotify?.(`Downloaded ${mode.toUpperCase()} QR code (PNG).`);
  }

  function handleDownloadSvg() {
    if (!qrSvg) return;
    downloadTextFile(`${card.slug || 'card'}-${mode}-qr.svg`, qrSvg, 'image/svg+xml;charset=utf-8');
    onNotify?.(`Downloaded ${mode.toUpperCase()} QR code (SVG).`);
  }

  const tabs: Array<{ key: ShareMode; title: string; subtitle: string; Icon: typeof QrCode }> = [
    { key: 'link', title: 'Profile Link', subtitle: 'Card URL', Icon: QrCode },
    { key: 'vcard', title: 'Save to Phone', subtitle: 'Phone Contacts', Icon: Smartphone },
    { key: 'viber', title: 'Save to Viber', subtitle: 'Direct Viber Add', Icon: MessageCircle },
  ];

  const meta =
    mode === 'link'
      ? {
          heading: 'QR for Profile Link',
          desc: 'Scanning opens this interactive digital business card in any mobile browser.',
          fieldValue: shareUrl,
          copyLabel: 'Copy Link',
        }
      : mode === 'vcard'
        ? {
            heading: 'QR for Phone Contacts (vCard)',
            desc: 'Scanning immediately prompts iOS or Android to save this contact card offline.',
            fieldValue: `${card.displayName} · ${card.phone || card.email}`,
            copyLabel: 'Copy vCard',
          }
        : {
            heading: 'QR for Direct Viber Add',
            desc: viberUri
              ? `Scanning opens Viber directly to add ${viberNumber}.`
              : 'Add a Viber or mobile number in your card details to enable direct Viber QR.',
            fieldValue: viberUri || 'No Viber number set yet',
            copyLabel: 'Copy URI',
          };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Share ${card.displayName || 'Your'}'s Card`}
      subtitle="Choose how recipients scan and save this contact."
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        {/* 3-Mode Segmented Control */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80">
          {tabs.map(({ key, title, subtitle, Icon }) => {
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`px-2 py-2.5 rounded-lg text-center transition-all flex flex-col items-center gap-0.5 ${
                  active
                    ? 'bg-white dark:bg-zinc-900 shadow-xs'
                    : 'hover:bg-zinc-200/50 dark:hover:bg-zinc-700/40'
                }`}
              >
                <Icon
                  className="w-4 h-4"
                  style={{ color: active ? accent : undefined }}
                />
                <span
                  className={`text-[11px] font-semibold leading-tight ${
                    active ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                  style={active ? { color: accent } : undefined}
                >
                  {title}
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-tight hidden sm:block">
                  {subtitle}
                </span>
              </button>
            );
          })}
        </div>

        {/* Centered Branded QR Card */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="p-3 rounded-2xl bg-white border border-zinc-200 shadow-xs">
            {qrPngUrl ? (
              <img
                src={qrPngUrl}
                alt={meta.heading}
                className="w-56 h-56 sm:w-60 sm:h-60 object-contain"
              />
            ) : (
              <div className="w-56 h-56 sm:w-60 sm:h-60 flex items-center justify-center text-xs text-zinc-400">
                Generating branded QR...
              </div>
            )}
          </div>
          <div className="max-w-xs">
            <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {meta.heading}
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {meta.desc}
            </p>
          </div>
        </div>

        {/* Link / Value + Copy */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={meta.fieldValue}
            aria-label={meta.heading}
            className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-700 dark:text-zinc-300"
          />
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : meta.copyLabel}</span>
          </button>
        </div>

        {/* PNG & SVG Downloads */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!qrPngUrl}
            style={{ backgroundColor: accent }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            disabled={!qrSvg}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download SVG</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
