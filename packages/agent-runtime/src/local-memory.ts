export type MemorySensitivity = "public" | "private" | "secret";

export type MemoryRecord = {
  id: string;
  createdAt: string;
  source: string;
  kind: "observation" | "fact" | "preference" | "session" | "system";
  text: string;
  tags: string[];
  sensitivity: MemorySensitivity;
  metadata: Record<string, unknown>;
};

export type MemoryIndexEntry = {
  tag: string;
  recordIds: string[];
};

export type LocalMemoryStore = {
  records: MemoryRecord[];
  index: MemoryIndexEntry[];
  digest: string;
};

export type MemorySearchResult = {
  record: MemoryRecord;
  score: number;
  matchedTags: string[];
};

const SECRET_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{12,}\b/g,
  /\b(?:api[_-]?key|token|password|secret)\s*[:=]\s*['"]?[^'"\s]+/gi,
  /\b\d{3}-\d{2}-\d{4}\b/g
];

const PRIVATE_PATTERNS = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /\b(?:\+?\d[\d\s().-]{7,}\d)\b/g
];

function normalizeTag(tag: string) {
  return tag.trim().toLowerCase().replace(/\s+/g, "_");
}

function uniqueSorted(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function classifySensitivity(text: string, requested?: MemorySensitivity): MemorySensitivity {
  if (requested) return requested;
  if (SECRET_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  })) return "secret";
  if (PRIVATE_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  })) return "private";
  return "public";
}

export function redactSensitiveText(text: string) {
  let redacted = text;
  for (const pattern of SECRET_PATTERNS) redacted = redacted.replace(pattern, "[redacted-secret]");
  for (const pattern of PRIVATE_PATTERNS) redacted = redacted.replace(pattern, "[redacted-private]");
  return redacted;
}

export function buildMemoryIndex(records: MemoryRecord[]): MemoryIndexEntry[] {
  const byTag = new Map<string, string[]>();
  for (const record of records) {
    for (const tag of record.tags) {
      const normalized = normalizeTag(tag);
      byTag.set(normalized, [...(byTag.get(normalized) ?? []), record.id]);
    }
  }
  return Array.from(byTag.entries())
    .map(([tag, recordIds]) => ({ tag, recordIds: uniqueSorted(recordIds) }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
}

export function buildMemoryDigest(records: MemoryRecord[], options: { includePrivate?: boolean } = {}) {
  const visibleRecords = records.filter((record) => options.includePrivate || record.sensitivity === "public");
  const recent = visibleRecords.slice(-5);
  const tags = uniqueSorted(visibleRecords.flatMap((record) => record.tags.map(normalizeTag))).slice(0, 12);
  return [
    `records=${visibleRecords.length}`,
    tags.length ? `tags=${tags.join(",")}` : "tags=none",
    ...recent.map((record) => `- ${record.kind}:${redactSensitiveText(record.text).slice(0, 120)}`)
  ].join("\n");
}

export function createLocalMemoryStore(records: MemoryRecord[] = []): LocalMemoryStore {
  const sortedRecords = [...records].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    records: sortedRecords,
    index: buildMemoryIndex(sortedRecords),
    digest: buildMemoryDigest(sortedRecords)
  };
}

export function appendMemoryRecord(
  store: LocalMemoryStore,
  input: {
    text: string;
    source: string;
    kind?: MemoryRecord["kind"];
    tags?: string[];
    sensitivity?: MemorySensitivity;
    metadata?: Record<string, unknown>;
    createdAt?: string;
    id?: string;
  }
): { store: LocalMemoryStore; record: MemoryRecord } {
  const createdAt = input.createdAt ?? new Date().toISOString();
  const record: MemoryRecord = {
    id: input.id ?? `mem_${createdAt.replace(/[-:.TZ]/g, "")}_${store.records.length + 1}`,
    createdAt,
    source: input.source,
    kind: input.kind ?? "observation",
    text: input.text,
    tags: uniqueSorted((input.tags ?? []).map(normalizeTag)),
    sensitivity: classifySensitivity(input.text, input.sensitivity),
    metadata: input.metadata ?? {}
  };
  const nextStore = createLocalMemoryStore([...store.records, record]);
  return { store: nextStore, record };
}

export function searchMemoryRecords(
  store: LocalMemoryStore,
  query: {
    text?: string;
    tags?: string[];
    includePrivate?: boolean;
    limit?: number;
  }
): MemorySearchResult[] {
  const terms = (query.text ?? "")
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean);
  const tags = (query.tags ?? []).map(normalizeTag);
  const limit = query.limit ?? 8;

  return store.records
    .filter((record) => query.includePrivate || record.sensitivity === "public")
    .map((record) => {
      const text = record.text.toLowerCase();
      const matchedTerms = terms.filter((term) => text.includes(term));
      const matchedTags = tags.filter((tag) => record.tags.includes(tag));
      const score = matchedTerms.length * 2 + matchedTags.length * 3 + (terms.length === 0 && tags.length === 0 ? 1 : 0);
      return { record, score, matchedTags };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || b.record.createdAt.localeCompare(a.record.createdAt))
    .slice(0, limit)
    .map((result) => ({
      ...result,
      record: {
        ...result.record,
        text: result.record.sensitivity === "public" ? result.record.text : redactSensitiveText(result.record.text)
      }
    }));
}

export function serializeMemoryRecordsJsonl(records: MemoryRecord[]) {
  return `${records.map((record) => JSON.stringify(record)).join("\n")}${records.length ? "\n" : ""}`;
}

export function parseMemoryRecordsJsonl(content: string): MemoryRecord[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as MemoryRecord);
}
