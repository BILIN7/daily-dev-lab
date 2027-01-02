import React, { useState, useMemo } from 'react';
import {
  GitFork,
  Search,
  Plus,
  Trash2,
  Sparkles,
  Copy,
  Check,
  Zap,
  Layers,
  Code2,
  BookOpen,
  RotateCcw,
  ArrowUp,
  SlidersHorizontal,
} from 'lucide-react';

interface TrieNode {
  id: string;
  char: string;
  prefix: string;
  children: Map<string, TrieNode>;
  isEnd: boolean;
  freq: number;
}

interface PositionedNode {
  id: string;
  char: string;
  prefix: string;
  isEnd: boolean;
  freq: number;
  x: number;
  y: number;
  depth: number;
  parentId: string | null;
  subtreeWords: number;
}

interface PositionedEdge {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  char: string;
}

interface SuggestionItem {
  word: string;
  freq: number;
  distance: number;
  pathIds: string[];
}

interface PresetConfig {
  id: string;
  label: string;
  defaultQuery: string;
  words: Array<{ word: string; freq: number }>;
}

const PRESETS: PresetConfig[] = [
  {
    id: 'compact',
    label: 'Compact Demo',
    defaultQuery: 'ap',
    words: [
      { word: 'app', freq: 42 },
      { word: 'apple', freq: 28 },
      { word: 'apply', freq: 19 },
      { word: 'api', freq: 65 },
      { word: 'apt', freq: 14 },
      { word: 'bat', freq: 18 },
      { word: 'batch', freq: 31 },
      { word: 'band', freq: 12 },
      { word: 'cat', freq: 22 },
      { word: 'cache', freq: 54 },
      { word: 'card', freq: 16 },
    ],
  },
  {
    id: 'cli',
    label: 'Git & CLI',
    defaultQuery: 'git st',
    words: [
      { word: 'git init', freq: 20 },
      { word: 'git status', freq: 95 },
      { word: 'git stash', freq: 44 },
      { word: 'git stage', freq: 15 },
      { word: 'git commit', freq: 88 },
      { word: 'git checkout', freq: 62 },
      { word: 'git cherry-pick', freq: 24 },
      { word: 'git rebase', freq: 37 },
      { word: 'git reset', freq: 41 },
      { word: 'docker ps', freq: 53 },
      { word: 'docker pull', freq: 35 },
    ],
  },
  {
    id: 'routes',
    label: 'API Routes',
    defaultQuery: '/api/u',
    words: [
      { word: '/api/users', freq: 90 },
      { word: '/api/users/me', freq: 72 },
      { word: '/api/upload', freq: 34 },
      { word: '/api/auth/login', freq: 85 },
      { word: '/api/auth/logout', freq: 48 },
      { word: '/api/orders', freq: 61 },
      { word: '/api/health', freq: 99 },
      { word: '/api/metrics', freq: 40 },
    ],
  },
  {
    id: 'ts',
    label: 'TS Keywords',
    defaultQuery: 'in',
    words: [
      { word: 'interface', freq: 84 },
      { word: 'implements', freq: 36 },
      { word: 'import', freq: 96 },
      { word: 'instanceof', freq: 29 },
      { word: 'infer', freq: 43 },
      { word: 'export', freq: 92 },
      { word: 'extends', freq: 68 },
      { word: 'enum', freq: 41 },
      { word: 'async', freq: 77 },
      { word: 'await', freq: 75 },
    ],
  },
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return Math.abs(m - n);
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function buildTrie(entries: Array<{ word: string; freq: number }>): {
  root: TrieNode;
  totalNodes: number;
  radixNodes: number;
  maxDepth: number;
  compressedChains: Array<{ from: string; collapsed: string; saved: number }>;
} {
  const root: TrieNode = {
    id: 'root',
    char: 'ROOT',
    prefix: '',
    children: new Map(),
    isEnd: false,
    freq: 0,
  };

  let totalNodes = 1;
  let maxDepth = 0;

  for (const entry of entries) {
    const clean = entry.word;
    if (!clean) continue;
    let curr = root;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      let next = curr.children.get(ch);
      if (!next) {
        const prefix = clean.slice(0, i + 1);
        next = {
          id: `n:${prefix}`,
          char: ch,
          prefix,
          children: new Map(),
          isEnd: false,
          freq: 0,
        };
        curr.children.set(ch, next);
        totalNodes++;
      }
      curr = next;
    }
    curr.isEnd = true;
    curr.freq = Math.max(curr.freq, entry.freq);
    maxDepth = Math.max(maxDepth, clean.length);
  }

  // Compute Radix (compressed) node count & collapsible chains
  let radixNodes = 1;
  const compressedChains: Array<{ from: string; collapsed: string; saved: number }> = [];

  const walkRadix = (node: TrieNode) => {
    for (const child of node.children.values()) {
      let curr = child;
      let label = curr.char;
      let chainLen = 1;
      while (!curr.isEnd && curr.children.size === 1) {
        const onlyChild = Array.from(curr.children.values())[0];
        label += onlyChild.char;
        curr = onlyChild;
        chainLen++;
      }
      radixNodes++;
      if (chainLen > 1) {
        compressedChains.push({
          from: node.prefix || 'ROOT',
          collapsed: label,
          saved: chainLen - 1,
        });
      }
      walkRadix(curr);
    }
  };
  walkRadix(root);

  return { root, totalNodes, radixNodes, maxDepth, compressedChains };
}

