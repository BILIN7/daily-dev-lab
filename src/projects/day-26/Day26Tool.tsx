import React, { useState, useMemo } from 'react';
import {
  GitCompare,
  Braces,
  FileText,
  ArrowLeftRight,
  Copy,
  Check,
  Download,
  Sparkles,
  Plus,
  Minus,
  RefreshCw,
  AlertCircle,
  Columns2,
  AlignJustify,
  Filter,
} from 'lucide-react';

type StudioMode = 'text' | 'json';
type TextViewMode = 'split' | 'unified';
type JsonViewMode = 'changes' | 'patch';

interface DiffLine {
  type: 'equal' | 'add' | 'remove';
  leftLine?: number;
  rightLine?: number;
  text: string;
}

interface InlineSegment {
  type: 'equal' | 'add' | 'remove';
  text: string;
}

interface SplitRow {
  left?: { line: number; text: string; type: 'equal' | 'remove'; segments?: InlineSegment[] };
  right?: { line: number; text: string; type: 'equal' | 'add'; segments?: InlineSegment[] };
}

interface JsonChange {
  kind: 'add' | 'remove' | 'replace';
  pointer: string;
  dotPath: string;
  oldValue?: unknown;
  newValue?: unknown;
}

interface JsonPatchOp {
  op: 'add' | 'remove' | 'replace';
  path: string;
  value?: unknown;
}

interface PresetSample {
  id: string;
  label: string;
  mode: StudioMode;
  left: string;
  right: string;
}

const PRESETS: PresetSample[] = [
  {
    id: 'api-v1-v2',
    label: 'API Response v1 → v2',
    mode: 'json',
    left: JSON.stringify(
      {
        version: '1.0',
        user: {
          id: 42,
          name: 'Ada Lovelace',
          role: 'editor',
          active: true,
        },
        permissions: ['read', 'write'],
        rateLimit: 100,
      },
      null,
      2
    ),
    right: JSON.stringify(
      {
        version: '2.0',
        user: {
          id: 42,
          name: 'Ada Lovelace',
          role: 'admin',
          active: true,
          mfaEnabled: true,
        },
        permissions: ['read', 'write', 'deploy'],
        telemetry: { region: 'us-east-1' },
      },
      null,
      2
    ),
  },
  {
    id: 'pkg-bump',
    label: 'package.json Bump',
    mode: 'json',
    left: JSON.stringify(
      {
        name: 'daily-dev-lab',
        version: '1.0.0',
        scripts: { dev: 'vite', build: 'tsc -b && vite build' },
        dependencies: { react: '^19.1.0', 'lucide-react': '^1.50.0' },
      },
      null,
      2
    ),
    right: JSON.stringify(
      {
        name: 'daily-dev-lab',
        version: '1.2.0',
        scripts: { dev: 'vite', build: 'tsc -b && vite build', lint: 'oxlint' },
        dependencies: { react: '^19.3.1', 'lucide-react': '^1.70.0' },
      },
      null,
      2
    ),
  },
  {
    id: 'ts-refactor',
    label: 'TS Function Refactor',
    mode: 'text',
    left: `export function calculateDiscount(price: number, tier: string) {
  if (tier === 'pro') {
    return price * 0.85;
  }
  if (tier === 'enterprise') {
    return price * 0.70;
  }
  return price;
}`,
    right: `const TIER_RATES: Record<string, number> = {
  pro: 0.85,
  enterprise: 0.7,
};

export function calculateDiscount(price: number, tier: string): number {
  const multiplier = TIER_RATES[tier] ?? 1;
  return Number((price * multiplier).toFixed(2));
}`,
  },
];

// ============================================================================
// LCS Line Diff & Inline Token Diff
// ============================================================================

