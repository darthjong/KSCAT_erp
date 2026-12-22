import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Link2,
  Mail,
  Palette,
  Plus,
  QrCode,
  Save,
  Share2,
  Trash2,
  User,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  CARD_COLOR_SWATCHES,
  CARD_PLATFORM_OPTIONS,
  buildCardShareUrl,
  compressImageFile,
  downloadVCard,
  generateEmailSignatureHtml,
} from '../../lib/businessCard';
import { copyToClipboard, downloadTextFile } from '../../lib/cloudflareSql';
import { formatDateTime } from '../../lib/format';
import type {
  DigitalBusinessCard,
  DigitalCardLead,
  DigitalCardLink,
  DigitalCardTemplate,
  UserProfile,
} from '../../types/erp';
import { BusinessCardPreview } from './BusinessCardPreview';

type EditorSubTab = 'design' | 'details' | 'links' | 'share';

interface DigitalBusinessCardTabProps {
  currentUser: UserProfile;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const TEMPLATES: Array<{ id: DigitalCardTemplate; label: string; desc: string }> = [
  { id: 'wave', label: 'Classic Wave', desc: 'HiHello signature curved divider' },
  { id: 'editorial', label: 'Editorial Cut', desc: 'Diagonal architectural split' },
  { id: 'banner', label: 'Bold Banner', desc: 'Gradient full-width header' },
  { id: 'minimal', label: 'Minimal', desc: 'Clean square avatar & logo' },
];

export function DigitalBusinessCardTab({ currentUser, onNotify }: DigitalBusinessCardTabProps) {
  const [subTab, setSubTab] = useState<EditorSubTab>('design');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [leads, setLeads] = useState<DigitalCardLead[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSig, setCopiedSig] = useState(false);

  const [card, setCard] = useState<DigitalBusinessCard>({
    slug: currentUser.username || 'my-card',
    isPublished: true,
    template: 'wave',
    accentColor: '#c2410c',
    secondaryColor: '#18181b',
    displayName: currentUser.fullName,
    pronouns: '',
    jobTitle: currentUser.jobTitle || '',
    department: currentUser.department || '',
    companyName: 'KS Cross Asia Technologies Inc.',
    headline: '',
    bio: '',
    avatarUrl: '',
    coverUrl: '',
    companyLogoUrl: '/assets/aistudio/kscat_logo_5a3936b7.png',
    email: currentUser.email,
    phone: currentUser.phone || '',
    whatsapp: '',
    website: '',
    location: 'Metro Manila, Philippines',
    address: '',
    bookingUrl: '',
    links: [],
    viewCount: 0,
    vcfDownloads: 0,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ card: DigitalBusinessCard; leads: DigitalCardLead[]; isNew: boolean }>(
      '/api/profile/business-card'
    )
      .then((res) => {
        if (!active) return;
        setCard(res.card);
        setLeads(res.leads || []);
        setIsNew(Boolean(res.isNew));
      })
      .catch((err) => {
        if (!active) return;
        onNotify(err instanceof Error ? err.message : 'Unable to load your digital business card.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  const shareUrl = useMemo(() => buildCardShareUrl(card.slug || 'my-card'), [card.slug]);
  const signatureHtml = useMemo(() => generateEmailSignatureHtml(card), [card]);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [shareUrl]);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await apiRequest<{ card: DigitalBusinessCard }>('/api/profile/business-card', {
        method: 'PUT',
        body: card,
      });
      setCard(res.card);
      setIsNew(false);
      onNotify('Digital business card saved and published.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save digital business card.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(
    field: 'avatarUrl' | 'coverUrl' | 'companyLogoUrl',
    e: ChangeEvent<HTMLInputElement>,
    maxDim: number
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const compressed = await compressImageFile(file, maxDim, 0.82);
      setCard((prev) => ({ ...prev, [field]: compressed }));
      onNotify('Image added. Click "Save Card" to publish.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to process image.', 'error');
    }
  }

  function addLink() {
    const next: DigitalCardLink = {
      id: `link-${Date.now()}`,
      platform: 'linkedin',
      label: 'LinkedIn',
      url: '',
    };
    setCard((prev) => ({ ...prev, links: [...prev.links, next] }));
  }

  function updateLink(id: string, patch: Partial<DigitalCardLink>) {
    setCard((prev) => ({
      ...prev,
      links: prev.links.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }

  function removeLink(id: string) {
    setCard((prev) => ({
      ...prev,
      links: prev.links.filter((item) => item.id !== id),
    }));
  }

  async function handleDeleteLead(leadId: number) {
    try {
      await apiRequest(`/api/profile/business-card/leads/${leadId}`, { method: 'DELETE' });
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      onNotify('Contact removed from card inbox.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete contact.', 'error');
    }
  }

  function handleExportLeadsCsv() {
    const header = ['Name', 'Email', 'Phone', 'Company', 'Job Title', 'Notes', 'Received At'];
    const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = leads.map((l) =>
      [l.fullName, l.email, l.phone, l.company, l.jobTitle, l.notes, l.createdAt].map(esc).join(',')
    );
    downloadTextFile(`${card.slug}-leads.csv`, [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    onNotify('Downloaded exchanged contacts CSV.');
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center text-sm text-zinc-500">
        Loading your digital business card studio...
      </div>
    );
  }

  const editorTabs: Array<{ key: EditorSubTab; label: string; Icon: typeof Palette }> = [
    { key: 'design', label: 'Design', Icon: Palette },
    { key: 'details', label: 'Details', Icon: User },
    { key: 'links', label: 'Links', Icon: Link2 },
    { key: 'share', label: `Share & Leads (${leads.length})`, Icon: Share2 },
  ];

  return (
    <div className="space-y-5">
      {/* Studio Action Bar */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
              {isNew ? 'Create Your Digital Business Card' : 'Your Live Digital Business Card'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{card.viewCount} views</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{card.vcfDownloads} saves</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{leads.length} leads</span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 truncate font-mono">
            {shareUrl}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isNew && (
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Public Card</span>
            </a>
          )}
          <button
            type="button"
            onClick={async () => {
              const ok = await copyToClipboard(shareUrl);
              if (ok) {
                setCopiedLink(true);
                onNotify('Shareable card link copied.');
                setTimeout(() => setCopiedLink(false), 1800);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-700 hover:bg-orange-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : isNew ? 'Publish Card' : 'Save Card'}</span>
          </button>
        </div>
      </div>

      {/* Editor + Sticky Live Preview Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Editor Panel */}
        <div className="lg:col-span-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40 overflow-x-auto">
            {editorTabs.map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubTab(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subTab === key
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs border border-zinc-200/80 dark:border-zinc-700'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            {subTab === 'design' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-2">
                    Card Layout Template
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {TEMPLATES.map((tpl) => {
                      const active = card.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setCard((p) => ({ ...p, template: tpl.id }))}
                          className={`p-3 rounded-xl border text-left transition-colors ${
                            active
                              ? 'border-orange-600 bg-orange-50/60 dark:bg-orange-950/30'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {tpl.label}
                          </div>
                          <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                            {tpl.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-2">
                    Brand Accent Color
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {CARD_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setCard((p) => ({ ...p, accentColor: swatch.hex }))}
                        aria-label={swatch.name}
                        title={swatch.name}
                        style={{ backgroundColor: swatch.hex }}
                        className={`w-8 h-8 rounded-full transition-transform hover:scale-105 ${
                          card.accentColor.toLowerCase() === swatch.hex
                            ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-900'
                            : ''
                        }`}
                      />
                    ))}
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-mono cursor-pointer">
                      <input
                        type="color"
                        value={card.accentColor}
                        onChange={(e) => setCard((p) => ({ ...p, accentColor: e.target.value }))}
                        className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span>{card.accentColor}</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'avatarUrl' as const, label: 'Profile Photo', maxDim: 420, note: 'Square headshot' },
                    { key: 'coverUrl' as const, label: 'Cover Banner', maxDim: 820, note: '16:9 landscape' },
                    { key: 'companyLogoUrl' as const, label: 'Company Logo', maxDim: 240, note: 'PNG or JPG' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-2"
                    >
                      <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {item.label}
                      </div>
                      <label className="flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/50 hover:border-orange-500 cursor-pointer text-[11px] text-zinc-500">
                        <ImagePlus className="w-4 h-4" />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => void handleImageUpload(item.key, e, item.maxDim)}
                        />
                      </label>
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>{item.note}</span>
                        {card[item.key] && (
                          <button
                            type="button"
                            onClick={() => setCard((p) => ({ ...p, [item.key]: '' }))}
                            className="text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Custom Card URL Slug
                    </label>
                    <input
                      type="text"
                      value={card.slug}
                      onChange={(e) =>
                        setCard((p) => ({
                          ...p,
                          slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
                        }))
                      }
                      placeholder="your-name"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="inline-flex items-center gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={card.isPublished}
                        onChange={(e) => setCard((p) => ({ ...p, isPublished: e.target.checked }))}
                        className="rounded border-zinc-300 text-orange-600"
                      />
                      <span>Published &amp; publicly viewable via QR / link</span>
                    </label>
                  </div>
                </div>
              </>
            )}

            {subTab === 'details' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Full Display Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={card.displayName}
                      onChange={(e) => setCard((p) => ({ ...p, displayName: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Pronouns
                    </label>
                    <input
                      type="text"
                      value={card.pronouns}
                      onChange={(e) => setCard((p) => ({ ...p, pronouns: e.target.value }))}
                      placeholder="he/him"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Job Title
                    </label>
                    <input
                      type="text"
                      value={card.jobTitle}
                      onChange={(e) => setCard((p) => ({ ...p, jobTitle: e.target.value }))}
                      placeholder="Solutions Architect"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={card.department}
                      onChange={(e) => setCard((p) => ({ ...p, department: e.target.value }))}
                      placeholder="Enterprise Operations"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={card.companyName}
                      onChange={(e) => setCard((p) => ({ ...p, companyName: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Tagline / Headline
                    </label>
                    <input
                      type="text"
                      value={card.headline}
                      onChange={(e) => setCard((p) => ({ ...p, headline: e.target.value }))}
                      placeholder="Helping teams modernize ERP operations"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Short Bio
                  </label>
                  <textarea
                    rows={3}
                    value={card.bio}
                    onChange={(e) => setCard((p) => ({ ...p, bio: e.target.value }))}
                    placeholder="Tell new connections what you do and how you can help."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Work Email
                    </label>
                    <input
                      type="email"
                      value={card.email}
                      onChange={(e) => setCard((p) => ({ ...p, email: e.target.value }))}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Mobile / Direct Phone
                    </label>
                    <input
                      type="text"
                      value={card.phone}
                      onChange={(e) => setCard((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+63 917 555 0140"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      WhatsApp Number
                    </label>
                    <input
                      type="text"
                      value={card.whatsapp}
                      onChange={(e) => setCard((p) => ({ ...p, whatsapp: e.target.value }))}
                      placeholder="+63 917 555 0140"
                      className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Website
                    </label>
                    <input
                      type="text"
                      value={card.website}
                      onChange={(e) => setCard((p) => ({ ...p, website: e.target.value }))}
                      placeholder="https://yourcompany.com"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      Booking / Calendar URL
                    </label>
                    <input
                      type="text"
                      value={card.bookingUrl}
                      onChange={(e) => setCard((p) => ({ ...p, bookingUrl: e.target.value }))}
                      placeholder="https://cal.com/yourname"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                      City / Region
                    </label>
                    <input
                      type="text"
                      value={card.location}
                      onChange={(e) => setCard((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Metro Manila, Philippines"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Full Office Address
                  </label>
                  <input
                    type="text"
                    value={card.address}
                    onChange={(e) => setCard((p) => ({ ...p, address: e.target.value }))}
                    placeholder="BGC Corporate Center, Taguig, Metro Manila"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
              </div>
            )}

            {subTab === 'links' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Social &amp; Action Links
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Add LinkedIn, social profiles, portfolios, or scheduling links (up to 12).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addLink}
                    disabled={card.links.length >= 12}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                {card.links.length === 0 ? (
                  <div className="py-8 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500">
                    No links yet. Click &ldquo;Add Link&rdquo; to include your LinkedIn, Facebook, or portfolio.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {card.links.map((link) => {
                      const opt =
                        CARD_PLATFORM_OPTIONS.find((o) => o.value === link.platform) ??
                        CARD_PLATFORM_OPTIONS[0];
                      return (
                        <div
                          key={link.id}
                          className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                        >
                          <select
                            value={link.platform}
                            onChange={(e) => {
                              const nextPlat = e.target.value as DigitalCardLink['platform'];
                              const meta = CARD_PLATFORM_OPTIONS.find((o) => o.value === nextPlat);
                              updateLink(link.id, {
                                platform: nextPlat,
                                label: link.label || meta?.label || 'Link',
                              });
                            }}
                            className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                          >
                            {CARD_PLATFORM_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={link.label}
                            onChange={(e) => updateLink(link.id, { label: e.target.value })}
                            placeholder="Button label"
                            className="sm:col-span-3 px-2.5 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                          />
                          <input
                            type="url"
                            value={link.url}
                            onChange={(e) => updateLink(link.id, { url: e.target.value })}
                            placeholder={opt.placeholder}
                            className="sm:col-span-5 px-2.5 py-2 text-xs font-mono rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900"
                          />
                          <button
                            type="button"
                            onClick={() => removeLink(link.id)}
                            aria-label="Remove link"
                            className="sm:col-span-1 p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {subTab === 'share' && (
              <div className="space-y-6">
                {/* QR Code & vCard */}
                <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40">
                  <div className="p-2.5 rounded-xl bg-white border border-zinc-200 shrink-0">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="Card QR code" className="w-32 h-32" />
                    ) : (
                      <div className="w-32 h-32 flex items-center justify-center text-zinc-400">
                        <QrCode className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-2.5 text-center sm:text-left min-w-0">
                    <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Scannable QR Code &amp; Contact File
                    </h4>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Anyone who scans this QR code can view your card, save your contact to their phone (.vcf), and send their info right back to you.
                    </p>
                    <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!qrDataUrl) return;
                          const a = document.createElement('a');
                          a.href = qrDataUrl;
                          a.download = `${card.slug}-qr.png`;
                          a.click();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download QR PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadVCard(card)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download .vcf</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Email Signature Generator */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <Mail className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
                      <span>Email Signature HTML</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyToClipboard(signatureHtml);
                        if (ok) {
                          setCopiedSig(true);
                          onNotify('HTML email signature copied.');
                          setTimeout(() => setCopiedSig(false), 1800);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline"
                    >
                      {copiedSig ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSig ? 'Copied HTML' : 'Copy Signature HTML'}</span>
                    </button>
                  </div>
                  <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white text-zinc-900 overflow-x-auto">
                    <div className="flex items-start gap-3.5">
                      <div
                        className="pr-3.5 border-r-2 min-w-0"
                        style={{ borderColor: card.accentColor || '#c2410c' }}
                      >
                        <div className="text-sm font-bold text-zinc-900">{card.displayName}</div>
                        <div className="text-xs text-zinc-600">
                          {[card.jobTitle, card.department].filter(Boolean).join(' · ')}
                        </div>
                        <div
                          className="text-xs font-semibold mt-0.5"
                          style={{ color: card.accentColor || '#c2410c' }}
                        >
                          {card.companyName}
                        </div>
                      </div>
                      <div className="text-xs text-zinc-700 space-y-0.5">
                        {card.phone && <div className="font-mono">{card.phone}</div>}
                        {card.email && <div>{card.email}</div>}
                        <div
                          className="inline-block mt-1.5 px-2.5 py-1 rounded text-[11px] font-semibold text-white"
                          style={{ backgroundColor: card.accentColor || '#c2410c' }}
                        >
                          View Digital Business Card
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Exchanged Contacts Inbox */}
                <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Exchanged Contacts ({leads.length})
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        People who scanned your card and shared their details back.
                      </p>
                    </div>
                    {leads.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportLeadsCsv}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </button>
                    )}
                  </div>

                  {leads.length === 0 ? (
                    <div className="py-6 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-xs text-zinc-500">
                      No exchanged contacts yet. Share your card link or QR code to start capturing connections.
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                      {leads.map((lead) => (
                        <div key={lead.id} className="p-3.5 flex items-start justify-between gap-3 bg-white dark:bg-zinc-900">
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {lead.fullName}
                              {(lead.jobTitle || lead.company) && (
                                <span className="font-normal text-zinc-500">
                                  {' · '}
                                  {[lead.jobTitle, lead.company].filter(Boolean).join(' at ')}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-500 flex flex-wrap gap-2">
                              {lead.email && <span>{lead.email}</span>}
                              {lead.phone && <span>{lead.phone}</span>}
                              <span>{formatDateTime(lead.createdAt)}</span>
                            </div>
                            {lead.notes && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 pt-0.5">
                                {lead.notes}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLead(lead.id)}
                            aria-label={`Remove ${lead.fullName}`}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Live Card Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
          <div className="text-center text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Live Mobile Card Preview
          </div>
          <BusinessCardPreview
            card={card}
            onSaveContact={() => downloadVCard(card)}
            onExchangeContact={() => setSubTab('share')}
            onOpenQr={() => setSubTab('share')}
            onShare={async () => {
              const ok = await copyToClipboard(shareUrl);
              if (ok) onNotify('Card link copied to clipboard.');
            }}
            interactive
          />
        </div>
      </div>
    </div>
  );
}
