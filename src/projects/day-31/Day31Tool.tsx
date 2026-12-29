import React, { useState, useMemo } from 'react';
import {
  Search,
  Braces,
  Copy,
  Check,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Code2,
  ListTree,
  Minimize2,
  Maximize2,
  Clock,
  BookOpen,
} from 'lucide-react';

interface MatchResult {
  path: string;
  value: unknown;
}

interface PresetItem {
  id: string;
  name: string;
  description: string;
  defaultQuery: string;
  quickQueries: Array<{ label: string; query: string }>;
  json: string;
}

const PRESETS: PresetItem[] = [
  {
    id: 'ecommerce',
    name: 'E-Commerce Store',
    description: 'Nested catalog with books, bicycles, prices, and ratings',
    defaultQuery: '$.store.book[?(@.price < 15 && @.inStock == true)].title',
    quickQueries: [
      { label: 'In-stock < $15', query: '$.store.book[?(@.price < 15 && @.inStock == true)].title' },
      { label: 'All titles', query: '$.store.book[*].title' },
      { label: 'Last 2 books', query: '$.store.book[-2:]' },
      { label: 'All prices (deep)', query: '$..price' },
      { label: 'Regex author', query: '$.store.book[?(@.author =~ /tolkien|herbert/i)]' },
    ],
    json: JSON.stringify(
      {
        store: {
          name: 'DevBooks & Gear',
          currency: 'USD',
          book: [
            {
              category: 'sci-fi',
              author: 'Frank Herbert',
              title: 'Dune',
              price: 12.99,
              rating: 4.9,
              inStock: true,
              tags: ['classic', 'space'],
            },
            {
              category: 'fantasy',
              author: 'J. R. R. Tolkien',
              title: 'The Hobbit',
              price: 14.5,
              rating: 4.8,
              inStock: true,
              tags: ['adventure'],
            },
            {
              category: 'systems',
              author: 'Martin Kleppmann',
              title: 'Designing Data-Intensive Applications',
              price: 38.0,
              rating: 5.0,
              inStock: true,
              tags: ['distributed', 'databases', 'architecture'],
            },
            {
              category: 'fiction',
              author: 'George Orwell',
              title: '1984',
              price: 9.99,
              rating: 4.7,
              inStock: false,
              tags: ['dystopian'],
            },
          ],
          bicycle: {
            color: 'emerald',
            price: 499.0,
            inStock: true,
          },
        },
      },
      null,
      2
    ),
  },
  {
    id: 'github',
    name: 'GitHub API Events',
    description: 'Repository push & PR event stream',
    defaultQuery: '$.events[?(@.type == "PullRequestEvent")].payload.title',
    quickQueries: [
      { label: 'PR titles', query: '$.events[?(@.type == "PullRequestEvent")].payload.title' },
      { label: 'All actors', query: '$.events[*].actor.login' },
      { label: 'Deep repo names', query: '$..repo.name' },
      { label: 'High-commit pushes', query: '$.events[?(@.payload.commits.length > 1)]' },
    ],
    json: JSON.stringify(
      {
        org: 'acme-labs',
        events: [
          {
            id: 'evt_101',
            type: 'PushEvent',
            actor: { login: 'alice', role: 'maintainer' },
            repo: { name: 'acme-labs/core-api' },
            payload: {
              ref: 'refs/heads/main',
              commits: [
                { sha: 'a1b2c3', message: 'feat: add rate limiter middleware' },
                { sha: 'd4e5f6', message: 'test: cover burst edge cases' },
              ],
            },
          },
          {
            id: 'evt_102',
            type: 'PullRequestEvent',
            actor: { login: 'bob', role: 'contributor' },
            repo: { name: 'acme-labs/web-ui' },
            payload: {
              action: 'opened',
              number: 412,
              title: 'feat(ui): dark mode token contrast',
            },
          },
          {
            id: 'evt_103',
            type: 'PullRequestEvent',
            actor: { login: 'carol', role: 'maintainer' },
            repo: { name: 'acme-labs/core-api' },
            payload: {
              action: 'merged',
              number: 415,
              title: 'fix(auth): validate JWT audience claim',
            },
          },
        ],
      },
      null,
      2
    ),
  },
  {
    id: 'k8s',
    name: 'Kubernetes Pod Spec',
    description: 'Container images, resource limits, and env vars',
    defaultQuery: '$.spec.containers[*].image',
    quickQueries: [
      { label: 'Container images', query: '$.spec.containers[*].image' },
      { label: 'All env names', query: '$..env[*].name' },
      { label: 'Containers w/ port 8080', query: '$.spec.containers[?(@.ports[0].containerPort == 8080)].name' },
      { label: 'Memory limits', query: '$..resources.limits.memory' },
    ],
    json: JSON.stringify(
      {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: {
          name: 'checkout-service-7d9f',
          namespace: 'production',
          labels: { app: 'checkout', tier: 'backend' },
        },
        spec: {
          containers: [
            {
              name: 'api',
              image: 'ghcr.io/acme/checkout:v2.4.1',
              ports: [{ containerPort: 8080 }],
              resources: { limits: { cpu: '500m', memory: '512Mi' } },
              env: [
                { name: 'NODE_ENV', value: 'production' },
                { name: 'LOG_LEVEL', value: 'info' },
              ],
            },
            {
              name: 'metrics-sidecar',
              image: 'prom/statsd-exporter:v0.26.0',
              ports: [{ containerPort: 9102 }],
              resources: { limits: { cpu: '100m', memory: '128Mi' } },
              env: [{ name: 'STATSD_PORT', value: '9125' }],
            },
          ],
        },
      },
      null,
      2
    ),
  },
  {
    id: 'users',
    name: 'SaaS User Directory',
    description: 'Team members with plans, roles, and active status',
    defaultQuery: '$.users[?(@.active == true && @.plan != "free")].email',
    quickQueries: [
      { label: 'Active paid emails', query: '$.users[?(@.active == true && @.plan != "free")].email' },
      { label: 'Admins only', query: '$.users[?(@.role == "admin")]' },
      { label: 'First & last user', query: '$.users[0,-1].name' },
      { label: 'All emails (deep)', query: '$..email' },
    ],
    json: JSON.stringify(
      {
        tenant: 'daily-dev-lab',
        users: [
          { id: 1, name: 'Elena Vance', email: 'elena@acme.dev', role: 'admin', plan: 'enterprise', active: true },
          { id: 2, name: 'Marcus Chen', email: 'marcus@acme.dev', role: 'editor', plan: 'pro', active: true },
          { id: 3, name: 'Priya Nair', email: 'priya@acme.dev', role: 'viewer', plan: 'free', active: true },
          { id: 4, name: 'Liam OConnor', email: 'liam@acme.dev', role: 'editor', plan: 'pro', active: false },
          { id: 5, name: 'Sofia Rossi', email: 'sofia@acme.dev', role: 'admin', plan: 'enterprise', active: true },
        ],
      },
      null,
      2
    ),
  },
];