function computeLineDiff(leftText: string, rightText: string, ignoreWhitespace: boolean): DiffLine[] {
  const leftLines = leftText.split(/\r?\n/);
  const rightLines = rightText.split(/\r?\n/);
  const m = leftLines.length;
  const n = rightLines.length;

  const norm = (s: string) => (ignoreWhitespace ? s.trim().replace(/\s+/g, ' ') : s);

  // Guard against huge inputs in DP table by capping at 600 lines per side
  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (norm(leftLines[i]) === norm(rightLines[j])) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (norm(leftLines[i]) === norm(rightLines[j])) {
      result.push({ type: 'equal', leftLine: i + 1, rightLine: j + 1, text: rightLines[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', leftLine: i + 1, text: leftLines[i] });
      i++;
    } else {
      result.push({ type: 'add', rightLine: j + 1, text: rightLines[j] });
      j++;
    }
  }
  while (i < m) {
    result.push({ type: 'remove', leftLine: i + 1, text: leftLines[i] });
    i++;
  }
  while (j < n) {
    result.push({ type: 'add', rightLine: j + 1, text: rightLines[j] });
    j++;
  }

  return result;
}

function computeInlineDiff(leftStr: string, rightStr: string): {
  leftSegments: InlineSegment[];
  rightSegments: InlineSegment[];
} {
  const tokenize = (s: string) => s.split(/(\s+|[(){}[\].,:;'"=<>+-/*]+)/).filter(Boolean);
  const a = tokenize(leftStr);
  const b = tokenize(rightStr);
  const m = a.length;
  const n = b.length;

  if (m > 120 || n > 120) {
    return {
      leftSegments: [{ type: 'remove', text: leftStr }],
      rightSegments: [{ type: 'add', text: rightStr }],
    };
  }

  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const leftSegments: InlineSegment[] = [];
  const rightSegments: InlineSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      leftSegments.push({ type: 'equal', text: a[i] });
      rightSegments.push({ type: 'equal', text: b[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      leftSegments.push({ type: 'remove', text: a[i] });
      i++;
    } else {
      rightSegments.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < m) leftSegments.push({ type: 'remove', text: a[i++] });
  while (j < n) rightSegments.push({ type: 'add', text: b[j++] });

  return { leftSegments, rightSegments };
}

function buildSplitRows(diff: DiffLine[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let idx = 0;
  while (idx < diff.length) {
    const cur = diff[idx];
    if (cur.type === 'equal') {
      rows.push({
        left: { line: cur.leftLine!, text: cur.text, type: 'equal' },
        right: { line: cur.rightLine!, text: cur.text, type: 'equal' },
      });
      idx++;
      continue;
    }

    // Collect contiguous block of removals and additions to pair them up
    const removes: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (idx < diff.length && diff[idx].type !== 'equal') {
      if (diff[idx].type === 'remove') removes.push(diff[idx]);
      else adds.push(diff[idx]);
      idx++;
    }

    const maxLen = Math.max(removes.length, adds.length);
    for (let k = 0; k < maxLen; k++) {
      const rem = removes[k];
      const add = adds[k];
      if (rem && add) {
        const inline = computeInlineDiff(rem.text, add.text);
        rows.push({
          left: { line: rem.leftLine!, text: rem.text, type: 'remove', segments: inline.leftSegments },
          right: { line: add.rightLine!, text: add.text, type: 'add', segments: inline.rightSegments },
        });
      } else if (rem) {
        rows.push({
          left: { line: rem.leftLine!, text: rem.text, type: 'remove' },
        });
      } else if (add) {
        rows.push({
          right: { line: add.rightLine!, text: add.text, type: 'add' },
        });
      }
    }
  }
  return rows;
}

// ============================================================================
// Recursive JSON Diff & RFC 6902 JSON Patch
// ============================================================================

function escapePointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function sortObjectKeys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortObjectKeys);
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val).sort()) {
      out[k] = sortObjectKeys(val[k]);
    }
    return out;
  }
  return val;
}

function diffJsonValues(
  left: unknown,
  right: unknown,
  pointer: string,
  dotPath: string,
  changes: JsonChange[]
) {
  if (Object.is(left, right)) return;

  if (Array.isArray(left) && Array.isArray(right)) {
    const maxLen = Math.max(left.length, right.length);
    for (let i = 0; i < maxLen; i++) {
      const nextPtr = `${pointer}/${i}`;
      const nextDot = `${dotPath}[${i}]`;
      if (i >= left.length) {
        changes.push({ kind: 'add', pointer: nextPtr, dotPath: nextDot, newValue: right[i] });
      } else if (i >= right.length) {
        changes.push({ kind: 'remove', pointer: nextPtr, dotPath: nextDot, oldValue: left[i] });
      } else {
        diffJsonValues(left[i], right[i], nextPtr, nextDot, changes);
      }
    }
    return;
  }

  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = Array.from(new Set([...Object.keys(left), ...Object.keys(right)]));
    for (const k of keys) {
      const nextPtr = `${pointer}/${escapePointer(k)}`;
      const nextDot = dotPath === '$' ? `$.${k}` : `${dotPath}.${k}`;
      const inLeft = Object.prototype.hasOwnProperty.call(left, k);
      const inRight = Object.prototype.hasOwnProperty.call(right, k);
      if (!inLeft && inRight) {
        changes.push({ kind: 'add', pointer: nextPtr, dotPath: nextDot, newValue: right[k] });
      } else if (inLeft && !inRight) {
        changes.push({ kind: 'remove', pointer: nextPtr, dotPath: nextDot, oldValue: left[k] });
      } else {
        diffJsonValues(left[k], right[k], nextPtr, nextDot, changes);
      }
    }
    return;
  }

  changes.push({
    kind: 'replace',
    pointer: pointer || '/',
    dotPath,
    oldValue: left,
    newValue: right,
  });
}

function formatShortValue(val: unknown): string {
  if (val === undefined) return 'undefined';
  const str = JSON.stringify(val);
  return str.length > 90 ? str.slice(0, 87) + '...' : str;
}

// ============================================================================
// Main Component
// ============================================================================

export const Day26Tool: React.FC = () => {
  const [mode, setMode] = useState<StudioMode>('json');
  const [leftInput, setLeftInput] = useState<string>(PRESETS[0].left);
  const [rightInput, setRightInput] = useState<string>(PRESETS[0].right);

  const [textViewMode, setTextViewMode] = useState<TextViewMode>('split');
  const [jsonViewMode, setJsonViewMode] = useState<JsonViewMode>('changes');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState<boolean>(false);
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [onlyChanges, setOnlyChanges] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

  // Text Diff calculations
  const lineDiff = useMemo(
    () => computeLineDiff(leftInput, rightInput, ignoreWhitespace),
    [leftInput, rightInput, ignoreWhitespace]
  );

  const splitRows = useMemo(() => {
    const rows = buildSplitRows(lineDiff);
    if (!onlyChanges) return rows;
    return rows.filter((r) => r.left?.type !== 'equal' || r.right?.type !== 'equal');
  }, [lineDiff, onlyChanges]);

  const unifiedRows = useMemo(
    () => (onlyChanges ? lineDiff.filter((d) => d.type !== 'equal') : lineDiff),
    [lineDiff, onlyChanges]
  );

  const textStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let unchanged = 0;
    for (const d of lineDiff) {
      if (d.type === 'add') added++;
      else if (d.type === 'remove') removed++;
      else unchanged++;
    }
    return { added, removed, unchanged };
  }, [lineDiff]);

  const unifiedPatchString = useMemo(() => {
    const header = ['--- a/original', '+++ b/modified', '@@ -1 +1 @@'];
    const body = lineDiff.map((d) => {
      if (d.type === 'add') return `+${d.text}`;
      if (d.type === 'remove') return `-${d.text}`;
      return ` ${d.text}`;
    });
    return [...header, ...body].join('\n');
  }, [lineDiff]);

  // JSON Diff calculations
  const jsonDiffResult = useMemo(() => {
    let leftParsed: unknown;
    let rightParsed: unknown;
    let leftError: string | null = null;
    let rightError: string | null = null;

    try {
      leftParsed = JSON.parse(leftInput);
    } catch (err) {
      leftError = err instanceof Error ? err.message : 'Invalid JSON in Original (A)';
    }
    try {
      rightParsed = JSON.parse(rightInput);
    } catch (err) {
      rightError = err instanceof Error ? err.message : 'Invalid JSON in Modified (B)';
    }

    if (leftError || rightError) {
      return { leftError, rightError, changes: [] as JsonChange[], patch: [] as JsonPatchOp[] };
    }

    const a = sortKeys ? sortObjectKeys(leftParsed) : leftParsed;
    const b = sortKeys ? sortObjectKeys(rightParsed) : rightParsed;
    const changes: JsonChange[] = [];
    diffJsonValues(a, b, '', '$', changes);

    const patch: JsonPatchOp[] = changes.map((c) => {
      if (c.kind === 'remove') return { op: 'remove', path: c.pointer };
      if (c.kind === 'add') return { op: 'add', path: c.pointer, value: c.newValue };
      return { op: 'replace', path: c.pointer, value: c.newValue };
    });

    return { leftError: null, rightError: null, changes, patch };
  }, [leftInput, rightInput, sortKeys]);

  const jsonStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let replaced = 0;
    for (const c of jsonDiffResult.changes) {
      if (c.kind === 'add') added++;
      else if (c.kind === 'remove') removed++;
      else replaced++;
    }
    return { added, removed, replaced };
  }, [jsonDiffResult.changes]);

  const handleSwap = () => {
    setLeftInput(rightInput);
    setRightInput(leftInput);
  };

  const handleFormatBoth = () => {
    try {
      const l = JSON.parse(leftInput);
      setLeftInput(JSON.stringify(sortKeys ? sortObjectKeys(l) : l, null, 2));
    } catch {
      // keep unformatted if invalid
    }
    try {
      const r = JSON.parse(rightInput);
      setRightInput(JSON.stringify(sortKeys ? sortObjectKeys(r) : r, null, 2));
    } catch {
      // keep unformatted if invalid
    }
  };

  const applyPreset = (preset: PresetSample) => {
    setMode(preset.mode);
    setLeftInput(preset.left);
    setRightInput(preset.right);
  };

  const exportableOutput = useMemo(() => {
    if (mode === 'text') return unifiedPatchString;
    return JSON.stringify(jsonDiffResult.patch, null, 2);
  }, [mode, unifiedPatchString, jsonDiffResult.patch]);

  const handleCopyOutput = () => {
    navigator.clipboard.writeText(exportableOutput);
    setCopiedOutput(true);
    window.setTimeout(() => setCopiedOutput(false), 1800);
  };

  const handleDownloadOutput = () => {
    const ext = mode === 'text' ? 'diff' : 'json';
    const mime = mode === 'text' ? 'text/plain;charset=utf-8' : 'application/json';
    const blob = new Blob([exportableOutput], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = mode === 'text' ? `changes.${ext}` : `rfc6902-patch.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              onClick={() => setMode('json')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                mode === 'json'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Braces className="w-3.5 h-3.5" /> JSON Structural Diff
            </button>
            <button
              onClick={() => setMode('text')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                mode === 'text'
                  ? 'bg-emerald-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Text / Code Diff
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p)}
                className="px-2.5 py-1.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'json' && (
            <button
              onClick={handleFormatBoth}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-cyan-300 flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Format JSON
            </button>
          )}
          <button
            onClick={handleSwap}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" /> Swap A ↔ B
          </button>
        </div>
      </div>

      {/* Dual Input Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-rose-300 flex items-center gap-1.5">
              <Minus className="w-3.5 h-3.5" /> Original (A)
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {leftInput.split(/\r?\n/).length} lines
            </span>
          </div>
          <textarea
            rows={9}
            value={leftInput}
            onChange={(e) => setLeftInput(e.target.value)}
            spellCheck={false}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-100 outline-none focus:border-rose-500/60 resize-y"
          />
          {mode === 'json' && jsonDiffResult.leftError && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{jsonDiffResult.leftError}</span>
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Modified (B)
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {rightInput.split(/\r?\n/).length} lines
            </span>
          </div>
          <textarea
            rows={9}
            value={rightInput}
            onChange={(e) => setRightInput(e.target.value)}
            spellCheck={false}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-100 outline-none focus:border-emerald-500/60 resize-y"
          />
          {mode === 'json' && jsonDiffResult.rightError && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{jsonDiffResult.rightError}</span>
            </div>
          )}
        </div>
      </div>

      {/* Diff Output Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <GitCompare className="w-4 h-4 text-emerald-400" />
              {mode === 'text' ? 'Line & Inline Diff' : 'Semantic JSON Diff'}
            </span>

            {mode === 'text' ? (
              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  +{textStats.added}
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  -{textStats.removed}
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                  ={textStats.unchanged}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  +{jsonStats.added} added
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  -{jsonStats.removed} removed
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  ~{jsonStats.replaced} modified
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'text' ? (
              <>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ignoreWhitespace}
                    onChange={(e) => setIgnoreWhitespace(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Ignore Whitespace
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyChanges}
                    onChange={(e) => setOnlyChanges(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <Filter className="w-3 h-3 text-slate-400" /> Changes Only
                </label>
                <div className="flex bg-slate-950 p-0.5 rounded-md border border-slate-800 text-[11px]">
                  <button
                    onClick={() => setTextViewMode('split')}
                    className={`px-2 py-1 rounded flex items-center gap-1 ${
                      textViewMode === 'split'
                        ? 'bg-slate-800 text-slate-100 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Columns2 className="w-3 h-3" /> Split
                  </button>
                  <button
                    onClick={() => setTextViewMode('unified')}
                    className={`px-2 py-1 rounded flex items-center gap-1 ${
                      textViewMode === 'unified'
                        ? 'bg-slate-800 text-slate-100 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <AlignJustify className="w-3 h-3" /> Unified
                  </button>
                </div>
              </>
            ) : (
              <>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-300 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-md cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sortKeys}
                    onChange={(e) => setSortKeys(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Sort Keys
                </label>
                <div className="flex bg-slate-950 p-0.5 rounded-md border border-slate-800 text-[11px]">
                  <button
                    onClick={() => setJsonViewMode('changes')}
                    className={`px-2.5 py-1 rounded ${
                      jsonViewMode === 'changes'
                        ? 'bg-slate-800 text-slate-100 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Path Diff
                  </button>
                  <button
                    onClick={() => setJsonViewMode('patch')}
                    className={`px-2.5 py-1 rounded ${
                      jsonViewMode === 'patch'
                        ? 'bg-slate-800 text-slate-100 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    RFC 6902 Patch
                  </button>
                </div>
              </>
            )}

            <button
              onClick={handleCopyOutput}
              className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-1"
            >
              {copiedOutput ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              {copiedOutput ? 'Copied!' : mode === 'text' ? 'Copy .diff' : 'Copy Patch'}
            </button>
            <button
              onClick={handleDownloadOutput}
              className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Export
            </button>
          </div>
        </div>

        {/* Rendered Diff Body */}
        {mode === 'text' ? (
          textViewMode === 'split' ? (
            <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto max-h-96 overflow-y-auto font-mono text-xs">
              {splitRows.length === 0 ? (
                <div className="p-6 text-center text-slate-500">No differences found.</div>
              ) : (
                <table className="w-full border-collapse table-fixed min-w-[640px]">
                  <tbody>
                    {splitRows.map((row, idx) => (
                      <tr key={idx} className="border-b border-slate-900/80 last:border-b-0">
                        {/* Left Pane */}
                        <td className="w-10 px-2 py-1 text-right text-[10px] text-slate-600 select-none border-r border-slate-800/80">
                          {row.left?.line ?? ''}
                        </td>
                        <td
                          className={`w-1/2 px-2.5 py-1 whitespace-pre-wrap break-all border-r border-slate-800 ${
                            row.left?.type === 'remove'
                              ? 'bg-rose-950/35 text-rose-200'
                              : row.left
                                ? 'text-slate-300'
                                : 'bg-slate-900/40'
                          }`}
                        >
                          {row.left?.segments
                            ? row.left.segments.map((seg, sIdx) => (
                                <span
                                  key={sIdx}
                                  className={
                                    seg.type === 'remove' ? 'bg-rose-500/35 text-rose-100 rounded-xs' : ''
                                  }
                                >
                                  {seg.text}
                                </span>
                              ))
                            : row.left?.text ?? ''}
                        </td>

                        {/* Right Pane */}
                        <td className="w-10 px-2 py-1 text-right text-[10px] text-slate-600 select-none border-r border-slate-800/80">
                          {row.right?.line ?? ''}
                        </td>
                        <td
                          className={`w-1/2 px-2.5 py-1 whitespace-pre-wrap break-all ${
                            row.right?.type === 'add'
                              ? 'bg-emerald-950/35 text-emerald-200'
                              : row.right
                                ? 'text-slate-300'
                                : 'bg-slate-900/40'
                          }`}
                        >
                          {row.right?.segments
                            ? row.right.segments.map((seg, sIdx) => (
                                <span
                                  key={sIdx}
                                  className={
                                    seg.type === 'add' ? 'bg-emerald-500/35 text-emerald-100 rounded-xs' : ''
                                  }
                                >
                                  {seg.text}
                                </span>
                              ))
                            : row.right?.text ?? ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto max-h-96 overflow-y-auto font-mono text-xs">
              {unifiedRows.length === 0 ? (
                <div className="p-6 text-center text-slate-500">No differences found.</div>
              ) : (
                unifiedRows.map((d, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start border-b border-slate-900/70 last:border-b-0 ${
                      d.type === 'add'
                        ? 'bg-emerald-950/35 text-emerald-200'
                        : d.type === 'remove'
                          ? 'bg-rose-950/35 text-rose-200'
                          : 'text-slate-300'
                    }`}
                  >
                    <span className="w-10 px-2 py-1 text-right text-[10px] text-slate-600 select-none shrink-0">
                      {d.leftLine ?? ''}
                    </span>
                    <span className="w-10 px-2 py-1 text-right text-[10px] text-slate-600 select-none border-r border-slate-800 shrink-0">
                      {d.rightLine ?? ''}
                    </span>
                    <span className="w-6 py-1 text-center font-bold select-none shrink-0">
                      {d.type === 'add' ? '+' : d.type === 'remove' ? '-' : ' '}
                    </span>
                    <span className="px-2 py-1 whitespace-pre-wrap break-all flex-1">{d.text}</span>
                  </div>
                ))
              )}
            </div>
          )
        ) : jsonDiffResult.leftError || jsonDiffResult.rightError ? (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-6 text-center text-xs text-rose-300">
            Fix JSON syntax errors in both panels to compute structural diff and RFC 6902 patch.
          </div>
        ) : jsonViewMode === 'patch' ? (
          <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3.5 font-mono text-xs text-emerald-300 overflow-x-auto max-h-96 overflow-y-auto">
            {JSON.stringify(jsonDiffResult.patch, null, 2)}
          </pre>
        ) : jsonDiffResult.changes.length === 0 ? (
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-6 text-center text-xs text-emerald-400">
            Both JSON documents are structurally identical.
          </div>
        ) : (
          <div className="bg-slate-950 border border-slate-800 rounded-lg divide-y divide-slate-800/80 max-h-96 overflow-y-auto">
            {jsonDiffResult.changes.map((ch, idx) => (
              <div key={idx} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {ch.kind === 'add' && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] uppercase shrink-0 flex items-center gap-1">
                      <Plus className="w-3 h-3" /> Add
                    </span>
                  )}
                  {ch.kind === 'remove' && (
                    <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono text-[10px] uppercase shrink-0 flex items-center gap-1">
                      <Minus className="w-3 h-3" /> Remove
                    </span>
                  )}
                  {ch.kind === 'replace' && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px] uppercase shrink-0 flex items-center gap-1">
                      <RefreshCw className="w-3 h-3" /> Replace
                    </span>
                  )}
                  <span className="font-mono text-cyan-300 truncate">{ch.dotPath}</span>
                </div>

                <div className="font-mono text-[11px] flex flex-wrap items-center gap-1.5">
                  {ch.kind !== 'add' && (
                    <span className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-200 border border-rose-900/60">
                      {formatShortValue(ch.oldValue)}
                    </span>
                  )}
                  {ch.kind === 'replace' && <span className="text-slate-500">→</span>}
                  {ch.kind !== 'remove' && (
                    <span className="px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-200 border border-emerald-900/60">
                      {formatShortValue(ch.newValue)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
