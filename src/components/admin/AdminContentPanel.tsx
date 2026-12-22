import React, { useEffect, useState } from 'react';
import { BookOpen, FileText, Megaphone, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  createOrUpdateAnnouncement,
  deleteAnnouncement,
  deleteCmsFaq,
  fetchAdminAnnouncements,
  fetchAdminCmsFaqs,
  fetchAdminHelpArticles,
  saveCmsFaq,
  saveCmsHelpArticle,
} from '../../lib/adminService';
import { validateAnnouncementInput, validateCmsFaqInput } from '../../utils/adminUtils';
import type {
  AnnouncementCategory,
  CmsFaqRecord,
  CmsHelpArticleRecord,
  PlatformAnnouncementRecord,
} from '../../types/database';
import { Button } from '../ui/Button';

export function AdminContentPanel() {
  const { p8, pushToast } = useApp();
  const { user } = useAuth();
  const [section, setSection] = useState<'announcements' | 'faqs' | 'help'>('announcements');

  const [announcements, setAnnouncements] = useState<PlatformAnnouncementRecord[]>([]);
  const [faqs, setFaqs] = useState<CmsFaqRecord[]>([]);
  const [articles, setArticles] = useState<CmsHelpArticleRecord[]>([]);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annSummary, setAnnSummary] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('update');
  const [annPublished, setAnnPublished] = useState(true);

  // FAQ form
  const [faqCategory, setFaqCategory] = useState<CmsFaqRecord['category']>('general');
  const [faqQEn, setFaqQEn] = useState('');
  const [faqAEn, setFaqAEn] = useState('');
  const [faqQNe, setFaqQNe] = useState('');
  const [faqANe, setFaqANe] = useState('');
  const [faqRoute, setFaqRoute] = useState('/hospitals');

  // Help article form
  const [artSlug, setArtSlug] = useState('');
  const [artTitleEn, setArtTitleEn] = useState('');
  const [artBodyEn, setArtBodyEn] = useState('');
  const [artTitleNe, setArtTitleNe] = useState('');
  const [artBodyNe, setArtBodyNe] = useState('');

  const loadAll = async () => {
    const [aRes, fRes, hRes] = await Promise.all([
      fetchAdminAnnouncements(),
      fetchAdminCmsFaqs(),
      fetchAdminHelpArticles(),
    ]);
    if (aRes.ok && aRes.data) setAnnouncements(aRes.data);
    if (fRes.ok && fRes.data) setFaqs(fRes.data);
    if (hRes.ok && hRes.data) setArticles(hRes.data);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const validation = validateAnnouncementInput({
      title: annTitle,
      summary: annSummary,
      category: annCategory,
    });
    if (!validation.valid) {
      pushToast({ title: validation.error ?? 'Invalid announcement fields.', tone: 'error' });
      return;
    }
    const res = await createOrUpdateAnnouncement({
      actorId: user.id,
      title: annTitle,
      summary: annSummary,
      category: annCategory,
      isPublished: annPublished,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Unable to save announcement.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Announcement saved.', tone: 'success' });
    setAnnTitle('');
    setAnnSummary('');
    await loadAll();
  };

  const handleToggleAnnouncement = async (item: PlatformAnnouncementRecord) => {
    if (!user) return;
    const res = await createOrUpdateAnnouncement({
      id: item.id,
      actorId: user.id,
      title: item.title,
      summary: item.summary,
      category: item.category,
      isPublished: !item.is_published,
    });
    if (res.ok) await loadAll();
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCmsFaqInput({
      question_en: faqQEn,
      answer_en: faqAEn,
      question_ne: faqQNe,
      answer_ne: faqANe,
    });
    if (!validation.valid) {
      pushToast({ title: validation.error ?? 'Invalid FAQ fields.', tone: 'error' });
      return;
    }
    const res = await saveCmsFaq({
      category: faqCategory,
      questionEn: faqQEn,
      answerEn: faqAEn,
      questionNe: faqQNe,
      answerNe: faqANe,
      relatedRoute: faqRoute,
      isPublished: true,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Unable to save FAQ.', tone: 'error' });
      return;
    }
    pushToast({ title: 'FAQ published.', tone: 'success' });
    setFaqQEn('');
    setFaqAEn('');
    setFaqQNe('');
    setFaqANe('');
    await loadAll();
  };

  const handleToggleFaq = async (item: CmsFaqRecord) => {
    const res = await saveCmsFaq({
      id: item.id,
      category: item.category,
      questionEn: item.question_en,
      answerEn: item.answer_en,
      questionNe: item.question_ne,
      answerNe: item.answer_ne,
      relatedRoute: item.related_route ?? undefined,
      isPublished: !item.is_published,
    });
    if (res.ok) await loadAll();
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artSlug.trim() || !artTitleEn.trim() || !artBodyEn.trim()) {
      pushToast({ title: 'Slug, English title, and body are required.', tone: 'error' });
      return;
    }
    const res = await saveCmsHelpArticle({
      slug: artSlug,
      titleEn: artTitleEn,
      bodyEn: artBodyEn,
      titleNe: artTitleNe || artTitleEn,
      bodyNe: artBodyNe || artBodyEn,
      isPublished: true,
    });
    if (!res.ok) {
      pushToast({ title: res.error ?? 'Unable to save help article.', tone: 'error' });
      return;
    }
    pushToast({ title: 'Help article saved.', tone: 'success' });
    setArtSlug('');
    setArtTitleEn('');
    setArtBodyEn('');
    setArtTitleNe('');
    setArtBodyNe('');
    await loadAll();
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSection('announcements')}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium cursor-pointer ${
            section === 'announcements'
              ? 'border-brand bg-brand-soft text-brand-strong'
              : 'border-border bg-surface text-ink-secondary'
          }`}
        >
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          <span>Announcements ({announcements.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('faqs')}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium cursor-pointer ${
            section === 'faqs'
              ? 'border-brand bg-brand-soft text-brand-strong'
              : 'border-border bg-surface text-ink-secondary'
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>FAQs ({faqs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSection('help')}
          className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium cursor-pointer ${
            section === 'help'
              ? 'border-brand bg-brand-soft text-brand-strong'
              : 'border-border bg-surface text-ink-secondary'
          }`}
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Help Articles ({articles.length})</span>
        </button>
      </div>

      {section === 'announcements' ? (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleSaveAnnouncement(e)} className="space-y-4 rounded-xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">{p8.admin.contentTab.announcementsHeading}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement headline..."
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink sm:col-span-2"
              />
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="update">Platform Update</option>
                <option value="feature">Feature Release</option>
                <option value="service">Service Notice</option>
                <option value="maintenance">Maintenance Notice</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={annSummary}
              onChange={(e) => setAnnSummary(e.target.value)}
              placeholder="Concise public summary shown on the SwasthyaSetu Homepage..."
              className="w-full rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={annPublished}
                  onChange={(e) => setAnnPublished(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                <span>Publish immediately to Homepage</span>
              </label>
              <Button type="submit" size="sm" variant="primary">
                {p8.admin.contentTab.createBtn}
              </Button>
            </div>
          </form>

          {announcements.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
              {p8.admin.contentTab.emptyAnnouncements}
            </div>
          ) : (
            <div className="space-y-3">
              {announcements.map((item) => (
                <div key={item.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-ink">{item.title}</p>
                    <p className="mt-1 text-xs text-ink-secondary">{item.summary}</p>
                    <p className="mt-1 text-[11px] uppercase text-ink-muted">
                      {item.category} · {item.is_published ? 'Published' : 'Draft'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleToggleAnnouncement(item)}
                    >
                      {item.is_published ? p8.admin.contentTab.unpublishBtn : p8.admin.contentTab.publishBtn}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void deleteAnnouncement(item.id).then(() => loadAll())}
                      aria-label="Delete announcement"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink-muted hover:text-emergency cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {section === 'faqs' ? (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleSaveFaq(e)} className="space-y-4 rounded-xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">{p8.admin.contentTab.faqsHeading}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={faqCategory}
                onChange={(e) => setFaqCategory(e.target.value as CmsFaqRecord['category'])}
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="general">General</option>
                <option value="appointments">Appointments</option>
                <option value="privacy">Privacy</option>
                <option value="emergency">Emergency</option>
                <option value="roadmap">Roadmap</option>
              </select>
              <input
                type="text"
                value={faqRoute}
                onChange={(e) => setFaqRoute(e.target.value)}
                placeholder="Related route (e.g. /hospitals)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <input
                type="text"
                value={faqQEn}
                onChange={(e) => setFaqQEn(e.target.value)}
                placeholder="Question (English)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <input
                type="text"
                value={faqQNe}
                onChange={(e) => setFaqQNe(e.target.value)}
                placeholder="प्रश्न (नेपाली)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <textarea
                rows={3}
                value={faqAEn}
                onChange={(e) => setFaqAEn(e.target.value)}
                placeholder="Answer (English)"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
              />
              <textarea
                rows={3}
                value={faqANe}
                onChange={(e) => setFaqANe(e.target.value)}
                placeholder="उत्तर (नेपाली)"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
              />
            </div>
            <Button type="submit" size="sm" variant="primary">
              {p8.admin.contentTab.createBtn}
            </Button>
          </form>

          {faqs.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
              {p8.admin.contentTab.emptyFaqs}
            </div>
          ) : (
            <div className="space-y-3">
              {faqs.map((f) => (
                <div key={f.id} className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-ink">{f.question_en}</p>
                    <p className="mt-1 text-xs text-ink-muted">{f.question_ne}</p>
                    <p className="mt-1 text-xs text-ink-secondary">{f.answer_en}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => void handleToggleFaq(f)}>
                      {f.is_published ? p8.admin.contentTab.unpublishBtn : p8.admin.contentTab.publishBtn}
                    </Button>
                    <button
                      type="button"
                      onClick={() => void deleteCmsFaq(f.id).then(() => loadAll())}
                      aria-label="Delete FAQ"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-ink-muted hover:text-emergency cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {section === 'help' ? (
        <div className="space-y-6">
          <form onSubmit={(e) => void handleSaveArticle(e)} className="space-y-3 rounded-xl border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">{p8.admin.contentTab.helpArticlesHeading}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={artSlug}
                onChange={(e) => setArtSlug(e.target.value)}
                placeholder="article-slug (e.g. verification-guide)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink sm:col-span-2"
              />
              <input
                type="text"
                value={artTitleEn}
                onChange={(e) => setArtTitleEn(e.target.value)}
                placeholder="Title (English)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <input
                type="text"
                value={artTitleNe}
                onChange={(e) => setArtTitleNe(e.target.value)}
                placeholder="शीर्षक (नेपाली)"
                className="min-h-10 rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
              />
              <textarea
                rows={3}
                value={artBodyEn}
                onChange={(e) => setArtBodyEn(e.target.value)}
                placeholder="Article content (English)"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
              />
              <textarea
                rows={3}
                value={artBodyNe}
                onChange={(e) => setArtBodyNe(e.target.value)}
                placeholder="लेख सामग्री (नेपाली)"
                className="rounded-lg border border-border-strong bg-canvas px-3 py-2 text-sm text-ink"
              />
            </div>
            <Button type="submit" size="sm" variant="primary">
              {p8.admin.contentTab.createBtn}
            </Button>
          </form>

          {articles.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-ink-muted">
              {p8.admin.contentTab.emptyArticles}
            </div>
          ) : (
            <div className="space-y-3">
              {articles.map((art) => (
                <div key={art.id} className="rounded-xl border border-border bg-surface p-4">
                  <p className="text-sm font-semibold text-ink">{art.title_en}</p>
                  <p className="mt-1 text-xs text-ink-muted">{art.slug}</p>
                  <p className="mt-1.5 text-xs text-ink-secondary">{art.body_en}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
