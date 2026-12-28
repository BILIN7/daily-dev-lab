import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Plus,
  Search,
  Trash2,
  ArrowLeftRight,
  Layers,
  Zap,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Code2,
  Copy,
  Check,
  TrendingUp,
  Sliders,
  Sparkles,
} from 'lucide-react';

type PolicyId = 'lru' | 'lfu' | 'fifo';
type OpType = 'PUT' | 'GET' | 'DEL';
type OutcomeType = 'HIT' | 'MISS' | 'INSERT' | 'EVICT_INSERT' | 'UPDATE' | 'DELETE';

interface CacheEntry {
  key: string;
  value: string;
  freq: number;
  orderSeq: number;
  insertSeq: number;
}

interface PolicyLogEntry {
  id: number;
  op: OpType;
  key: string;
  value?: string;
  outcome: OutcomeType;
  evictedKey?: string;
  detail: string;
}

interface PolicySnapshot {
  entries: CacheEntry[];
  hits: number;
  misses: number;
  evictions: number;
  hitRateHistory: number[];
  logs: PolicyLogEntry[];
}

interface SimState {
  seq: number;
  opCount: number;
  capacity: number;
  policies: Record<PolicyId, PolicySnapshot>;
}

interface WorkloadStep {
  op: OpType;
  key: string;
  value?: string;
}

interface WorkloadPreset {
  id: string;
  name: string;
  subtitle: string;
  steps: WorkloadStep[];
}

const QUICK_KEYS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

const POLICY_META: Record<
  PolicyId,
  {
    name: string;
    fullName: string;
    structure: string;
    summary: string;
    evictRule: string;
    accentText: string;
    accentBg: string;
    accentBorder: string;
    strokeColor: string;
  }
> = {
  lru: {
    name: 'LRU',
    fullName: 'Least Recently Used',
    structure: 'HashMap + Doubly Linked List',
    summary: 'Promotes accessed or updated keys to HEAD (MRU); evicts TAIL (LRU) on overflow.',
    evictRule: 'Evicts node with oldest access timestamp (TAIL).',
    accentText: 'text-emerald-400',
    accentBg: 'bg-emerald-500/10',
    accentBorder: 'border-emerald-500/50',
    strokeColor: '#34d399',
  },
  lfu: {
    name: 'LFU',
    fullName: 'Least Frequently Used',
    structure: 'HashMap + Freq-Bucketed DLLs',
    summary: 'Tracks access counts per key; evicts lowest-frequency bucket using LRU tie-breaker.',
    evictRule: 'Evicts LRU node inside the minFreq bucket.',
    accentText: 'text-cyan-400',
    accentBg: 'bg-cyan-500/10',
    accentBorder: 'border-cyan-500/50',
    strokeColor: '#22d3ee',
  },
  fifo: {
    name: 'FIFO',
    fullName: 'First-In, First-Out',
    structure: 'HashMap + Insertion Queue',
    summary: 'Maintains strict insertion order; cache hits do not refresh position.',
    evictRule: 'Evicts oldest inserted key regardless of recency or frequency.',
    accentText: 'text-amber-400',
    accentBg: 'bg-amber-500/10',
    accentBorder: 'border-amber-500/50',
    strokeColor: '#fbbf24',
  },
};