const CHEATSHEET = [
  { syntax: '$', desc: 'Root object or array' },
  { syntax: '.key / ["key"]', desc: 'Child property lookup' },
  { syntax: '..key', desc: 'Recursive descent (any depth)' },
  { syntax: '* / [*]', desc: 'Wildcard all properties / elements' },
  { syntax: '[0, -1]', desc: 'Index or negative index from end' },
  { syntax: '[0:3:1]', desc: 'Array slice [start:end:step]' },
  { syntax: '[?(@.x < 10)]', desc: 'Filter predicate with @ current item' },
  { syntax: '[?(@.s =~ /re/i)]', desc: 'Regex filter match' },
];

type Segment =
  | { type: 'child'; key: string }
  | { type: 'wildcard' }
  | { type: 'recursive'; key: string | '*' }
  | { type: 'indices'; indices: number[] }
  | { type: 'slice'; start?: number; end?: number; step: number }
  | { type: 'unionKeys'; keys: string[] }
  | { type: 'filter'; expr: string };

function formatCanonicalPath(parts: Array<string | number>): string {
  let out = '$';
  for (const part of parts) {
    if (typeof part === 'number') {
      out += `[${part}]`;
    } else {
      out += `['${part.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}']`;
    }
  }
  return out;
}

function parseJsonPath(rawQuery: string): Segment[] {
  const q = rawQuery.trim();
  if (!q.startsWith('$')) {
    throw new Error('JSONPath expression must start with "$"');
  }

  const segments: Segment[] = [];
  let i = 1;

  const readIdent = (): string => {
    const start = i;
    while (i < q.length && !['.', '['].includes(q[i])) {
      i++;
    }
    return q.slice(start, i);
  };

  while (i < q.length) {
    if (q[i] === '.') {
      if (q[i + 1] === '.') {
        i += 2;
        if (i >= q.length) throw new Error('Unexpected end after ".."');
        if (q[i] === '[') {
          segments.push({ type: 'recursive', key: '*' });
          continue;
        }
        const ident = readIdent();
        if (!ident) throw new Error('Expected property name or "*" after ".."');
        segments.push({ type: 'recursive', key: ident === '*' ? '*' : ident });
      } else {
        i += 1;
        if (i >= q.length) throw new Error('Unexpected trailing "."');
        const ident = readIdent();
        if (!ident) throw new Error('Expected property name after "."');
        if (ident === '*') {
          segments.push({ type: 'wildcard' });
        } else {
          segments.push({ type: 'child', key: ident });
        }
      }
    } else if (q[i] === '[') {
      let depth = 1;
      let inSingle = false;
      let inDouble = false;
      let inRegex = false;
      let j = i + 1;

      while (j < q.length && depth > 0) {
        const ch = q[j];
        const prev = q[j - 1];
        if (inSingle) {
          if (ch === "'" && prev !== '\\') inSingle = false;
        } else if (inDouble) {
          if (ch === '"' && prev !== '\\') inDouble = false;
        } else if (inRegex) {
          if (ch === '/' && prev !== '\\') inRegex = false;
        } else {
          if (ch === "'") inSingle = true;
          else if (ch === '"') inDouble = true;
          else if (ch === '/' && q.slice(i + 1, j).trim().endsWith('=~')) inRegex = true;
          else if (ch === '[') depth++;
          else if (ch === ']') depth--;
        }
        j++;
      }

      if (depth !== 0) throw new Error('Unclosed "[" in JSONPath');
      const inner = q.slice(i + 1, j - 1).trim();
      i = j;

      if (!inner) throw new Error('Empty bracket "[]"');

      if (inner === '*') {
        segments.push({ type: 'wildcard' });
      } else if (inner.startsWith('?(') && inner.endsWith(')')) {
        segments.push({ type: 'filter', expr: inner.slice(2, -1).trim() });
      } else if (inner.includes(':') && !inner.startsWith("'") && !inner.startsWith('"')) {
        const parts = inner.split(':').map((s) => s.trim());
        if (parts.length > 3) throw new Error(`Invalid slice "[${inner}]"`);
        const start = parts[0] === '' ? undefined : Number(parts[0]);
        const end = parts[1] === '' ? undefined : Number(parts[1]);
        const step = parts[2] === undefined || parts[2] === '' ? 1 : Number(parts[2]);
        if (
          (start !== undefined && Number.isNaN(start)) ||
          (end !== undefined && Number.isNaN(end)) ||
          Number.isNaN(step) ||
          step === 0
        ) {
          throw new Error(`Invalid slice bounds "[${inner}]"`);
        }
        segments.push({ type: 'slice', start, end, step });
      } else if (
        (inner.startsWith("'") && inner.endsWith("'")) ||
        (inner.startsWith('"') && inner.endsWith('"'))
      ) {
        const keyParts = inner.split(',').map((part) => {
          const t = part.trim();
          if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
            return t.slice(1, -1);
          }
          throw new Error(`Invalid quoted key "${t}"`);
        });
        if (keyParts.length === 1) {
          segments.push({ type: 'child', key: keyParts[0] });
        } else {
          segments.push({ type: 'unionKeys', keys: keyParts });
        }
      } else {
        const numParts = inner.split(',').map((s) => {
          const n = Number(s.trim());
          if (!Number.isInteger(n)) throw new Error(`Invalid array index "${s.trim()}"`);
          return n;
        });
        segments.push({ type: 'indices', indices: numParts });
      }
    } else {
      throw new Error(`Unexpected character "${q[i]}" at position ${i}`);
    }
  }

  return segments;
}