function layoutTrie(root: TrieNode): {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  width: number;
  height: number;
} {
  const X_GAP = 46;
  const Y_GAP = 64;
  const PAD_X = 36;
  const PAD_Y = 34;

  const subtreeWordsMap = new Map<string, number>();
  const countSubtreeWords = (node: TrieNode): number => {
    let total = node.isEnd ? 1 : 0;
    for (const child of node.children.values()) {
      total += countSubtreeWords(child);
    }
    subtreeWordsMap.set(node.id, total);
    return total;
  };
  countSubtreeWords(root);

  let leafSlot = 0;
  const xPosMap = new Map<string, number>();
  const depthMap = new Map<string, number>();
  const parentMap = new Map<string, string | null>();
  const orderedNodes: TrieNode[] = [];

  const assignPositions = (node: TrieNode, depth: number, parentId: string | null): number => {
    orderedNodes.push(node);
    depthMap.set(node.id, depth);
    parentMap.set(node.id, parentId);

    const sortedChildren = Array.from(node.children.values()).sort((a, b) =>
      a.char.localeCompare(b.char)
    );

    if (sortedChildren.length === 0) {
      const x = leafSlot * X_GAP;
      leafSlot++;
      xPosMap.set(node.id, x);
      return x;
    }

    const childXs = sortedChildren.map((child) => assignPositions(child, depth + 1, node.id));
    const avgX = (childXs[0] + childXs[childXs.length - 1]) / 2;
    xPosMap.set(node.id, avgX);
    return avgX;
  };

  assignPositions(root, 0, null);

  let maxX = 0;
  let maxDepth = 0;
  for (const node of orderedNodes) {
    maxX = Math.max(maxX, xPosMap.get(node.id) ?? 0);
    maxDepth = Math.max(maxDepth, depthMap.get(node.id) ?? 0);
  }

  const nodes: PositionedNode[] = orderedNodes.map((node) => ({
    id: node.id,
    char: node.char,
    prefix: node.prefix,
    isEnd: node.isEnd,
    freq: node.freq,
    x: (xPosMap.get(node.id) ?? 0) + PAD_X,
    y: (depthMap.get(node.id) ?? 0) * Y_GAP + PAD_Y,
    depth: depthMap.get(node.id) ?? 0,
    parentId: parentMap.get(node.id) ?? null,
    subtreeWords: subtreeWordsMap.get(node.id) ?? 0,
  }));

  const nodeLookup = new Map(nodes.map((n) => [n.id, n]));
  const edges: PositionedEdge[] = [];
  for (const n of nodes) {
    if (!n.parentId) continue;
    const p = nodeLookup.get(n.parentId);
    if (!p) continue;
    edges.push({
      id: `${p.id}->${n.id}`,
      fromId: p.id,
      toId: n.id,
      x1: p.x,
      y1: p.y,
      x2: n.x,
      y2: n.y,
      char: n.char,
    });
  }

  return {
    nodes,
    edges,
    width: Math.max(460, maxX + PAD_X * 2),
    height: Math.max(220, maxDepth * Y_GAP + PAD_Y * 2),
  };
}