const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: 'zipf-hot',
    name: 'Zipfian Hot Keys',
    subtitle: 'LFU protects high-frequency keys (A, B) from one-off scan keys',
    steps: [
      { op: 'PUT', key: 'A', value: 'user:1' },
      { op: 'PUT', key: 'B', value: 'user:2' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'B' },
      { op: 'PUT', key: 'C', value: 'cfg:9' },
      { op: 'PUT', key: 'D', value: 'tmp:4' },
      { op: 'GET', key: 'A' },
      { op: 'PUT', key: 'E', value: 'tmp:5' },
      { op: 'PUT', key: 'F', value: 'tmp:6' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'B' },
      { op: 'PUT', key: 'G', value: 'tmp:7' },
      { op: 'GET', key: 'A' },
    ],
  },
  {
    id: 'working-set-shift',
    name: 'Working Set Shift',
    subtitle: 'LRU adapts fast when traffic shifts from A/B to E/F; LFU lags on stale counts',
    steps: [
      { op: 'PUT', key: 'A', value: 'v1' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'A' },
      { op: 'PUT', key: 'B', value: 'v2' },
      { op: 'GET', key: 'B' },
      { op: 'PUT', key: 'C', value: 'v3' },
      { op: 'PUT', key: 'D', value: 'v4' },
      { op: 'PUT', key: 'E', value: 'new1' },
      { op: 'PUT', key: 'F', value: 'new2' },
      { op: 'GET', key: 'E' },
      { op: 'GET', key: 'F' },
      { op: 'PUT', key: 'G', value: 'new3' },
      { op: 'GET', key: 'E' },
      { op: 'GET', key: 'F' },
    ],
  },
  {
    id: 'scan-thrash',
    name: 'Sequential Scan Thrash',
    subtitle: 'Shows thrashing when working set exceeds capacity by 1 slot',
    steps: [
      { op: 'PUT', key: 'A', value: 'pg:1' },
      { op: 'PUT', key: 'B', value: 'pg:2' },
      { op: 'PUT', key: 'C', value: 'pg:3' },
      { op: 'PUT', key: 'D', value: 'pg:4' },
      { op: 'PUT', key: 'E', value: 'pg:5' },
      { op: 'GET', key: 'A' },
      { op: 'GET', key: 'B' },
      { op: 'GET', key: 'C' },
      { op: 'GET', key: 'D' },
      { op: 'GET', key: 'E' },
      { op: 'PUT', key: 'A', value: 'pg:1' },
      { op: 'PUT', key: 'B', value: 'pg:2' },
    ],
  },
];

function createEmptyPolicy(): PolicySnapshot {
  return {
    entries: [],
    hits: 0,
    misses: 0,
    evictions: 0,
    hitRateHistory: [],
    logs: [],
  };
}

function selectVictimIndex(entries: CacheEntry[], policy: PolicyId): number {
  if (entries.length === 0) return -1;
  let victimIdx = 0;
  for (let i = 1; i < entries.length; i++) {
    const cand = entries[i];
    const curr = entries[victimIdx];
    if (policy === 'lru') {
      if (cand.orderSeq < curr.orderSeq) victimIdx = i;
    } else if (policy === 'lfu') {
      if (cand.freq < curr.freq || (cand.freq === curr.freq && cand.orderSeq < curr.orderSeq)) {
        victimIdx = i;
      }
    } else {
      if (cand.insertSeq < curr.insertSeq) victimIdx = i;
    }
  }
  return victimIdx;
}

function applyOpToPolicy(
  snapshot: PolicySnapshot,
  policy: PolicyId,
  op: OpType,
  key: string,
  value: string | undefined,
  capacity: number,
  nextSeq: number,
  opId: number
): PolicySnapshot {
  const entries = snapshot.entries.map((e) => ({ ...e }));
  let hits = snapshot.hits;
  let misses = snapshot.misses;
  let evictions = snapshot.evictions;
  let outcome: OutcomeType = 'MISS';
  let evictedKey: string | undefined;
  let detail = '';

  const existingIdx = entries.findIndex((e) => e.key === key);

  if (op === 'GET') {
    if (existingIdx !== -1) {
      hits += 1;
      outcome = 'HIT';
      const entry = entries[existingIdx];
      entry.freq += 1;
      entry.orderSeq = nextSeq;
      if (policy === 'lru') {
        detail = `HashMap O(1) lookup found "${key}" → promoted node to HEAD (MRU).`;
      } else if (policy === 'lfu') {
        detail = `HashMap O(1) lookup found "${key}" → freq incremented to ${entry.freq}, moved to bucket[${entry.freq}].`;
      } else {
        detail = `HashMap O(1) lookup found "${key}" → FIFO queue order preserved (no promotion).`;
      }
    } else {
      misses += 1;
      outcome = 'MISS';
      detail = `Key "${key}" not present in HashMap → cache MISS.`;
    }
  } else if (op === 'PUT') {
    const val = value && value.trim() !== '' ? value.trim() : `val:${nextSeq}`;
    if (existingIdx !== -1) {
      hits += 1;
      outcome = 'UPDATE';
      const entry = entries[existingIdx];
      entry.value = val;
      entry.freq += 1;
      entry.orderSeq = nextSeq;
      if (policy === 'lru') {
        detail = `Key "${key}" exists → updated value to "${val}" and promoted to HEAD (MRU).`;
      } else if (policy === 'lfu') {
        detail = `Key "${key}" exists → updated value to "${val}", freq=${entry.freq}.`;
      } else {
        detail = `Key "${key}" exists → updated value to "${val}" in-place in FIFO queue.`;
      }
    } else {
      misses += 1;
      if (entries.length >= capacity) {
        const victimIdx = selectVictimIndex(entries, policy);
        const victim = entries[victimIdx];
        evictedKey = victim.key;
        entries.splice(victimIdx, 1);
        evictions += 1;
        outcome = 'EVICT_INSERT';
        if (policy === 'lru') {
          detail = `Capacity full (${capacity}/${capacity}) → evicted TAIL "${evictedKey}", inserted "${key}" at HEAD.`;
        } else if (policy === 'lfu') {
          detail = `Capacity full (${capacity}/${capacity}) → evicted minFreq=${victim.freq} LRU key "${evictedKey}", inserted "${key}" (freq=1).`;
        } else {
          detail = `Capacity full (${capacity}/${capacity}) → dequeued oldest "${evictedKey}", enqueued "${key}".`;
        }
      } else {
        outcome = 'INSERT';
        detail = `Inserted "${key}" = "${val}" (${entries.length + 1}/${capacity} slots used).`;
      }
      entries.push({
        key,
        value: val,
        freq: 1,
        orderSeq: nextSeq,
        insertSeq: nextSeq,
      });
    }
  } else if (op === 'DEL') {
    if (existingIdx !== -1) {
      entries.splice(existingIdx, 1);
      outcome = 'DELETE';
      detail = `Unlinked and removed key "${key}" from HashMap & list.`;
    } else {
      outcome = 'MISS';
      detail = `Key "${key}" not found for deletion (no-op).`;
    }
  }

  const totalLookups = hits + misses;
  const hitRate = totalLookups > 0 ? Math.round((hits / totalLookups) * 1000) / 10 : 0;
  const hitRateHistory = op === 'DEL' ? snapshot.hitRateHistory : [...snapshot.hitRateHistory.slice(-39), hitRate];
  const logEntry: PolicyLogEntry = {
    id: opId,
    op,
    key,
    value,
    outcome,
    evictedKey,
    detail,
  };

  return {
    entries,
    hits,
    misses,
    evictions,
    hitRateHistory,
    logs: [logEntry, ...snapshot.logs].slice(0, 40),
  };
}