function resolveAtPath(rootItem: unknown, exprPath: string): unknown {
  let current: unknown = rootItem;
  let i = 1;
  while (i < exprPath.length) {
    if (current === null || current === undefined) return undefined;
    if (exprPath[i] === '.') {
      i++;
      const start = i;
      while (i < exprPath.length && exprPath[i] !== '.' && exprPath[i] !== '[') i++;
      const key = exprPath.slice(start, i);
      if (key === 'length' && (Array.isArray(current) || typeof current === 'string')) {
        current = current.length;
      } else if (typeof current === 'object' && !Array.isArray(current)) {
        current = (current as Record<string, unknown>)[key];
      } else {
        return undefined;
      }
    } else if (exprPath[i] === '[') {
      const close = exprPath.indexOf(']', i);
      if (close === -1) return undefined;
      const inner = exprPath.slice(i + 1, close).trim();
      i = close + 1;
      if ((inner.startsWith("'") && inner.endsWith("'")) || (inner.startsWith('"') && inner.endsWith('"'))) {
        const k = inner.slice(1, -1);
        current = typeof current === 'object' && current !== null ? (current as Record<string, unknown>)[k] : undefined;
      } else {
        const idx = Number(inner);
        if (Array.isArray(current) && Number.isInteger(idx)) {
          const norm = idx < 0 ? current.length + idx : idx;
          current = current[norm];
        } else {
          return undefined;
        }
      }
    } else {
      return undefined;
    }
  }
  return current;
}

