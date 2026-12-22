import QRCode from 'qrcode';
import type { DigitalBusinessCard, DigitalCardLink } from '../types/erp';

export type BannerEffectCategory = 'all' | 'motion' | 'weather' | 'fx';

export interface BannerEffectDefinition {
  id: string;
  label: string;
  desc: string;
  category: Exclude<BannerEffectCategory, 'all'>;
}

export const BANNER_EFFECTS: BannerEffectDefinition[] = [
  { id: 'none', label: 'Static (None)', desc: 'Clean photo or gradient with no overlay motion', category: 'motion' },
  { id: 'aurora_ribbon', label: 'Aurora Ribbon', desc: 'Sweeping luminous teal and violet light ribbons', category: 'weather' },
  { id: 'slice_cascade', label: 'Slice Cascade', desc: 'Vertical slice shimmer with gentle Ken Burns drift', category: 'motion' },
  { id: 'cinematic_pan', label: 'Cinematic Pan', desc: 'Smooth slow zoom and diagonal glide', category: 'motion' },
  { id: 'silk_wave', label: 'Silk Wave', desc: 'Fluid ribbon wave shimmer and light gleam', category: 'motion' },
  { id: 'curtain_split', label: 'Curtain Split', desc: 'Center-outward soft sheen unveil with gentle float', category: 'motion' },
  { id: 'parallax_glow', label: 'Parallax Glow', desc: 'Moving radial spotlight highlight sweep', category: 'motion' },
  { id: 'rainfall_mist', label: 'Rainfall & Mist', desc: 'Crisp diagonal rain streaks with soft mist', category: 'weather' },
  { id: 'gentle_snowfall', label: 'Gentle Snowfall', desc: 'Soft layered snowflakes drifting in winter breeze', category: 'weather' },
  { id: 'atmospheric_smoke', label: 'Atmospheric Smoke', desc: 'Soft volumetric mist plumes drifting smoothly', category: 'weather' },
  { id: 'fireworks_burst', label: 'Fireworks Burst', desc: 'Glowing spark bursts radiating gently across the top', category: 'fx' },
  { id: 'confetti_shower', label: 'Confetti Shower', desc: 'Festive translucent particles drifting downward', category: 'fx' },
];

export type CardThemeCategory = 'all' | 'corporate' | 'personal' | 'seasons' | 'events';

export interface CardThemePreset {
  id: string;
  label: string;
  desc: string;
  category: Exclude<CardThemeCategory, 'all'>;
  accent: string;
  secondary: string;
  gradient: string;
}

export const CARD_THEME_PRESETS: CardThemePreset[] = [
  {
    id: 'corporate_blue',
    label: 'Corporate Blue',
    desc: 'Signature corporate blue with crisp white surface',
    category: 'corporate',
    accent: '#0369a1',
    secondary: '#0f172a',
    gradient: 'linear-gradient(135deg, #0284c7 0%, #1d4ed8 100%)',
  },
  {
    id: 'executive_navy',
    label: 'Executive Navy',
    desc: 'Deep institutional navy for leadership & ops',
    category: 'corporate',
    accent: '#0f2f63',
    secondary: '#020617',
    gradient: 'linear-gradient(135deg, #0f2f63 0%, #1e3a8a 100%)',
  },
  {
    id: 'showroom_teal',
    label: 'Showroom Teal',
    desc: 'Refined slate-teal for retail & client teams',
    category: 'corporate',
    accent: '#0f766e',
    secondary: '#134e4a',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #115e59 100%)',
  },
  {
    id: 'obsidian_slate',
    label: 'Obsidian Slate',
    desc: 'Modern dark graphite card header',
    category: 'corporate',
    accent: '#18181b',
    secondary: '#334155',
    gradient: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
  },
  {
    id: 'warm_terracotta',
    label: 'Warm Terracotta',
    desc: 'Earthy sunlit clay & warm amber sophistication',
    category: 'corporate',
    accent: '#c2410c',
    secondary: '#7c2d12',
    gradient: 'linear-gradient(135deg, #c2410c 0%, #d97706 100%)',
  },
  {
    id: 'blush_coral',
    label: 'Blush Coral',
    desc: 'Soft rose-coral glow with expressive warmth',
    category: 'personal',
    accent: '#e11d48',
    secondary: '#fb7185',
    gradient: 'linear-gradient(135deg, #be123c 0%, #fb7185 100%)',
  },
  {
    id: 'lavender_dusk',
    label: 'Lavender Dusk',
    desc: 'Calm periwinkle-violet with creative polish',
    category: 'personal',
    accent: '#7c3aed',
    secondary: '#4c1d95',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #a78bfa 100%)',
  },
  {
    id: 'sage_botanical',
    label: 'Sage Botanical',
    desc: 'Grounded eucalyptus & sage for calm clarity',
    category: 'personal',
    accent: '#15803d',
    secondary: '#14532d',
    gradient: 'linear-gradient(135deg, #166534 0%, #4ade80 100%)',
  },
  {
    id: 'royal_plum',
    label: 'Royal Plum',
    desc: 'Rich jewel-toned plum with poised character',
    category: 'personal',
    accent: '#7e22ce',
    secondary: '#581c87',
    gradient: 'linear-gradient(135deg, #6b21a8 0%, #c084fc 100%)',
  },
  {
    id: 'summer_coast',
    label: 'Summer Coast',
    desc: 'Bright sky cyan sweeping into deep ocean blue',
    category: 'seasons',
    accent: '#0369a1',
    secondary: '#0e7490',
    gradient: 'linear-gradient(135deg, #06b6d4 0%, #0369a1 100%)',
  },
  {
    id: 'autumn_amber',
    label: 'Autumn Amber',
    desc: 'Harvest copper and golden dusk horizon',
    category: 'seasons',
    accent: '#b45309',
    secondary: '#78350f',
    gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 100%)',
  },
  {
    id: 'winter_frost',
    label: 'Winter Frost',
    desc: 'Crisp glacier blue and cool steel mist',
    category: 'seasons',
    accent: '#475569',
    secondary: '#1e3a5f',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #334155 100%)',
  },
  {
    id: 'champagne_gold',
    label: 'Champagne Gold',
    desc: 'Elevated metallic gold & charcoal for summits',
    category: 'events',
    accent: '#a16207',
    secondary: '#18181b',
    gradient: 'linear-gradient(135deg, #854d0e 0%, #eab308 100%)',
  },
  {
    id: 'festive_crimson',
    label: 'Festive Crimson',
    desc: 'Celebration ruby red with deep garnet depth',
    category: 'events',
    accent: '#b91c1c',
    secondary: '#450a0a',
    gradient: 'linear-gradient(135deg, #991b1b 0%, #ef4444 100%)',
  },
  {
    id: 'emerald_gala',
    label: 'Emerald Gala',
    desc: 'Vibrant emerald green for launches & events',
    category: 'events',
    accent: '#047857',
    secondary: '#064e3b',
    gradient: 'linear-gradient(135deg, #065f46 0%, #10b981 100%)',
  },
];