function createInitialState(capacity = 4): SimState {
  const seed: WorkloadStep[] = [
    { op: 'PUT', key: 'A', value: 'user:1' },
    { op: 'PUT', key: 'B', value: 'user:2' },
    { op: 'GET', key: 'A' },
    { op: 'PUT', key: 'C', value: 'cfg:9' },
  ];
  let seq = 0;
  let opCount = 0;
  const policies: Record<PolicyId, PolicySnapshot> = {
    lru: createEmptyPolicy(),
    lfu: createEmptyPolicy(),
    fifo: createEmptyPolicy(),
  };

  for (const step of seed) {
    seq += 1;
    opCount += 1;
    for (const p of ['lru', 'lfu', 'fifo'] as PolicyId[]) {
      policies[p] = applyOpToPolicy(policies[p], p, step.op, step.key, step.value, capacity, seq, opCount);
    }
  }

  return {
    seq,
    opCount,
    capacity,
    policies,
  };
}

const LRU_CODE = `// O(1) LRU Cache using ES6 Map insertion-order guarantee
class LRUCache<K, V> {
  private map = new Map<K, V>();
  constructor(private readonly capacity: number) {}

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const val = this.map.get(key)!;
    // Delete & re-insert moves key to MRU tail of Map
    this.map.delete(key);
    this.map.set(key, val);
    return val;
  }

  put(key: K, value: V): K | undefined {
    if (this.map.has(key)) {
      this.map.delete(key);
    } else if (this.map.size >= this.capacity) {
      const lruKey = this.map.keys().next().value!;
      this.map.delete(lruKey);
      this.map.set(key, value);
      return lruKey; // Evicted key
    }
    this.map.set(key, value);
    return undefined;
  }
}`;

