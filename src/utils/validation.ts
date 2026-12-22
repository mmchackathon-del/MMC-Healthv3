export interface ContactFormInput {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export type ContactFormErrors = Partial<Record<keyof ContactFormInput, string>>;

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  storageMode: 'local-browser-phase1';
}

export interface FaqEntry {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  relatedRoute?: string;
  relatedLabel?: string;
}

export type FaqCategory = 'all' | 'general' | 'appointments' | 'privacy' | 'emergency' | 'roadmap';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Strips angle brackets, ASCII control characters, and trims whitespace so
 * user-provided text is safe for storage and rendering. React escapes text nodes
 * by default; this adds defense-in-depth before persistence.
 */
export function sanitizePlainText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

export function sanitizeSingleLine(raw: string): string {
  return sanitizePlainText(raw).replace(/\s+/g, ' ');
}

export interface ValidationMessageKeys {
  nameRequired: string;
  nameShort: string;
  nameLong: string;
  emailRequired: string;
  emailInvalid: string;
  subjectRequired: string;
  subjectShort: string;
  subjectLong: string;
  messageRequired: string;
  messageShort: string;
  messageLong: string;
}

export const DEFAULT_VALIDATION_MESSAGES: ValidationMessageKeys = {
  nameRequired: 'Please enter your full name.',
  nameShort: 'Name must be at least 2 characters.',
  nameLong: 'Name must be 100 characters or fewer.',
  emailRequired: 'Please enter your email address.',
  emailInvalid: 'Please enter a valid email address.',
  subjectRequired: 'Please enter a subject for your inquiry.',
  subjectShort: 'Subject must be at least 3 characters.',
  subjectLong: 'Subject must be 140 characters or fewer.',
  messageRequired: 'Please enter your message.',
  messageShort: 'Message must be at least 15 characters.',
  messageLong: 'Message must be 2,000 characters or fewer.',
};

export function validateContactForm(
  input: ContactFormInput,
  messages: ValidationMessageKeys = DEFAULT_VALIDATION_MESSAGES
): ContactFormErrors {
  const errors: ContactFormErrors = {};
  const name = sanitizeSingleLine(input.name);
  const email = sanitizeSingleLine(input.email);
  const subject = sanitizeSingleLine(input.subject);
  const message = sanitizePlainText(input.message);

  if (!name) {
    errors.name = messages.nameRequired;
  } else if (name.length < 2) {
    errors.name = messages.nameShort;
  } else if (name.length > 100) {
    errors.name = messages.nameLong;
  }

  if (!email) {
    errors.email = messages.emailRequired;
  } else if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = messages.emailInvalid;
  }

  if (!subject) {
    errors.subject = messages.subjectRequired;
  } else if (subject.length < 3) {
    errors.subject = messages.subjectShort;
  } else if (subject.length > 140) {
    errors.subject = messages.subjectLong;
  }

  if (!message) {
    errors.message = messages.messageRequired;
  } else if (message.length < 15) {
    errors.message = messages.messageShort;
  } else if (message.length > 2000) {
    errors.message = messages.messageLong;
  }

  return errors;
}

export function buildContactSubmission(input: ContactFormInput): ContactSubmission {
  const now = new Date();
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return {
    id: `CC-${now.getUTCFullYear()}-${suffix}`,
    name: sanitizeSingleLine(input.name),
    email: sanitizeSingleLine(input.email).toLowerCase(),
    subject: sanitizeSingleLine(input.subject),
    message: sanitizePlainText(input.message),
    createdAt: now.toISOString(),
    storageMode: 'local-browser-phase1',
  };
}

export function filterFaqEntries<T extends { category: FaqCategory; question: string; answer: string }>(
  entries: readonly T[],
  query: string,
  category: FaqCategory
): T[] {
  const normalizedQuery = sanitizeSingleLine(query).toLowerCase();
  return entries.filter((entry) => {
    const matchesCategory = category === 'all' || entry.category === category;
    if (!matchesCategory) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      entry.question.toLowerCase().includes(normalizedQuery) ||
      entry.answer.toLowerCase().includes(normalizedQuery)
    );
  });
}