function parseFilterLiteral(token: string, item: unknown): unknown {
  const t = token.trim();
  if (t.startsWith('@')) return resolveAtPath(item, t);
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
    return t.slice(1, -1);
  }
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (t === 'undefined') return undefined;
  if (t !== '' && !Number.isNaN(Number(t))) return Number(t);
  return t;
}

function splitTopLevelLogical(expr: string, op: '||' | '&&'): string[] {
  const parts: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let parenDepth = 0;
  let bracketDepth = 0;
  let last = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = expr[i - 1];
    if (inSingle) {
      if (ch === "'" && prev !== '\\') inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && prev !== '\\') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth--;
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth--;
    else if (parenDepth === 0 && bracketDepth === 0 && expr.slice(i, i + 2) === op) {
      parts.push(expr.slice(last, i).trim());
      i++;
      last = i + 1;
    }
  }
  parts.push(expr.slice(last).trim());
  return parts;
}

function evaluateFilter(expr: string, item: unknown): boolean {
  let clean = expr.trim();
  while (clean.startsWith('(') && clean.endsWith(')')) {
    let depth = 0;
    let wrapped = true;
    for (let i = 0; i < clean.length - 1; i++) {
      if (clean[i] === '(') depth++;
      else if (clean[i] === ')') depth--;
      if (depth === 0) {
        wrapped = false;
        break;
      }
    }
    if (wrapped) clean = clean.slice(1, -1).trim();
    else break;
  }

  const orParts = splitTopLevelLogical(clean, '||');
  if (orParts.length > 1) {
    return orParts.some((p) => evaluateFilter(p, item));
  }

  const andParts = splitTopLevelLogical(clean, '&&');
  if (andParts.length > 1) {
    return andParts.every((p) => evaluateFilter(p, item));
  }

  if (clean.startsWith('!')) {
    return !evaluateFilter(clean.slice(1), item);
  }

  const regexMatch = clean.match(/^(@[^\s]+)\s*=~\s*\/(.+)\/([gimsuy]*)$/);
  if (regexMatch) {
    const leftVal = resolveAtPath(item, regexMatch[1]);
    if (typeof leftVal !== 'string') return false;
    try {
      const re = new RegExp(regexMatch[2], regexMatch[3]);
      return re.test(leftVal);
    } catch {
      return false;
    }
  }

  const ops = ['===', '!==', '==', '!=', '<=', '>=', '<', '>'] as const;
  for (const op of ops) {
    const idx = clean.indexOf(op);
    if (idx !== -1) {
      const left = parseFilterLiteral(clean.slice(0, idx), item);
      const right = parseFilterLiteral(clean.slice(idx + op.length), item);
      switch (op) {
        case '===':
          return left === right;
        case '!==':
          return left !== right;
        case '==':
          return left === right;
        case '!=':
          return left !== right;
        case '<':
          return typeof left === 'number' && typeof right === 'number' && left < right;
        case '<=':
          return typeof left === 'number' && typeof right === 'number' && left <= right;
        case '>':
          return typeof left === 'number' && typeof right === 'number' && left > right;
        case '>=':
          return typeof left === 'number' && typeof right === 'number' && left >= right;
      }
    }
  }

  if (clean.startsWith('@')) {
    return Boolean(resolveAtPath(item, clean));
  }
  return false;
}