const TS_EXPORT_SNIPPET = `class TrieNode {
  children = new Map<string, TrieNode>();
  isEnd = false;
  freq = 0;
}

export class AutocompleteTrie {
  private root = new TrieNode();

  insert(word: string, freq = 1): void {
    let curr = this.root;
    for (const ch of word) {
      if (!curr.children.has(ch)) curr.children.set(ch, new TrieNode());
      curr = curr.children.get(ch)!;
    }
    curr.isEnd = true;
    curr.freq += freq;
  }

  autocomplete(prefix: string, limit = 8): Array<{ word: string; freq: number }> {
    let curr = this.root;
    for (const ch of prefix) {
      const next = curr.children.get(ch);
      if (!next) return [];
      curr = next;
    }
    const results: Array<{ word: string; freq: number }> = [];
    const dfs = (node: TrieNode, path: string) => {
      if (node.isEnd) results.push({ word: path, freq: node.freq });
      for (const [ch, child] of node.children) dfs(child, path + ch);
    };
    dfs(curr, prefix);
    return results.sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word)).slice(0, limit);
  }
}`;

export const Day33Tool: React.FC = () => {
  const [entries, setEntries] = useState<Array<{ word: string; freq: number }>>(PRESETS[0].words);
  const [activePreset, setActivePreset] = useState<string>(PRESETS[0].id);
  const [query, setQuery] = useState<string>(PRESETS[0].defaultQuery);
  const [newWord, setNewWord] = useState<string>('');
  const [newFreq, setNewFreq] = useState<number>(25);
  const [fuzzyEnabled, setFuzzyEnabled] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'dictionary' | 'radix' | 'code'>('dictionary');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const trieData = useMemo(() => buildTrie(entries), [entries]);
  const graph = useMemo(() => layoutTrie(trieData.root), [trieData.root]);

  const queryAnalysis = useMemo(() => {
    const q = query.toLowerCase();
    const prefixPathIds = new Set<string>(['root']);
    const prefixEdgeIds = new Set<string>();
    const subtreeNodeIds = new Set<string>();

    let curr: TrieNode | undefined = trieData.root;
    let matchedPrefixLen = 0;

    for (let i = 0; i < q.length; i++) {
      const ch = q[i];
      const next = curr.children.get(ch);
      if (!next) {
        curr = undefined;
        break;
      }
      prefixEdgeIds.add(`${curr.id}->${next.id}`);
      prefixPathIds.add(next.id);
      curr = next;
      matchedPrefixLen++;
    }

    const exactMatches: SuggestionItem[] = [];
    if (curr) {
      const collect = (node: TrieNode, pathIds: string[]) => {
        subtreeNodeIds.add(node.id);
        if (node.isEnd) {
          exactMatches.push({
            word: node.prefix,
            freq: node.freq,
            distance: 0,
            pathIds,
          });
        }
        for (const child of node.children.values()) {
          collect(child, [...pathIds, child.id]);
        }
      };
      collect(curr, Array.from(prefixPathIds));
    }

    exactMatches.sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word));

    const fuzzyMatches: SuggestionItem[] = [];
    if (fuzzyEnabled && q.length >= 2) {
      const exactSet = new Set(exactMatches.map((m) => m.word));
      for (const item of entries) {
        if (exactSet.has(item.word)) continue;
        const candidateSlice = item.word.slice(0, Math.max(q.length, 1));
        const dist = Math.min(
          levenshtein(q, candidateSlice),
          levenshtein(q, item.word)
        );
        if (dist <= 1) {
          fuzzyMatches.push({
            word: item.word,
            freq: item.freq,
            distance: dist,
            pathIds: [],
          });
        }
      }
      fuzzyMatches.sort((a, b) => a.distance - b.distance || b.freq - a.freq);
    }

    return {
      matchedPrefixLen,
      prefixFound: curr !== undefined,
      prefixPathIds,
      prefixEdgeIds,
      subtreeNodeIds,
      exactMatches,
      fuzzyMatches: fuzzyMatches.slice(0, 5),
      opsCount: Math.min(q.length, matchedPrefixLen) + (curr ? 1 : 0),
    };
  }, [query, trieData.root, entries, fuzzyEnabled]);

  const selectedNode = useMemo(() => {
    if (!selectedNodeId) return null;
    return graph.nodes.find((n) => n.id === selectedNodeId) ?? null;
  }, [selectedNodeId, graph.nodes]);

  const handleLoadPreset = (preset: PresetConfig) => {
    setActivePreset(preset.id);
    setEntries(preset.words);
    setQuery(preset.defaultQuery);
    setSelectedNodeId(null);
  };

  const handleInsertWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newWord.trim().toLowerCase();
    if (!cleaned) return;
    setEntries((prev) => {
      const existing = prev.find((item) => item.word === cleaned);
      if (existing) {
        return prev.map((item) =>
          item.word === cleaned ? { ...item, freq: Math.max(1, newFreq) } : item
        );
      }
      return [...prev, { word: cleaned, freq: Math.max(1, newFreq) }];
    });
    setQuery(cleaned.slice(0, Math.min(3, cleaned.length)));
    setNewWord('');
  };

  const handleDeleteWord = (word: string) => {
    setEntries((prev) => prev.filter((item) => item.word !== word));
  };

  const handleBoostFreq = (word: string, delta: number) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.word === word ? { ...item, freq: Math.max(1, item.freq + delta) } : item
      )
    );
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(TS_EXPORT_SNIPPET);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const compressionPct =
    trieData.totalNodes > 1
      ? Math.round(((trieData.totalNodes - trieData.radixNodes) / trieData.totalNodes) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Preset & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1.5 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Datasets:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => handleLoadPreset(preset)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                activePreset === preset.id
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setEntries([]);
            setQuery('');
            setActivePreset('custom');
            setSelectedNodeId(null);
          }}
          className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-950 text-slate-400 hover:text-rose-400 border border-slate-800 transition-colors flex items-center gap-1"
        >
          <RotateCcw className="w-3 h-3" /> Clear Trie
        </button>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Indexed Words</div>
          <div className="text-xl font-bold text-slate-100 mt-0.5 font-mono">{entries.length}</div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Trie Nodes</div>
          <div className="text-xl font-bold text-emerald-400 mt-0.5 font-mono">
            {trieData.totalNodes}
            <span className="text-xs text-slate-500 font-normal ml-1.5">
              (depth {trieData.maxDepth})
            </span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Radix Compressed</div>
          <div className="text-xl font-bold text-cyan-400 mt-0.5 font-mono">
            {trieData.radixNodes}
            <span className="text-xs text-cyan-300/70 font-normal ml-1.5">
              (-{compressionPct}% nodes)
            </span>
          </div>
        </div>
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">Prefix Step Cost</div>
          <div className="text-xl font-bold text-amber-400 mt-0.5 font-mono">
            {queryAnalysis.opsCount} hops
            <span className="text-xs text-slate-500 font-normal ml-1.5">vs {entries.length} scan</span>
          </div>
        </div>
      </div>

      {/* Search + Insert Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Live Autocomplete Query Box */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Search className="w-4 h-4 text-emerald-400" />
              Prefix Autocomplete Query
            </label>
            <button
              onClick={() => setFuzzyEnabled((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors flex items-center gap-1 ${
                fuzzyEnabled
                  ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              Fuzzy Fallback (Edit ≤ 1): {fuzzyEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type a prefix (e.g. ap, ba, ca)..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-lg pl-3.5 pr-24 py-2.5 text-sm font-mono text-slate-100 outline-none"
            />
            <span
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] px-2 py-0.5 rounded font-mono ${
                queryAnalysis.prefixFound
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {queryAnalysis.prefixFound
                ? `${queryAnalysis.exactMatches.length} match${
                    queryAnalysis.exactMatches.length === 1 ? '' : 'es'
                  }`
                : '0 exact'}
            </span>
          </div>

          {/* Ranked Suggestions */}
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>Ranked Completions (click to boost frequency +1)</span>
              <span className="font-mono text-slate-500">O(P + K)</span>
            </div>

            {queryAnalysis.exactMatches.length === 0 && queryAnalysis.fuzzyMatches.length === 0 ? (
              <div className="text-xs text-slate-500 bg-slate-950/70 border border-slate-800/70 rounded-lg px-3 py-2.5">
                No completions found for <span className="font-mono text-slate-300">"{query}"</span>.
                Insert it on the right to expand the Trie.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {queryAnalysis.exactMatches.slice(0, 10).map((item) => {
                  const matchedPart = item.word.slice(0, query.length);
                  const remainder = item.word.slice(query.length);
                  return (
                    <button
                      key={item.word}
                      onClick={() => handleBoostFreq(item.word, 1)}
                      title="Click to simulate selection (+1 frequency)"
                      className="group flex items-center gap-2 bg-slate-950 hover:bg-slate-800 border border-emerald-500/30 hover:border-emerald-400 rounded-lg px-2.5 py-1.5 text-xs font-mono transition-colors"
                    >
                      <span>
                        <span className="text-emerald-400 font-bold">{matchedPart}</span>
                        <span className="text-slate-200">{remainder}</span>
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 flex items-center gap-0.5">
                        <ArrowUp className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                        {item.freq}
                      </span>
                    </button>
                  );
                })}

                {queryAnalysis.fuzzyMatches.map((item) => (
                  <button
                    key={`fuzzy-${item.word}`}
                    onClick={() => setQuery(item.word)}
                    title="Fuzzy edit-distance 1 suggestion"
                    className="flex items-center gap-2 bg-indigo-950/40 hover:bg-indigo-900/40 border border-indigo-500/30 rounded-lg px-2.5 py-1.5 text-xs font-mono transition-colors"
                  >
                    <span className="text-indigo-200">{item.word}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                      ~d={item.distance}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Insert Word Form */}
        <form
          onSubmit={handleInsertWord}
          className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
        >
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-cyan-400" />
              Insert or Update Word
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newWord}
                onChange={(e) => setNewWord(e.target.value)}
                placeholder="e.g. async, apex, cache..."
                className="flex-1 bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 outline-none"
              />
              <div className="w-24">
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={newFreq}
                  onChange={(e) => setNewFreq(Number(e.target.value) || 1)}
                  title="Ranking frequency weight"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-100 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Shared prefixes merge automatically into existing nodes.
            </span>
            <button
              type="submit"
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
            >
              <Zap className="w-3.5 h-3.5" /> Insert
            </button>
          </div>
        </form>
      </div>

      {/* Interactive SVG Trie Graph */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitFork className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Live Trie Structure (Click any node to set prefix)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
              Active Prefix Path
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400/80 inline-block" />
              Matching Subtree
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-400 bg-slate-900 inline-block" />
              Word End (Terminal)
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg bg-slate-900/50 border border-slate-800/80">
          {entries.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-500">
              Trie is empty. Insert a word or select a dataset preset above.
            </div>
          ) : (
            <svg
              width={graph.width}
              height={graph.height}
              viewBox={`0 0 ${graph.width} ${graph.height}`}
              className="mx-auto block select-none"
            >
              {/* Edges */}
              {graph.edges.map((edge) => {
                const isPrefixEdge = queryAnalysis.prefixEdgeIds.has(edge.id);
                const isSubtreeEdge =
                  queryAnalysis.subtreeNodeIds.has(edge.fromId) &&
                  queryAnalysis.subtreeNodeIds.has(edge.toId);

                const midY = (edge.y1 + edge.y2) / 2;
                const d = `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;

                return (
                  <path
                    key={edge.id}
                    d={d}
                    fill="none"
                    stroke={
                      isPrefixEdge
                        ? '#34d399'
                        : isSubtreeEdge
                        ? '#22d3ee'
                        : '#334155'
                    }
                    strokeWidth={isPrefixEdge ? 2.5 : isSubtreeEdge ? 1.8 : 1.2}
                    strokeOpacity={
                      query.length === 0
                        ? 0.8
                        : isPrefixEdge || isSubtreeEdge
                        ? 0.95
                        : 0.35
                    }
                  />
                );
              })}

              {/* Nodes */}
              {graph.nodes.map((node) => {
                const isRoot = node.id === 'root';
                const isPrefixNode = queryAnalysis.prefixPathIds.has(node.id);
                const isSubtreeNode = queryAnalysis.subtreeNodeIds.has(node.id);
                const isSelected = selectedNodeId === node.id;
                const dimmed = query.length > 0 && !isPrefixNode && !isSubtreeNode;

                const radius = isRoot ? 18 : 15;
                let fill = '#0f172a';
                let stroke = '#475569';
                let textColor = '#cbd5e1';

                if (isPrefixNode && query.length > 0) {
                  fill = '#064e3b';
                  stroke = '#34d399';
                  textColor = '#a7f3d0';
                } else if (isSubtreeNode && query.length > 0) {
                  fill = '#083344';
                  stroke = '#22d3ee';
                  textColor = '#cffafe';
                } else if (node.isEnd) {
                  fill = '#1e293b';
                  stroke = '#f59e0b';
                  textColor = '#fde68a';
                }

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      setQuery(node.prefix);
                    }}
                    className="cursor-pointer"
                    opacity={dimmed ? 0.32 : 1}
                  >
                    {node.isEnd && (
                      <circle
                        r={radius + 4}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth={1.2}
                        strokeDasharray="3 2"
                        opacity={0.85}
                      />
                    )}
                    {isSelected && (
                      <circle
                        r={radius + 7}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={1.5}
                      />
                    )}
                    <circle
                      r={radius}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isPrefixNode && query.length > 0 ? 2.2 : 1.5}
                    />
                    <text
                      textAnchor="middle"
                      dy="0.35em"
                      fill={textColor}
                      fontSize={isRoot ? 9 : 12}
                      fontWeight={700}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {isRoot ? 'ROOT' : node.char === ' ' ? '␣' : node.char}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {selectedNode && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-slate-400">Selected Prefix:</span>
              <code className="px-2 py-0.5 rounded bg-slate-950 text-emerald-300 font-mono">
                "{selectedNode.prefix || 'ROOT'}"
              </code>
              <span className="text-slate-400">
                Subtree Words:{' '}
                <strong className="text-slate-200">{selectedNode.subtreeWords}</strong>
              </span>
              {selectedNode.isEnd && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[11px]">
                  Terminal (freq: {selectedNode.freq})
                </span>
              )}
            </div>
            <button
              onClick={() => setSelectedNodeId(null)}
              className="text-slate-500 hover:text-slate-300 text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Bottom Tabs: Dictionary / Radix Compression / TypeScript Export */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 bg-slate-950/60">
          <div className="flex gap-1.5">
            <button
              onClick={() => setActiveTab('dictionary')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                activeTab === 'dictionary'
                  ? 'bg-slate-800 text-emerald-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Dictionary ({entries.length})
            </button>
            <button
              onClick={() => setActiveTab('radix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                activeTab === 'radix'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Radix Compression ({trieData.compressedChains.length})
            </button>
            <button
              onClick={() => setActiveTab('code')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                activeTab === 'code'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> TypeScript Class
            </button>
          </div>

          {activeTab === 'code' && (
            <button
              onClick={handleCopyCode}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs flex items-center gap-1.5"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy TS
                </>
              )}
            </button>
          )}
        </div>

        <div className="p-4">
          {activeTab === 'dictionary' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
              {[...entries]
                .sort((a, b) => b.freq - a.freq || a.word.localeCompare(b.word))
                .map((item) => (
                  <div
                    key={item.word}
                    className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    <button
                      onClick={() => setQuery(item.word)}
                      className="text-xs font-mono text-slate-200 hover:text-emerald-400 truncate text-left"
                      title="Query this word"
                    >
                      {item.word}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleBoostFreq(item.word, -1)}
                        className="w-5 h-5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs"
                        title="Decrease frequency"
                      >
                        -
                      </button>
                      <span className="w-7 text-center text-[11px] font-mono text-amber-300">
                        {item.freq}
                      </span>
                      <button
                        onClick={() => handleBoostFreq(item.word, 1)}
                        className="w-5 h-5 rounded bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs"
                        title="Increase frequency"
                      >
                        +
                      </button>
                      <button
                        onClick={() => handleDeleteWord(item.word)}
                        className="ml-1 p-1 rounded hover:bg-rose-500/15 text-slate-500 hover:text-rose-400 transition-colors"
                        title="Delete and prune unused nodes"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {activeTab === 'radix' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                A <strong className="text-slate-200">Radix (Patricia) Tree</strong> compresses
                single-child non-terminal chains into a single labeled edge, reducing pointer
                overhead from <strong className="text-emerald-400">{trieData.totalNodes}</strong>{' '}
                nodes to <strong className="text-cyan-400">{trieData.radixNodes}</strong> nodes (
                {compressionPct}% memory reduction).
              </p>
              {trieData.compressedChains.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No single-child chains currently collapsible.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {trieData.compressedChains.map((c, idx) => (
                    <div
                      key={`${c.from}-${c.collapsed}-${idx}`}
                      className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs font-mono flex items-center gap-2"
                    >
                      <span className="text-slate-500">{c.from}</span>
                      <span className="text-slate-600">→</span>
                      <span className="text-cyan-300 font-semibold">"{c.collapsed}"</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                        -{c.saved} node{c.saved > 1 ? 's' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'code' && (
            <pre className="p-3.5 bg-slate-950 border border-slate-800 rounded-lg font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
              {TS_EXPORT_SNIPPET}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