const LFU_CODE = `// O(1) LFU Cache using Key Map + Frequency-Bucket Linked Sets
class LFUCache<K, V> {
  private values = new Map<K, { val: V; freq: number }>();
  private buckets = new Map<number, Set<K>>();
  private minFreq = 0;

  constructor(private readonly capacity: number) {}

  private bump(key: K): void {
    const entry = this.values.get(key)!;
    const oldSet = this.buckets.get(entry.freq)!;
    oldSet.delete(key);
    if (oldSet.size === 0) {
      this.buckets.delete(entry.freq);
      if (this.minFreq === entry.freq) this.minFreq++;
    }
    entry.freq += 1;
    if (!this.buckets.has(entry.freq)) this.buckets.set(entry.freq, new Set());
    this.buckets.get(entry.freq)!.add(key);
  }

  get(key: K): V | undefined {
    if (!this.values.has(key)) return undefined;
    this.bump(key);
    return this.values.get(key)!.val;
  }

  put(key: K, val: V): K | undefined {
    if (this.capacity <= 0) return undefined;
    if (this.values.has(key)) {
      this.values.get(key)!.val = val;
      this.bump(key);
      return undefined;
    }
    let evicted: K | undefined;
    if (this.values.size >= this.capacity) {
      const minSet = this.buckets.get(this.minFreq)!;
      evicted = minSet.values().next().value!;
      minSet.delete(evicted);
      this.values.delete(evicted);
    }
    this.values.set(key, { val, freq: 1 });
    if (!this.buckets.has(1)) this.buckets.set(1, new Set());
    this.buckets.get(1)!.add(key);
    this.minFreq = 1;
    return evicted;
  }
}`;