function runJsonPath(root: unknown, query: string): MatchResult[] {
  const segments = parseJsonPath(query);
  let candidates: Array<{ value: unknown; pathParts: Array<string | number> }> = [
    { value: root, pathParts: [] },
  ];

  const collectRecursive = (
    node: unknown,
    pathParts: Array<string | number>,
    targetKey: string | '*',
    out: Array<{ value: unknown; pathParts: Array<string | number> }>
  ) => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      if (targetKey === '*') {
        node.forEach((el, idx) => {
          out.push({ value: el, pathParts: [...pathParts, idx] });
        });
      }
      node.forEach((el, idx) => {
        collectRecursive(el, [...pathParts, idx], targetKey, out);
      });
    } else {
      const obj = node as Record<string, unknown>;
      for (const [k, v] of Object.entries(obj)) {
        if (targetKey === '*' || k === targetKey) {
          out.push({ value: v, pathParts: [...pathParts, k] });
        }
        collectRecursive(v, [...pathParts, k], targetKey, out);
      }
    }
  };

  for (const seg of segments) {
    const next: Array<{ value: unknown; pathParts: Array<string | number> }> = [];

    for (const cand of candidates) {
      const val = cand.value;
      if (val === null || typeof val !== 'object') continue;

      if (seg.type === 'child') {
        if (!Array.isArray(val) && Object.prototype.hasOwnProperty.call(val, seg.key)) {
          next.push({
            value: (val as Record<string, unknown>)[seg.key],
            pathParts: [...cand.pathParts, seg.key],
          });
        }
      } else if (seg.type === 'unionKeys') {
        if (!Array.isArray(val)) {
          for (const k of seg.keys) {
            if (Object.prototype.hasOwnProperty.call(val, k)) {
              next.push({
                value: (val as Record<string, unknown>)[k],
                pathParts: [...cand.pathParts, k],
              });
            }
          }
        }
      } else if (seg.type === 'wildcard') {
        if (Array.isArray(val)) {
          val.forEach((el, idx) => next.push({ value: el, pathParts: [...cand.pathParts, idx] }));
        } else {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            next.push({ value: v, pathParts: [...cand.pathParts, k] });
          }
        }
      } else if (seg.type === 'indices') {
        if (Array.isArray(val)) {
          for (const rawIdx of seg.indices) {
            const idx = rawIdx < 0 ? val.length + rawIdx : rawIdx;
            if (idx >= 0 && idx < val.length) {
              next.push({ value: val[idx], pathParts: [...cand.pathParts, idx] });
            }
          }
        }
      } else if (seg.type === 'slice') {
        if (Array.isArray(val)) {
          const len = val.length;
          const step = seg.step;
          let start = seg.start === undefined ? (step > 0 ? 0 : len - 1) : seg.start < 0 ? len + seg.start : seg.start;
          let end = seg.end === undefined ? (step > 0 ? len : -1) : seg.end < 0 ? len + seg.end : seg.end;
          if (step > 0) {
            start = Math.max(0, start);
            end = Math.min(len, end);
            for (let idx = start; idx < end; idx += step) {
              next.push({ value: val[idx], pathParts: [...cand.pathParts, idx] });
            }
          } else {
            start = Math.min(len - 1, start);
            end = Math.max(-1, end);
            for (let idx = start; idx > end; idx += step) {
              next.push({ value: val[idx], pathParts: [...cand.pathParts, idx] });
            }
          }
        }
      } else if (seg.type === 'filter') {
        if (Array.isArray(val)) {
          val.forEach((el, idx) => {
            if (evaluateFilter(seg.expr, el)) {
              next.push({ value: el, pathParts: [...cand.pathParts, idx] });
            }
          });
        } else {
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            if (evaluateFilter(seg.expr, v)) {
              next.push({ value: v, pathParts: [...cand.pathParts, k] });
            }
          }
        }
      } else if (seg.type === 'recursive') {
        collectRecursive(val, cand.pathParts, seg.key, next);
      }
    }

    candidates = next;
  }

  return candidates.map((c) => ({
    path: formatCanonicalPath(c.pathParts),
    value: c.value,
  }));
}

