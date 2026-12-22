import type { DigitalBusinessCard, DigitalCardLink } from '../types/erp';

export const CARD_COLOR_SWATCHES = [
  { name: 'Terracotta', hex: '#c2410c' },
  { name: 'Royal Blue', hex: '#1d4ed8' },
  { name: 'Forest', hex: '#15803d' },
  { name: 'Slate', hex: '#334155' },
  { name: 'Plum', hex: '#7e22ce' },
  { name: 'Teal', hex: '#0f766e' },
  { name: 'Crimson', hex: '#be123c' },
  { name: 'Obsidian', hex: '#18181b' },
];

export const CARD_PLATFORM_OPTIONS: Array<{
  value: DigitalCardLink['platform'];
  label: string;
  placeholder: string;
}> = [
  { value: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/yourname' },
  { value: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourpage' },
  { value: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourhandle' },
  { value: 'twitter', label: 'X / Twitter', placeholder: 'https://x.com/yourhandle' },
  { value: 'github', label: 'GitHub', placeholder: 'https://github.com/username' },
  { value: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
  { value: 'telegram', label: 'Telegram', placeholder: 'https://t.me/username' },
  { value: 'viber', label: 'Viber', placeholder: 'viber://chat?number=+639171234567' },
  { value: 'calendar', label: 'Book a Meeting', placeholder: 'https://cal.com/yourname' },
  { value: 'website', label: 'Website', placeholder: 'https://yourcompany.com' },
  { value: 'custom', label: 'Custom Link', placeholder: 'https://example.com' },
];

export function buildCardShareUrl(slug: string): string {
  if (typeof window === 'undefined') return `?card=${encodeURIComponent(slug)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('card', slug);
  return url.toString();
}

function escapeVcf(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function generateVCardText(card: DigitalBusinessCard): string {
  const parts = card.displayName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] || card.displayName;
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  const shareUrl = buildCardShareUrl(card.slug);

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escapeVcf(lastName)};${escapeVcf(firstName)};;;`,
    `FN:${escapeVcf(card.displayName)}`,
  ];

  if (card.companyName) {
    lines.push(
      `ORG:${escapeVcf(card.companyName)}${card.department ? ';' + escapeVcf(card.department) : ''}`
    );
  }
  if (card.jobTitle) lines.push(`TITLE:${escapeVcf(card.jobTitle)}`);
  if (card.phone) lines.push(`TEL;TYPE=CELL,VOICE:${card.phone}`);
  if (card.email) lines.push(`EMAIL;TYPE=INTERNET,WORK:${card.email}`);
  if (card.website) lines.push(`URL:${card.website}`);
  lines.push(`URL;TYPE=DIGITAL_CARD:${shareUrl}`);
  if (card.address || card.location) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVcf(card.address || card.location)};;;;`);
  }
  const noteParts = [card.headline, card.bio, card.pronouns ? `Pronouns: ${card.pronouns}` : ''].filter(Boolean);
  if (noteParts.length > 0) {
    lines.push(`NOTE:${escapeVcf(noteParts.join(' — '))}`);
  }
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

export function downloadVCard(card: DigitalBusinessCard): void {
  const vcf = generateVCardText(card);
  const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${card.slug || 'contact'}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function generateEmailSignatureHtml(card: DigitalBusinessCard): string {
  const shareUrl = buildCardShareUrl(card.slug);
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const accent = /^#[0-9a-fA-F]{6}$/.test(card.accentColor) ? card.accentColor : '#c2410c';
  const contactRows: string[] = [];
  if (card.phone) {
    contactRows.push(`<a href="tel:${esc(card.phone)}" style="color:#3f3f46;text-decoration:none;">${esc(card.phone)}</a>`);
  }
  if (card.email) {
    contactRows.push(`<a href="mailto:${esc(card.email)}" style="color:#3f3f46;text-decoration:none;">${esc(card.email)}</a>`);
  }
  if (card.website) {
    contactRows.push(`<a href="${esc(card.website)}" style="color:${accent};text-decoration:none;">${esc(card.website.replace(/^https?:\/\//, ''))}</a>`);
  }

  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.45;color:#18181b;">
  <tr>
    <td style="padding-right:14px;border-right:2px solid ${accent};vertical-align:top;">
      <div style="font-size:15px;font-weight:700;color:#09090b;">${esc(card.displayName)}</div>
      ${card.jobTitle || card.department ? `<div style="font-size:12px;color:#52525b;">${esc([card.jobTitle, card.department].filter(Boolean).join(' · '))}</div>` : ''}
      ${card.companyName ? `<div style="font-size:12px;font-weight:600;color:${accent};margin-top:2px;">${esc(card.companyName)}</div>` : ''}
    </td>
    <td style="padding-left:14px;vertical-align:top;font-size:12px;color:#3f3f46;">
      ${contactRows.map((r) => `<div style="margin-bottom:2px;">${r}</div>`).join('\n      ')}
      <div style="margin-top:6px;">
        <a href="${esc(shareUrl)}" style="display:inline-block;padding:4px 10px;background:${accent};color:#ffffff;text-decoration:none;border-radius:4px;font-size:11px;font-weight:600;">View Digital Business Card</a>
      </div>
    </td>
  </tr>
</table>`;
}

/**
 * Compresses an uploaded image file to a lightweight data URL so it saves quickly in Cloudflare D1.
 */
export function compressImageFile(file: File, maxDimension = 560, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' && maxDimension <= 240 ? 'image/png' : 'image/jpeg';
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (/^(https?:|mailto:|tel:|viber:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function formatWhatsappHref(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
  return digits ? `https://wa.me/${digits}` : '#';
}
