import type { SubmissionPayload } from '../shared/types';
import { inferPrimaryTopic } from '../shared/topic-map';

const ACCEPTED_TEXT = 'Accepted';
const DEFAULT_LANGUAGE = 'javascript';
const PAYLOAD_RETRY_MS = 500;
const PAYLOAD_MAX_ATTEMPTS = 10;
const DUPLICATE_WINDOW_MS = 15_000;

const isAcceptedNode = (node: Node) =>
  node.textContent?.trim().toLowerCase().includes(ACCEPTED_TEXT.toLowerCase());

const logCodeProbe = (stage: string, meta: Record<string, unknown>) => {
  console.debug('[leetcode-sync] code-probe', stage, meta);
};

const getLanguageInfo = () => {
  const languageBadge = document.querySelector('[data-cy="select-language"]');
  const raw = languageBadge?.textContent?.trim() ?? DEFAULT_LANGUAGE;
  const normalized = raw.toLowerCase();

  const value: SubmissionPayload['language'] = (() => {
    if (normalized.includes('python')) return 'python';
    if (normalized.includes('java') && !normalized.includes('javascript')) return 'java';
    if (normalized.includes('cpp') || normalized.includes('c++')) return 'cpp';
    if (normalized.includes('javascript') || normalized.includes('js')) return 'javascript';
    return DEFAULT_LANGUAGE as SubmissionPayload['language'];
  })();

  return { value, raw: normalized };
};

const getEditorCode = (slug: string, languageKey: string): string => {
  const models = (window as any).monaco?.editor?.getModels?.();
  const modelValue = models?.[0]?.getValue?.();
  if (typeof modelValue === 'string' && modelValue.trim()) {
    logCodeProbe('monaco-model', { slug, length: modelValue.length });
    return modelValue;
  }

  const textarea = document.querySelector<HTMLTextAreaElement>('.monaco-editor textarea');
  if (textarea?.value?.trim()) {
    logCodeProbe('monaco-textarea', { slug, length: textarea.value.length });
    return textarea.value;
  }

  const possibleKeys = new Set<string>();
  const normalizedLang = languageKey.replace(/\s+/g, '').toLowerCase();
  if (normalizedLang) {
    possibleKeys.add(`code:${slug}:${normalizedLang}`);
    if (normalizedLang === 'c++') possibleKeys.add(`code:${slug}:cpp`);
    if (normalizedLang === 'c#') possibleKeys.add(`code:${slug}:csharp`);
  }

  for (const key of possibleKeys) {
    const saved = localStorage.getItem(key);
    if (saved?.trim()) {
      logCodeProbe('localStorage-direct', { slug, key, length: saved.length });
      return saved;
    }
  }

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith(`code:${slug}:`)) {
      const saved = localStorage.getItem(key);
      if (saved?.trim()) {
        logCodeProbe('localStorage-scan', { slug, key, length: saved.length });
        return saved;
      }
    }
  }

  console.warn('[leetcode-sync] Unable to read code from editor or storage', {
    slug,
    normalizedLang,
  });
  return '';
};

const toTitleCaseFromSlug = (slug: string) =>
  slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const normalizeDifficulty = (value?: string): SubmissionPayload['difficulty'] => {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'easy') return 'Easy';
  if (normalized === 'hard') return 'Hard';
  return 'Medium';
};

const readDifficultyFromDom = (): SubmissionPayload['difficulty'] => {
  const candidates = Array.from(document.querySelectorAll('span, div, p'));
  for (const node of candidates) {
    const text = node.textContent?.trim();
    if (text === 'Easy' || text === 'Medium' || text === 'Hard') {
      return text;
    }
  }
  return 'Medium';
};