export const Day31Tool: React.FC = () => {
  const [presetId, setPresetId] = useState<string>(PRESETS[0].id);
  const [jsonInput, setJsonInput] = useState<string>(PRESETS[0].json);
  const [queryInput, setQueryInput] = useState<string>(PRESETS[0].defaultQuery);
  const [viewTab, setViewTab] = useState<'values' | 'paths' | 'both'>('values');
  const [showCheatsheet, setShowCheatsheet] = useState<boolean>(false);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === presetId) ?? PRESETS[0],
    [presetId]
  );

  const parsedPayload = useMemo(() => {
    try {
      const data = JSON.parse(jsonInput);
      return { ok: true as const, data, error: null };
    } catch (err) {
      return {
        ok: false as const,
        data: null,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax',
      };
    }
  }, [jsonInput]);

  const evalResult = useMemo(() => {
    if (!parsedPayload.ok) {
      return { ok: false as const, matches: [] as MatchResult[], error: 'Fix JSON syntax errors first', durationMs: 0 };
    }
    const t0 = performance.now();
    try {
      const matches = runJsonPath(parsedPayload.data, queryInput);
      const durationMs = Math.round((performance.now() - t0) * 100) / 100;
      return { ok: true as const, matches, error: null, durationMs };
    } catch (err) {
      return {
        ok: false as const,
        matches: [] as MatchResult[],
        error: err instanceof Error ? err.message : 'Invalid JSONPath query',
        durationMs: 0,
      };
    }
  }, [parsedPayload, queryInput]);

  const formattedValues = useMemo(() => {
    return JSON.stringify(
      evalResult.matches.map((m) => m.value),
      null,
      2
    );
  }, [evalResult.matches]);

  const handleLoadPreset = (preset: PresetItem) => {
    setPresetId(preset.id);
    setJsonInput(preset.json);
    setQueryInput(preset.defaultQuery);
  };

  const handleFormatJson = (minify: boolean) => {
    if (!parsedPayload.ok) return;
    setJsonInput(JSON.stringify(parsedPayload.data, null, minify ? 0 : 2));
  };

  const handleCopyResult = () => {
    const text =
      viewTab === 'paths'
        ? evalResult.matches.map((m) => m.path).join('\n')
        : formattedValues;
    navigator.clipboard.writeText(text);
    setCopiedResult(true);
    setTimeout(() => setCopiedResult(false), 1800);
  };

  const snippetCode = `// Evaluate JSONPath against parsed API payload
const query = ${JSON.stringify(queryInput)};
const matches = runJsonPath(payload, query);
console.log(\`Found \${matches.length} match(es):\`, matches.map(m => m.value));`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(snippetCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Preset Bar & Cheatsheet Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Payloads:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleLoadPreset(preset)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                presetId === preset.id
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>

        <button
          onClick={() => setShowCheatsheet((s) => !s)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
            showCheatsheet
              ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-300'
              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          {showCheatsheet ? 'Hide Syntax Guide' : 'Syntax Cheatsheet'}
        </button>
      </div>

      {showCheatsheet && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-900/80 border border-cyan-500/30 rounded-xl p-3">
          {CHEATSHEET.map((item) => (
            <div key={item.syntax} className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="font-mono text-xs font-bold text-cyan-300">{item.syntax}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
            </div>
          ))}
        </div>
      )}

      {/* Query Expression Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-emerald-400" />
            JSONPath Query Expression
          </label>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            {evalResult.ok ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {evalResult.matches.length} {evalResult.matches.length === 1 ? 'match' : 'matches'}
              </span>
            ) : (
              <span className="flex items-center gap-1 text-rose-400">
                <AlertCircle className="w-3.5 h-3.5" />
                Parse Error
              </span>
            )}
            <span className="flex items-center gap-1 text-slate-400">
              <Clock className="w-3 h-3" /> {evalResult.durationMs} ms
            </span>
          </div>
        </div>

        <input
          type="text"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="$.store.book[*].title"
          spellCheck={false}
          className={`w-full bg-slate-950 border rounded-lg px-3.5 py-2.5 font-mono text-xs sm:text-sm text-emerald-300 outline-none transition-colors ${
            evalResult.ok ? 'border-slate-700 focus:border-emerald-500' : 'border-rose-500/60'
          }`}
        />

        {/* Quick Query Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mr-1">
            Quick Queries:
          </span>
          {activePreset.quickQueries.map((qq) => (
            <button
              key={qq.query}
              onClick={() => setQueryInput(qq.query)}
              className={`px-2 py-1 rounded-md text-[11px] border transition-colors ${
                queryInput === qq.query
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {qq.label}
            </button>
          ))}
        </div>

        {!evalResult.ok && (
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-mono">{evalResult.error}</span>
          </div>
        )}
      </div>

      {/* Dual-Pane JSON Input & Query Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: JSON Input */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Braces className="w-3.5 h-3.5 text-cyan-400" />
              JSON Payload
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleFormatJson(false)}
                disabled={!parsedPayload.ok}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-[11px] text-slate-300 flex items-center gap-1 transition-colors"
                title="Pretty print JSON"
              >
                <Maximize2 className="w-3 h-3" /> Format
              </button>
              <button
                onClick={() => handleFormatJson(true)}
                disabled={!parsedPayload.ok}
                className="px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-[11px] text-slate-300 flex items-center gap-1 transition-colors"
                title="Minify JSON"
              >
                <Minimize2 className="w-3 h-3" /> Minify
              </button>
            </div>
          </div>

          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            spellCheck={false}
            rows={16}
            className={`w-full flex-1 bg-slate-950 border rounded-lg p-3 font-mono text-xs text-slate-200 outline-none resize-y leading-relaxed ${
              parsedPayload.ok ? 'border-slate-800 focus:border-cyan-500' : 'border-rose-500/60'
            }`}
          />

          {!parsedPayload.ok && (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2 text-[11px] font-mono text-rose-300">
              JSON Error: {parsedPayload.error}
            </div>
          )}
        </div>

        {/* Right: Matched Values & Paths */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <ListTree className="w-3.5 h-3.5 text-emerald-400" />
              Evaluation Output
            </span>

            <div className="flex items-center gap-2">
              <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                {(['values', 'paths', 'both'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setViewTab(tab)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium capitalize transition-colors ${
                      viewTab === tab
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                onClick={handleCopyResult}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 flex items-center gap-1 transition-colors"
              >
                {copiedResult ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedResult ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-auto max-h-[380px] space-y-3">
            {evalResult.matches.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-xs text-slate-500 font-mono">
                {evalResult.ok ? '[]  // No matching nodes found' : '// Waiting for valid JSON & query'}
              </div>
            ) : viewTab === 'values' ? (
              <pre className="font-mono text-xs text-emerald-300 leading-relaxed whitespace-pre-wrap break-words">
                {formattedValues}
              </pre>
            ) : viewTab === 'paths' ? (
              <div className="space-y-1.5">
                {evalResult.matches.map((m, idx) => (
                  <div
                    key={`${m.path}-${idx}`}
                    className="px-2.5 py-1.5 rounded-md bg-slate-900 border border-slate-800 font-mono text-xs text-cyan-300 flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{m.path}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">#{idx}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {evalResult.matches.map((m, idx) => (
                  <div
                    key={`${m.path}-${idx}`}
                    className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1"
                  >
                    <div className="font-mono text-[11px] text-cyan-300 truncate">{m.path}</div>
                    <pre className="font-mono text-xs text-emerald-300 whitespace-pre-wrap break-words">
                      {JSON.stringify(m.value, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Code Export Snippet */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Code2 className="w-4 h-4 text-emerald-400" />
            TypeScript Usage Snippet
          </span>
          <button
            onClick={handleCopyCode}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 transition-colors"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Copied' : 'Copy'}
          </button>
        </div>
        <pre className="p-3 bg-slate-950 border border-slate-800/80 rounded-lg font-mono text-xs text-emerald-300 overflow-x-auto">
          {snippetCode}
        </pre>
      </div>
    </div>
  );
};
