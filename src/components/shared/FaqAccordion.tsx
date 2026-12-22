import { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { FaqContentItem } from '../../i18n/types';
import { AppLink } from '../ui/Button';

export function FaqAccordion({
  items,
  defaultOpenId,
}: {
  items: readonly FaqContentItem[];
  defaultOpenId?: string;
}) {
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenId ? [defaultOpenId] : []);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const panelId = `faq-panel-${item.id}`;
        const buttonId = `faq-button-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(item.id)}
                className="flex min-h-14 w-full items-center justify-between gap-4 py-4 text-left font-medium text-ink hover:text-brand cursor-pointer cc-transition"
              >
                <span className="text-base leading-snug">{item.question}</span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-ink-muted transition-transform ${
                    isOpen ? 'rotate-180 text-brand' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </h3>
            {isOpen ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="pb-5 pr-8 text-sm leading-relaxed text-ink-secondary"
              >
                <p className="max-w-prose">{item.answer}</p>
                {item.relatedRoute && item.relatedLabel ? (
                  <AppLink
                    to={item.relatedRoute}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                  >
                    <span>{item.relatedLabel}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </AppLink>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