const getProblemMeta = () => {
  const nextData = (window as any).__NEXT_DATA__;
  const queries = nextData?.props?.pageProps?.dehydratedState?.queries ?? [];

  const findQuestion = () => {
    for (const query of queries) {
      const key = query?.queryKey;
      const stateData = query?.state?.data;
      const candidate = stateData?.question ?? stateData?.data?.question;

      if (candidate?.titleSlug) {
        return candidate;
      }

      if (
        Array.isArray(key) &&
        key.some((item: unknown) => String(item).toLowerCase().includes('questiondetail'))
      ) {
        return candidate;
      }
    }
    return null;
  };

  const question = findQuestion();
  const slugFromUrl = window.location.pathname.match(/\/problems\/([^/]+)/)?.[1];

  const ogTitle = document
    .querySelector('meta[property="og:title"]')
    ?.getAttribute('content')
    ?.replace(/\s*-\s*LeetCode\s*$/i, '')
    ?.trim();

  const titleFromDocument =
    document.title
      .replace(/\s*-\s*LeetCode\s*$/i, '')
      .replace(/^\d+\.\s*/, '')
      .trim() || undefined;

  const slug = question?.titleSlug ?? slugFromUrl;
  if (!slug) {
    return null;
  }

  const title = question?.title ?? ogTitle ?? titleFromDocument ?? toTitleCaseFromSlug(slug);

  const tags = question?.topicTags?.map((tag: any) => tag.name) ?? [];
  const problemIdFromTitle = document.title.match(/(\d+)\./)?.[1];
  const problemId = question?.questionFrontendId ?? problemIdFromTitle ?? slug;
  const difficulty = normalizeDifficulty(question?.difficulty ?? readDifficultyFromDom());

  console.debug('[leetcode-sync] problem-meta source', {
    hasQuestion: Boolean(question),
    slug,
    problemId,
    difficulty,
    tagsCount: tags.length,
  });

  return {
    problemId,
    title,
    slug,
    difficulty,
    tags,
    url: `https://leetcode.com/problems/${slug}/`,
  };
};

const buildPayload = (): SubmissionPayload | null => {
  const meta = getProblemMeta();
  if (!meta) {
    console.error('[leetcode-sync] Unable to read problem metadata from page');
    return null;
  }

  const { value: language, raw: languageRaw } = getLanguageInfo();
  const code = getEditorCode(meta.slug, languageRaw);
  if (!code) {
    console.error('[leetcode-sync] Unable to read code from editor/storage', {
      slug: meta.slug,
      languageRaw,
    });
    return null;
  }

  const timestamp = new Date().toISOString();
  const topicInference = inferPrimaryTopic(meta.tags);
  const primaryTopic = topicInference?.folder ?? 'misc';
  const primaryTopicLabel = topicInference?.topicLabel ?? 'General';

  return {
    problemId: meta.problemId,
    title: meta.title,
    slug: meta.slug,
    difficulty: meta.difficulty,
    tags: meta.tags,
    primaryTopic,
    primaryTopicLabel,
    problemUrl: meta.url,
    language,
    code,
    runtime: '',
    memory: '',
    timestamp,
  };
};

const notifyAccepted = () => {
  if ((notifyAccepted as any).inProgress) {
    return;
  }

  (notifyAccepted as any).inProgress = true;
  let attempts = 0;

  const tryNotify = () => {
    attempts += 1;
    const payload = buildPayload();

    if (!payload) {
      if (attempts < PAYLOAD_MAX_ATTEMPTS) {
        window.setTimeout(tryNotify, PAYLOAD_RETRY_MS);
      } else {
        console.warn('[leetcode-sync] payload missing after retries, skipping notify');
        (notifyAccepted as any).inProgress = false;
      }
      return;
    }

    const signature = `${payload.slug}:${payload.language}`;
    const now = Date.now();
    const lastSignature = (notifyAccepted as any).lastSignature as string | undefined;
    const lastSentAt = (notifyAccepted as any).lastSentAt as number | undefined;

    if (lastSignature === signature && lastSentAt && now - lastSentAt < DUPLICATE_WINDOW_MS) {
      console.debug('[leetcode-sync] Duplicate accepted event skipped', { signature });
      (notifyAccepted as any).inProgress = false;
      return;
    }

    console.info('[leetcode-sync] Accepted submission detected', {
      title: payload.title,
      slug: payload.slug,
      language: payload.language,
      attempts,
    });

    try {
      chrome.runtime.sendMessage({ type: 'submission:accepted', payload });
      (notifyAccepted as any).lastSignature = signature;
      (notifyAccepted as any).lastSentAt = now;
      console.debug('[leetcode-sync] Submission message sent to background');
    } catch (error) {
      console.error('[leetcode-sync] Failed to notify background', error);
    } finally {
      (notifyAccepted as any).inProgress = false;
    }
  };

  tryNotify();
};

const initObserver = () => {
  const target = document.body;
  if (!target) return;

  const observer = new MutationObserver((mutations) => {
    const accepted = mutations.some((mutation) => {
      if (mutation.type === 'childList') {
        return Array.from(mutation.addedNodes).some(isAcceptedNode);
      }
      if (mutation.type === 'characterData' && mutation.target) {
        return isAcceptedNode(mutation.target);
      }
      return false;
    });

    if (accepted) {
      notifyAccepted();
    }
  });

  observer.observe(target, {
    childList: true,
    subtree: true,
    characterData: true,
  });
};

console.info('[leetcode-sync] Content script initialized');
initObserver();
