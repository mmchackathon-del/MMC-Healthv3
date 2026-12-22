import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchPublishedCmsFaqs } from '../lib/adminService';
import type { CmsFaqRecord } from '../types/database';
import type { FaqContentItem } from '../i18n/types';
import { filterFaqEntries, type FaqCategory } from '../utils/validation';
import { FaqAccordion } from '../components/shared/FaqAccordion';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Feedback';

const FAQ_CATEGORIES: readonly FaqCategory[] = [
  'all',
  'general',
  'appointments',
  'privacy',
  'emergency',
  'roadmap',
] as const;

export function FaqPage() {
  const { t, language } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FaqCategory>('all');
  const [cmsFaqs, setCmsFaqs] = useState<CmsFaqRecord[]>([]);

  useEffect(() => {
    void fetchPublishedCmsFaqs().then((res) => {
      if (res.ok && res.data) setCmsFaqs(res.data);
    });
  }, []);

  const allFaqs = useMemo(() => {
    const mappedCms: FaqContentItem[] = cmsFaqs.map((item) => ({
      id: `cms-${item.id}`,
      category: item.category,
      question: language === 'ne' ? item.question_ne : item.question_en,
      answer: language === 'ne' ? item.answer_ne : item.answer_en,
      relatedRoute: (item.related_route ?? undefined) as FaqContentItem['relatedRoute'],
      relatedLabel:
        language === 'ne'
          ? item.related_label_ne ?? undefined
          : item.related_label_en ?? undefined,
    }));
    return [...mappedCms, ...t.faqSection.items];
  }, [cmsFaqs, language, t.faqSection.items]);

  const filtered = useMemo(
    () => filterFaqEntries(allFaqs, query, category),
    [allFaqs, query, category]
  );

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-brand">{t.nav.faq}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {t.faqSection.pageHeading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          {t.faqSection.pageDescription}
        </p>
      </header>

      <section className="mt-8 space-y-5">
        <div>
          <label htmlFor="faq-search" className="block text-sm font-medium text-ink">
            {t.faqSection.searchLabel}
          </label>
          <div className="relative mt-2">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              id="faq-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.faqSection.searchPlaceholder}
              className="min-h-12 w-full rounded-lg border border-border-strong bg-surface pl-10 pr-11 text-base text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25"
            />
            {query ? (
              <button
                type="button"
                aria-label={t.common.clear}
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div role="group" aria-label={t.faqSection.categoryLabel} className="flex flex-wrap gap-2">
          {FAQ_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className={`min-h-10 rounded-lg border px-3.5 text-sm font-medium cursor-pointer cc-transition ${
                  active
                    ? 'border-brand bg-brand-soft text-brand-strong'
                    : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                {t.faqSection.categories[cat]}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-8" aria-live="polite">
        {filtered.length > 0 ? (
          <FaqAccordion items={filtered} defaultOpenId={filtered[0]?.id} />
        ) : (
          <EmptyState
            title={t.faqSection.emptyTitle}
            description={t.faqSection.emptyDescription}
            action={
              <Button variant="outline" size="sm" onClick={resetFilters}>
                {t.faqSection.resetFilters}
              </Button>
            }
          />
        )}
      </section>
    </div>
  );
}