export const DEFAULT_SKY_BANNER_URL =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 360'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230c4a6e'/%3E%3Cstop offset='50%25' stop-color='%230284c7'/%3E%3Cstop offset='100%25' stop-color='%2338bdf8'/%3E%3C/linearGradient%3E%3CradialGradient id='s' cx='75%25' cy='25%25' r='45%25'%3E%3Cstop offset='0%25' stop-color='rgba(255,255,255,0.42)'/%3E%3Cstop offset='100%25' stop-color='rgba(255,255,255,0)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='800' height='360' fill='url(%23g)'/%3E%3Crect width='800' height='360' fill='url(%23s)'/%3E%3Cpath d='M0 290 Q 200 220 400 265 T 800 240 L 800 360 L 0 360 Z' fill='rgba(255,255,255,0.14)'/%3E%3Cpath d='M0 315 Q 250 260 500 300 T 800 275 L 800 360 L 0 360 Z' fill='rgba(15,23,42,0.18)'/%3E%3C/svg%3E";

export const CARD_COLOR_SWATCHES = CARD_THEME_PRESETS.slice(0, 8).map((p) => ({
  name: p.label,
  hex: p.accent,
}));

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

export function buildCardShareUrl(slug: string, useShort = false, shortCode?: string): string {
  const token = useShort && shortCode ? shortCode : slug;
  if (typeof window === 'undefined') return `?card=${encodeURIComponent(token)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('card', token);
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

  const accent = /^#[0-9a-fA-F]{6}$/.test(card.accentColor) ? card.accentColor : '#0369a1';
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

export function compressImageFile(file: File, maxDimension = 640, quality = 0.84): Promise<string> {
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

export function formatViberHref(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '#';
  return `viber://chat?number=${encodeURIComponent(digits)}`;
}

export function formatViberAddUri(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (!digits) return '';
  return `viber://add?number=${digits.replace(/^\+/, '')}`;
}

/**
 * Generates a brand-colored QR code PNG Data URL with optional centered company logo overlay.
 */
export async function generateBrandedQrPng(
  payload: string,
  accentHex = '#0369a1',
  logoUrl?: string,
  size = 512
): Promise<string> {
  const dark = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#0369a1';
  const baseDataUrl = await QRCode.toDataURL(payload, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark, light: '#ffffff' },
  });

  if (!logoUrl) return baseDataUrl;

  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(baseDataUrl);
      return;
    }
    const qrImg = new Image();
    qrImg.onload = () => {
      ctx.drawImage(qrImg, 0, 0, size, size);
      const logoImg = new Image();
      logoImg.crossOrigin = 'anonymous';
      logoImg.onload = () => {
        const boxW = Math.round(size * 0.28);
        const boxH = Math.round(size * 0.16);
        const x = Math.round((size - boxW) / 2);
        const y = Math.round((size - boxH) / 2);
        const r = Math.round(boxH * 0.45);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x - 6, y - 6, boxW + 12, boxH + 12, r);
        ctx.fill();
        ctx.strokeStyle = '#e4e4e7';
        ctx.lineWidth = 2;
        ctx.stroke();

        const ratio = Math.min(boxW / logoImg.width, boxH / logoImg.height);
        const dw = logoImg.width * ratio;
        const dh = logoImg.height * ratio;
        ctx.drawImage(logoImg, (size - dw) / 2, (size - dh) / 2, dw, dh);
        try {
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(baseDataUrl);
        }
      };
      logoImg.onerror = () => resolve(baseDataUrl);
      logoImg.src = logoUrl;
    };
    qrImg.onerror = () => resolve(baseDataUrl);
    qrImg.src = baseDataUrl;
  });
}

/**
 * Generates a clean vector SVG string for downloading crisp scalable QR codes.
 */
export async function generateBrandedQrSvg(payload: string, accentHex = '#0369a1'): Promise<string> {
  const dark = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#0369a1';
  return QRCode.toString(payload, {
    type: 'svg',
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark, light: '#ffffff' },
  });
}