export const Day30Tool: React.FC = () => {
  const [activePolicy, setActivePolicy] = useState<PolicyId>('lru');
  const [sim, setSim] = useState<SimState>(() => createInitialState(4));

  // Manual operation inputs
  const [keyInput, setKeyInput] = useState<string>('D');
  const [valInput, setValInput] = useState<string>('tok:8');

  // Workload trace player
  const [selectedPresetId, setSelectedPresetId] = useState<string>('zipf-hot');
  const [traceIndex, setTraceIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(700);

  // Code viewer
  const [codeTab, setCodeTab] = useState<'lru' | 'lfu'>('lru');
  const [copied, setCopied] = useState<boolean>(false);

  const selectedPreset = useMemo(
    () => WORKLOAD_PRESETS.find((p) => p.id === selectedPresetId) ?? WORKLOAD_PRESETS[0],
    [selectedPresetId]
  );

  const executeOp = useCallback((op: OpType, rawKey: string, rawValue?: string) => {
    const cleanKey = rawKey.trim().toUpperCase();
    if (!cleanKey) return;

    setSim((prev) => {
      const nextSeq = prev.seq + 1;
      const nextOpCount = prev.opCount + 1;
      const nextPolicies: Record<PolicyId, PolicySnapshot> = { ...prev.policies };

      for (const p of ['lru', 'lfu', 'fifo'] as PolicyId[]) {
        nextPolicies[p] = applyOpToPolicy(
          prev.policies[p],
          p,
          op,
          cleanKey,
          rawValue,
          prev.capacity,
          nextSeq,
          nextOpCount
        );
      }

      return {
        ...prev,
        seq: nextSeq,
        opCount: nextOpCount,
        policies: nextPolicies,
      };
    });
  }, []);

  const handleCapacityChange = (newCap: number) => {
    setSim((prev) => {
      const nextPolicies: Record<PolicyId, PolicySnapshot> = { ...prev.policies };
      for (const p of ['lru', 'lfu', 'fifo'] as PolicyId[]) {
        const entries = prev.policies[p].entries.map((e) => ({ ...e }));
        let evictions = prev.policies[p].evictions;
        while (entries.length > newCap) {
          const victimIdx = selectVictimIndex(entries, p);
          entries.splice(victimIdx, 1);
          evictions += 1;
        }
        nextPolicies[p] = { ...prev.policies[p], entries, evictions };
      }
      return { ...prev, capacity: newCap, policies: nextPolicies };
    });
  };

  const handleClear = (keepEmpty = true) => {
    setIsPlaying(false);
    setTraceIndex(0);
    if (keepEmpty) {
      setSim((prev) => ({
        seq: 0,
        opCount: 0,
        capacity: prev.capacity,
        policies: {
          lru: createEmptyPolicy(),
          lfu: createEmptyPolicy(),
          fifo: createEmptyPolicy(),
        },
      }));
    } else {
      setSim(createInitialState(sim.capacity));
    }
  };

  const stepTrace = useCallback(() => {
    if (traceIndex >= selectedPreset.steps.length) {
      setIsPlaying(false);
      return;
    }
    const step = selectedPreset.steps[traceIndex];
    executeOp(step.op, step.key, step.value);
    const nextIdx = traceIndex + 1;
    setTraceIndex(nextIdx);
    if (nextIdx >= selectedPreset.steps.length) {
      setIsPlaying(false);
    }
  }, [executeOp, selectedPreset.steps, traceIndex]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      stepTrace();
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, stepTrace]);

  const startPreset = (presetId: string) => {
    setIsPlaying(false);
    setSelectedPresetId(presetId);
    setTraceIndex(0);
    setSim((prev) => ({
      seq: 0,
      opCount: 0,
      capacity: prev.capacity,
      policies: {
        lru: createEmptyPolicy(),
        lfu: createEmptyPolicy(),
        fifo: createEmptyPolicy(),
      },
    }));
  };

  const activeSnap = sim.policies[activePolicy];
  const lastOp = activeSnap.logs[0] ?? null;
  const meta = POLICY_META[activePolicy];

  const orderedEntries = useMemo(() => {
    const list = [...activeSnap.entries];
    if (activePolicy === 'lru') {
      return list.sort((a, b) => b.orderSeq - a.orderSeq);
    }
    if (activePolicy === 'lfu') {
      return list.sort((a, b) => b.freq - a.freq || b.orderSeq - a.orderSeq);
    }
    return list.sort((a, b) => b.insertSeq - a.insertSeq);
  }, [activeSnap.entries, activePolicy]);

  const lfuBuckets = useMemo(() => {
    if (activePolicy !== 'lfu') return [];
    const grouped = new Map<number, CacheEntry[]>();
    for (const entry of activeSnap.entries) {
      const arr = grouped.get(entry.freq) ?? [];
      arr.push(entry);
      grouped.set(entry.freq, arr);
    }
    return Array.from(grouped.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([freq, items]) => ({
        freq,
        items: [...items].sort((a, b) => b.orderSeq - a.orderSeq),
      }));
  }, [activeSnap.entries, activePolicy]);

  const nextEvictKey = useMemo(() => {
    if (activeSnap.entries.length < sim.capacity) return null;
    const idx = selectVictimIndex(activeSnap.entries, activePolicy);
    return idx >= 0 ? activeSnap.entries[idx].key : null;
  }, [activeSnap.entries, activePolicy, sim.capacity]);

  const minFreq = useMemo(() => {
    if (activeSnap.entries.length === 0) return 0;
    return Math.min(...activeSnap.entries.map((e) => e.freq));
  }, [activeSnap.entries]);

  const computeHitRate = (snap: PolicySnapshot) => {
    const total = snap.hits + snap.misses;
    return total > 0 ? Math.round((snap.hits / total) * 1000) / 10 : 0;
  };

  const activeHitRate = computeHitRate(activeSnap);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(codeTab === 'lru' ? LRU_CODE : LFU_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const outcomeBadge = (outcome: OutcomeType) => {
    switch (outcome) {
      case 'HIT':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
      case 'UPDATE':
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
      case 'INSERT':
        return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
      case 'EVICT_INSERT':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
      case 'DELETE':
        return 'bg-violet-500/15 text-violet-300 border-violet-500/40';
      default:
        return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    }
  };

  return (
    <div className="space-y-5">
      {/* Policy Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(['lru', 'lfu', 'fifo'] as PolicyId[]).map((pid) => {
          const pMeta = POLICY_META[pid];
          const pSnap = sim.policies[pid];
          const active = activePolicy === pid;
          const pHitRate = computeHitRate(pSnap);
          return (
            <button
              key={pid}
              onClick={() => setActivePolicy(pid)}
              className={`text-left p-3.5 rounded-xl border transition-all ${
                active
                  ? `${pMeta.accentBg} ${pMeta.accentBorder} shadow-sm`
                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold ${active ? pMeta.accentText : 'text-slate-100'}`}>
                    {pMeta.name}
                  </span>
                  <span className="text-[11px] text-slate-400">{pMeta.fullName}</span>
                </div>
                <span className={`font-mono text-xs font-bold ${pMeta.accentText}`}>{pHitRate}% hit</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{pMeta.summary}</p>
              <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>{pMeta.structure}</span>
                <span>
                  {pSnap.hits}H / {pSnap.misses}M · {pSnap.evictions} evict
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Workspace: Operations Console + Internal Data Structure Visualizer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Operations & Workload Player */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              Cache Operations & Capacity
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleClear(false)}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 transition-colors"
                title="Reset with seed items"
              >
                Seed
              </button>
              <button
                onClick={() => handleClear(true)}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 flex items-center gap-1 transition-colors"
                title="Clear all cache slots"
              >
                <RotateCcw className="w-3 h-3" /> Clear
              </button>
            </div>
          </div>

          {/* Capacity Slider */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">Cache Capacity (Max Slots)</span>
              <span className="font-mono font-bold text-emerald-400">
                {activeSnap.entries.length} / {sim.capacity} slots
              </span>
            </div>
            <input
              type="range"
              min={2}
              max={8}
              value={sim.capacity}
              onChange={(e) => handleCapacityChange(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          {/* Manual PUT / GET / DEL */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Key</label>
                <input
                  type="text"
                  maxLength={10}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                  placeholder="e.g. A"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Value (for PUT)</label>
                <input
                  type="text"
                  maxLength={16}
                  value={valInput}
                  onChange={(e) => setValInput(e.target.value)}
                  placeholder="e.g. tok:8"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => executeOp('PUT', keyInput, valInput)}
                className="py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> PUT
              </button>
              <button
                onClick={() => executeOp('GET', keyInput)}
                className="py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-bold text-xs transition-colors flex items-center justify-center gap-1"
              >
                <Search className="w-3.5 h-3.5" /> GET
              </button>
              <button
                onClick={() => executeOp('DEL', keyInput)}
                className="py-2 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold text-xs transition-colors flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> DEL
              </button>
            </div>

            {/* Quick Key Chips */}
            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                1-Click Key Access (GET) / Select
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_KEYS.map((k) => {
                  const inCache = activeSnap.entries.some((e) => e.key === k);
                  return (
                    <button
                      key={k}
                      onClick={() => {
                        setKeyInput(k);
                        executeOp('GET', k);
                      }}
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-bold border transition-all ${
                        inCache
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                      }`}
                      title={inCache ? `GET ${k} (currently cached)` : `GET ${k} (cache miss)`}
                    >
                      {k}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Workload Trace Replay */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-lg p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Workload Trace Simulator
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Step {traceIndex} / {selectedPreset.steps.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {WORKLOAD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => startPreset(preset.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    selectedPresetId === preset.id
                      ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">{selectedPreset.subtitle}</p>

            {/* Step preview chips */}
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto py-0.5">
              {selectedPreset.steps.map((st, idx) => (
                <span
                  key={idx}
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                    idx < traceIndex
                      ? 'bg-slate-800/50 border-slate-800 text-slate-500 line-through'
                      : idx === traceIndex
                      ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {st.op === 'PUT' ? `+${st.key}` : st.key}
                </span>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (traceIndex >= selectedPreset.steps.length) {
                      startPreset(selectedPresetId);
                      setIsPlaying(true);
                    } else {
                      setIsPlaying((p) => !p);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1 transition-colors"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : traceIndex >= selectedPreset.steps.length ? 'Replay' : 'Play'}
                </button>
                <button
                  onClick={stepTrace}
                  disabled={traceIndex >= selectedPreset.steps.length}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs text-slate-200 flex items-center gap-1 transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5" /> Step
                </button>
              </div>
              <select
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
                className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-300 outline-none"
              >
                <option value={1200}>Slow (1.2s)</option>
                <option value={700}>Normal (0.7s)</option>
                <option value={350}>Fast (0.35s)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Right: Internal Memory & Structure Visualizer */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Database className={`w-3.5 h-3.5 ${meta.accentText}`} />
                {meta.name} Internal Memory Layout
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">{meta.evictRule}</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300">
              {meta.structure}
            </span>
          </div>

          {/* Last Operation Trace Banner */}
          {lastOp ? (
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-bold ${outcomeBadge(lastOp.outcome)}`}>
                  {lastOp.outcome}
                </span>
                <span className="font-mono text-xs font-bold text-slate-100">
                  {lastOp.op}({lastOp.key}
                  {lastOp.value ? `, "${lastOp.value}"` : ''})
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">{lastOp.detail}</p>
            </div>
          ) : (
            <div className="bg-slate-950/60 border border-dashed border-slate-800 rounded-lg p-3 text-xs text-slate-500 text-center">
              Cache is empty. Run PUT, GET, or play a workload trace to inspect pointer mutations.
            </div>
          )}

          {/* HashMap Index Strip */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                HashMap O(1) Key Index
              </span>
              <span className="font-mono text-slate-500">size = {activeSnap.entries.length}</span>
            </div>
            {activeSnap.entries.length === 0 ? (
              <div className="text-[11px] font-mono text-slate-600 py-1">{'{ /* empty map */ }'}</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {[...activeSnap.entries]
                  .sort((a, b) => a.key.localeCompare(b.key))
                  .map((entry) => {
                    const isLastKey = lastOp?.key === entry.key;
                    const isNextVictim = nextEvictKey === entry.key;
                    return (
                      <div
                        key={entry.key}
                        className={`px-2 py-1 rounded-md border font-mono text-[11px] flex items-center gap-1.5 transition-all ${
                          isLastKey
                            ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-200'
                            : isNextVictim
                            ? 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        <span className="font-bold">"{entry.key}"</span>
                        <span className="text-slate-500">→</span>
                        <span className="text-slate-400">*{entry.value}</span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Doubly Linked List / Frequency Bucket View */}
          <div className="flex-1 bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className={`w-3.5 h-3.5 ${meta.accentText}`} />
                {activePolicy === 'lru'
                  ? 'Doubly Linked List (HEAD = MRU → TAIL = LRU)'
                  : activePolicy === 'lfu'
                  ? `Frequency Buckets (minFreq = ${minFreq})`
                  : 'Insertion Queue (HEAD = Newest → TAIL = Oldest)'}
              </span>
              {nextEvictKey && (
                <span className="flex items-center gap-1 text-rose-400 font-mono text-[10px]">
                  <AlertTriangle className="w-3 h-3" /> Next victim: "{nextEvictKey}"
                </span>
              )}
            </div>

            {activeSnap.entries.length === 0 ? (
              <div className="h-36 flex items-center justify-center text-xs text-slate-600 font-mono">
                [ HEAD ] ⇄ null ⇄ [ TAIL ]
              </div>
            ) : activePolicy === 'lfu' ? (
              <div className="space-y-2.5">
                {lfuBuckets.map((bucket) => {
                  const isMinBucket = bucket.freq === minFreq;
                  return (
                    <div
                      key={bucket.freq}
                      className={`p-2.5 rounded-lg border ${
                        isMinBucket
                          ? 'bg-rose-500/5 border-rose-500/35'
                          : 'bg-slate-900/70 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2 text-[11px]">
                        <span className="font-mono font-bold text-cyan-300">
                          freq = {bucket.freq}
                        </span>
                        {isMinBucket && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 font-mono text-[10px]">
                            minFreq bucket (LRU tail evicted first)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {bucket.items.map((item, idx) => {
                          const isVictim = nextEvictKey === item.key;
                          const isLastTouched = lastOp?.key === item.key;
                          return (
                            <React.Fragment key={item.key}>
                              <div
                                className={`min-w-[92px] p-2 rounded-lg border transition-all ${
                                  isLastTouched
                                    ? 'bg-emerald-500/15 border-emerald-500/60 shadow-sm shadow-emerald-500/10'
                                    : isVictim
                                    ? 'bg-rose-500/15 border-rose-500/60'
                                    : 'bg-slate-950 border-slate-800'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-sm text-slate-100">
                                    {item.key}
                                  </span>
                                  {isVictim && (
                                    <span className="text-[9px] font-mono font-bold text-rose-300 uppercase">
                                      victim
                                    </span>
                                  )}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400 truncate">
                                  {item.value}
                                </div>
                              </div>
                              {idx < bucket.items.length - 1 && (
                                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 py-2">
                {orderedEntries.map((item, idx) => {
                  const isHead = idx === 0;
                  const isTail = idx === orderedEntries.length - 1;
                  const isVictim = nextEvictKey === item.key;
                  const isLastTouched = lastOp?.key === item.key;
                  return (
                    <React.Fragment key={item.key}>
                      <div
                        className={`min-w-[104px] p-2.5 rounded-xl border transition-all ${
                          isLastTouched
                            ? 'bg-emerald-500/15 border-emerald-500/60 shadow-sm shadow-emerald-500/10'
                            : isVictim
                            ? 'bg-rose-500/15 border-rose-500/60'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400">
                            {isHead ? (activePolicy === 'lru' ? 'MRU' : 'NEW') : isTail ? (activePolicy === 'lru' ? 'LRU' : 'OLD') : `#${idx + 1}`}
                          </span>
                          {isVictim && (
                            <span className="px-1 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-mono font-bold">
                              EVICT
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-base font-bold text-slate-100">{item.key}</div>
                        <div className="font-mono text-[11px] text-slate-400 truncate">{item.value}</div>
                        <div className="mt-1 pt-1 border-t border-slate-800/80 flex justify-between text-[9px] font-mono text-slate-500">
                          <span>hits:{item.freq}</span>
                          <span>seq:{activePolicy === 'lru' ? item.orderSeq : item.insertSeq}</span>
                        </div>
                      </div>
                      {idx < orderedEntries.length - 1 && (
                        <ArrowLeftRight className="w-4 h-4 text-slate-600 shrink-0" />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Telemetry: Shadow Policy Comparison + SVG Hit-Rate Trajectory + Operation Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Hit Rate Sparkline & Parallel Shadow Benchmark */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Shadow Benchmark & Hit-Rate Trajectory
            </h3>
            <span className={`font-mono text-xs font-bold ${meta.accentText}`}>
              {meta.name}: {activeHitRate}%
            </span>
          </div>

          {/* Parallel Policy Comparison Bars */}
          <div className="space-y-2">
            {(['lru', 'lfu', 'fifo'] as PolicyId[]).map((pid) => {
              const pMeta = POLICY_META[pid];
              const pSnap = sim.policies[pid];
              const rate = computeHitRate(pSnap);
              return (
                <div key={pid} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className={pid === activePolicy ? pMeta.accentText + ' font-bold' : 'text-slate-400'}>
                      {pMeta.name} {pid === activePolicy ? '(active)' : ''}
                    </span>
                    <span className="text-slate-300">
                      {rate}% ({pSnap.hits} hits / {pSnap.misses} misses)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full transition-all duration-300 rounded-full"
                      style={{
                        width: `${rate}%`,
                        backgroundColor: pMeta.strokeColor,
                        opacity: pid === activePolicy ? 1 : 0.45,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* SVG Hit-Rate Trajectory Chart */}
          <div className="bg-slate-950 border border-slate-800/80 rounded-lg p-3">
            <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono mb-1.5">
              <span>Cumulative Hit Rate % Over Operations</span>
              <span>Last {activeSnap.hitRateHistory.length} ops</span>
            </div>
            <svg viewBox="0 0 360 90" className="w-full h-24 overflow-visible">
              <line x1="0" y1="22.5" x2="360" y2="22.5" stroke="#1e293b" strokeDasharray="3 3" />
              <line x1="0" y1="45" x2="360" y2="45" stroke="#1e293b" strokeDasharray="3 3" />
              <line x1="0" y1="67.5" x2="360" y2="67.5" stroke="#1e293b" strokeDasharray="3 3" />
              {(['fifo', 'lfu', 'lru'] as PolicyId[]).map((pid) => {
                const hist = sim.policies[pid].hitRateHistory;
                if (hist.length < 2) return null;
                const points = hist
                  .map((val, idx) => {
                    const x = (idx / Math.max(1, hist.length - 1)) * 360;
                    const y = 85 - (val / 100) * 80;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                const isMain = pid === activePolicy;
                return (
                  <polyline
                    key={pid}
                    fill="none"
                    stroke={POLICY_META[pid].strokeColor}
                    strokeWidth={isMain ? 2.4 : 1.2}
                    strokeOpacity={isMain ? 1 : 0.35}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={points}
                  />
                );
              })}
            </svg>
          </div>
        </div>

        {/* Operation Trace Log */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Operation Trace Log ({meta.name})
            </h3>
            <span className="text-[11px] font-mono text-slate-500">{activeSnap.logs.length} recent</span>
          </div>

          <div className="flex-1 bg-slate-950 border border-slate-800/80 rounded-lg overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-800/60">
            {activeSnap.logs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-600">No operations recorded yet.</div>
            ) : (
              activeSnap.logs.map((entry) => (
                <div key={entry.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-slate-600 w-5">#{entry.id}</span>
                    {entry.outcome === 'HIT' || entry.outcome === 'UPDATE' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : entry.outcome === 'EVICT_INSERT' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="font-mono font-bold text-slate-200">
                      {entry.op}({entry.key}
                      {entry.value ? `, ${entry.value}` : ''})
                    </span>
                    {entry.evictedKey && (
                      <span className="font-mono text-[10px] text-rose-400 truncate">
                        evicted:{entry.evictedKey}
                      </span>
                    )}
                  </div>
                  <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] shrink-0 ${outcomeBadge(entry.outcome)}`}>
                    {entry.outcome}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* TypeScript Reference Implementation Export */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              O(1) TypeScript Implementation
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              <button
                onClick={() => setCodeTab('lru')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  codeTab === 'lru' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                LRU Cache
              </button>
              <button
                onClick={() => setCodeTab('lfu')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  codeTab === 'lfu' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                LFU Cache
              </button>
            </div>
            <button
              onClick={handleCopyCode}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
        <pre className="p-3.5 bg-slate-950 border border-slate-800/80 rounded-lg font-mono text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
          {codeTab === 'lru' ? LRU_CODE : LFU_CODE}
        </pre>
      </div>
    </div>
  );
};
