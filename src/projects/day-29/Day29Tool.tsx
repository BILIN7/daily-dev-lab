import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Activity,
  Play,
  Pause,
  RotateCcw,
  Zap,
  Send,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  Code2,
  Sliders,
  Clock,
  Droplets,
  Layers,
  Gauge,
  Flame,
} from 'lucide-react';

type AlgorithmId = 'token-bucket' | 'leaky-bucket' | 'fixed-window' | 'sliding-window';
type TrafficPattern = 'off' | 'steady' | 'spiky' | 'flood';

interface RequestLogEntry {
  id: number;
  timeSec: number;
  status: 200 | 429;
  remaining: number;
  retryAfterSec: number | null;
  note: string;
}

interface AlgorithmMeta {
  id: AlgorithmId;
  name: string;
  shortDesc: string;
  pros: string;
  cons: string;
  complexity: string;
}

const ALGORITHMS: AlgorithmMeta[] = [
  {
    id: 'token-bucket',
    name: 'Token Bucket',
    shortDesc: 'Tokens refill at a steady rate up to a max burst capacity.',
    pros: 'Allows controlled bursts; memory-efficient O(1) state.',
    cons: 'Two parameters (rate + burst) require tuning.',
    complexity: 'O(1) time · O(1) space',
  },
  {
    id: 'leaky-bucket',
    name: 'Leaky Bucket',
    shortDesc: 'Incoming requests enter a FIFO queue and drain at a constant rate.',
    pros: 'Smooths spiky traffic into a uniform downstream rate.',
    cons: 'Adds queuing latency; bursts still drop when queue is full.',
    complexity: 'O(1) time · O(C) queue',
  },
  {
    id: 'fixed-window',
    name: 'Fixed Window',
    shortDesc: 'Counts requests inside discrete, aligned time intervals.',
    pros: 'Dead-simple counter; minimal memory footprint.',
    cons: 'Boundary spike: 2x traffic possible across window edges.',
    complexity: 'O(1) time · O(1) space',
  },
  {
    id: 'sliding-window',
    name: 'Sliding Window Log',
    shortDesc: 'Tracks exact request timestamps within a rolling time window.',
    pros: 'Zero boundary bursts; mathematically exact rate enforcement.',
    cons: 'Stores O(N) timestamps per active client.',
    complexity: 'O(N) prune · O(N) space',
  },
];

const TICK_MS = 100; // 100ms simulation step

export const Day29Tool: React.FC = () => {
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('token-bucket');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [trafficPattern, setTrafficPattern] = useState<TrafficPattern>('off');

  // Configurable parameters
  const [capacity, setCapacity] = useState<number>(8);
  const [rate, setRate] = useState<number>(2); // tokens/sec or drain/sec
  const [windowSec, setWindowSec] = useState<number>(5);

  // Simulation clock in seconds
  const [simTime, setSimTime] = useState<number>(0);

  // Algorithm states
  const [tokens, setTokens] = useState<number>(8);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [drainProgress, setDrainProgress] = useState<number>(0);
  const [fixedCount, setFixedCount] = useState<number>(0);
  const [windowStart, setWindowStart] = useState<number>(0);
  const [slidingLog, setSlidingLog] = useState<number[]>([]);

  // Telemetry & logs
  const [logs, setLogs] = useState<RequestLogEntry[]>([]);
  const [stats, setStats] = useState({ total: 0, allowed: 0, limited: 0 });
  const [lastDecision, setLastDecision] = useState<'allowed' | 'limited' | null>(null);

  // Code export UI
  const [codeLang, setCodeLang] = useState<'typescript' | 'redis'>('typescript');
  const [copied, setCopied] = useState<boolean>(false);

  const reqCounterRef = useRef<number>(0);
  const stateRef = useRef({
    simTime,
    tokens,
    queueCount,
    drainProgress,
    fixedCount,
    windowStart,
    slidingLog,
    capacity,
    rate,
    windowSec,
    algorithm,
  });

  stateRef.current = {
    simTime,
    tokens,
    queueCount,
    drainProgress,
    fixedCount,
    windowStart,
    slidingLog,
    capacity,
    rate,
    windowSec,
    algorithm,
  };

  const resetSimulation = useCallback(
    (nextAlgo?: AlgorithmId) => {
      const targetAlgo = nextAlgo ?? stateRef.current.algorithm;
      const cap = stateRef.current.capacity;
      reqCounterRef.current = 0;
      setSimTime(0);
      setTokens(cap);
      setQueueCount(0);
      setDrainProgress(0);
      setFixedCount(0);
      setWindowStart(0);
      setSlidingLog([]);
      setLogs([]);
      setStats({ total: 0, allowed: 0, limited: 0 });
      setLastDecision(null);
      if (nextAlgo) setAlgorithm(targetAlgo);
    },
    []
  );

  // Clamp token/queue counts if capacity slider decreases
  useEffect(() => {
    setTokens((prev) => Math.min(prev, capacity));
    setQueueCount((prev) => Math.min(prev, capacity));
  }, [capacity]);

  const sendRequests = useCallback((count: number) => {
    const s = stateRef.current;
    const newEntries: RequestLogEntry[] = [];
    let curTokens = s.tokens;
    let curQueue = s.queueCount;
    let curFixed = s.fixedCount;
    let curLog = [...s.slidingLog];
    let allowedDelta = 0;
    let limitedDelta = 0;
    let latestDecision: 'allowed' | 'limited' = 'allowed';

    for (let i = 0; i < count; i++) {
      reqCounterRef.current += 1;
      const reqId = reqCounterRef.current;
      let allowed = false;
      let remaining = 0;
      let retryAfterSec: number | null = null;
      let note = '';

      if (s.algorithm === 'token-bucket') {
        if (curTokens >= 1) {
          curTokens -= 1;
          allowed = true;
          remaining = Math.floor(curTokens);
          note = `Consumed 1 token (${curTokens.toFixed(1)} left)`;
        } else {
          allowed = false;
          remaining = 0;
          retryAfterSec = Number(((1 - curTokens) / s.rate).toFixed(2));
          note = `Bucket empty · wait ${retryAfterSec}s`;
        }
      } else if (s.algorithm === 'leaky-bucket') {
        if (curQueue < s.capacity) {
          curQueue += 1;
          allowed = true;
          remaining = s.capacity - curQueue;
          note = `Queued (${curQueue}/${s.capacity})`;
        } else {
          allowed = false;
          remaining = 0;
          retryAfterSec = Number((1 / s.rate).toFixed(2));
          note = `Queue overflow (${s.capacity}/${s.capacity})`;
        }
      } else if (s.algorithm === 'fixed-window') {
        if (curFixed < s.capacity) {
          curFixed += 1;
          allowed = true;
          remaining = s.capacity - curFixed;
          note = `Window count ${curFixed}/${s.capacity}`;
        } else {
          allowed = false;
          remaining = 0;
          const elapsedInWin = s.simTime - s.windowStart;
          retryAfterSec = Number(Math.max(0.1, s.windowSec - elapsedInWin).toFixed(1));
          note = `Window full · resets in ${retryAfterSec}s`;
        }
      } else if (s.algorithm === 'sliding-window') {
        const cutoff = s.simTime - s.windowSec;
        curLog = curLog.filter((t) => t > cutoff);
        if (curLog.length < s.capacity) {
          curLog.push(s.simTime);
          allowed = true;
          remaining = s.capacity - curLog.length;
          note = `Rolling log ${curLog.length}/${s.capacity}`;
        } else {
          allowed = false;
          remaining = 0;
          const oldest = curLog[0] ?? s.simTime;
          retryAfterSec = Number(Math.max(0.1, oldest + s.windowSec - s.simTime).toFixed(2));
          note = `Rolling limit hit · oldest expires in ${retryAfterSec}s`;
        }
      }

      if (allowed) {
        allowedDelta += 1;
        latestDecision = 'allowed';
      } else {
        limitedDelta += 1;
        latestDecision = 'limited';
      }

      newEntries.push({
        id: reqId,
        timeSec: Number(s.simTime.toFixed(1)),
        status: allowed ? 200 : 429,
        remaining,
        retryAfterSec,
        note,
      });
    }

    setTokens(curTokens);
    setQueueCount(curQueue);
    setFixedCount(curFixed);
    setSlidingLog(curLog);
    setLastDecision(latestDecision);
    setStats((prev) => ({
      total: prev.total + count,
      allowed: prev.allowed + allowedDelta,
      limited: prev.limited + limitedDelta,
    }));
    setLogs((prev) => [...newEntries.reverse(), ...prev].slice(0, 40));
  }, []);

  // Main simulation tick loop
  useEffect(() => {
    if (!isRunning) return;

    const timer = setInterval(() => {
      const dt = TICK_MS / 1000;
      const s = stateRef.current;
      const nextTime = Number((s.simTime + dt).toFixed(2));
      setSimTime(nextTime);

      // Token bucket refill
      if (s.algorithm === 'token-bucket') {
        setTokens((prev) => Math.min(s.capacity, Number((prev + s.rate * dt).toFixed(4))));
      }

      // Leaky bucket constant drain
      if (s.algorithm === 'leaky-bucket') {
        setDrainProgress((prev) => {
          if (s.queueCount === 0) return 0;
          const nextProg = prev + s.rate * dt;
          if (nextProg >= 1) {
            const drained = Math.floor(nextProg);
            setQueueCount((q) => Math.max(0, q - drained));
            return nextProg - drained;
          }
          return nextProg;
        });
      }

      // Fixed window boundary reset
      if (s.algorithm === 'fixed-window') {
        if (nextTime - s.windowStart >= s.windowSec) {
          setWindowStart(nextTime);
          setFixedCount(0);
        }
      }

      // Sliding window prune expired timestamps
      if (s.algorithm === 'sliding-window') {
        const cutoff = nextTime - s.windowSec;
        setSlidingLog((prev) => {
          if (prev.length === 0 || prev[0] > cutoff) return prev;
          return prev.filter((t) => t > cutoff);
        });
      }

      // Auto traffic generator
      if (trafficPattern === 'steady') {
        if (Math.random() < 0.25) sendRequests(1); // ~2.5 req/s
      } else if (trafficPattern === 'spiky') {
        const r = Math.random();
        if (r < 0.04) sendRequests(5);
        else if (r < 0.14) sendRequests(1);
      } else if (trafficPattern === 'flood') {
        sendRequests(Math.random() < 0.5 ? 2 : 1); // ~15 req/s
      }
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [isRunning, trafficPattern, sendRequests]);

  const activeMeta = ALGORITHMS.find((a) => a.id === algorithm)!;
  const acceptRate = stats.total > 0 ? Math.round((stats.allowed / stats.total) * 100) : 100;

  const getGeneratedCode = (): string => {
    if (codeLang === 'typescript') {
      switch (algorithm) {
        case 'token-bucket':
          return `// Token Bucket Rate Limiter (In-Memory)
export class TokenBucket {
  private tokens = ${capacity};
  private lastRefill = Date.now();

  constructor(private capacity = ${capacity}, private refillPerSec = ${rate}) {}

  allow(): boolean {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec);
    this.lastRefill = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}`;
        case 'leaky-bucket':
          return `// Leaky Bucket Rate Limiter (Constant Drain)
export class LeakyBucket {
  private water = 0;
  private lastLeak = Date.now();

  constructor(private capacity = ${capacity}, private drainPerSec = ${rate}) {}

  allow(): boolean {
    const now = Date.now();
    const leaked = ((now - this.lastLeak) / 1000) * this.drainPerSec;
    this.water = Math.max(0, this.water - leaked);
    this.lastLeak = now;
    if (this.water + 1 > this.capacity) return false;
    this.water += 1;
    return true;
  }
}`;
        case 'fixed-window':
          return `// Fixed Window Counter Rate Limiter
export class FixedWindowLimiter {
  private count = 0;
  private windowStart = Date.now();

  constructor(private maxReq = ${capacity}, private windowMs = ${windowSec * 1000}) {}

  allow(): boolean {
    const now = Date.now();
    if (now - this.windowStart >= this.windowMs) {
      this.windowStart = now;
      this.count = 0;
    }
    if (this.count >= this.maxReq) return false;
    this.count += 1;
    return true;
  }
}`;
        case 'sliding-window':
          return `// Sliding Window Log Rate Limiter
export class SlidingWindowLimiter {
  private timestamps: number[] = [];

  constructor(private maxReq = ${capacity}, private windowMs = ${windowSec * 1000}) {}

  allow(): boolean {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    while (this.timestamps.length && this.timestamps[0] <= cutoff) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= this.maxReq) return false;
    this.timestamps.push(now);
    return true;
  }
}`;
      }
    } else {
      switch (algorithm) {
        case 'token-bucket':
          return `-- Redis Lua Script: Atomic Token Bucket (cap=${capacity}, rate=${rate}/s)
local key = KEYS[1]
local now = tonumber(ARGV[1])
local data = redis.call("HMGET", key, "tokens", "ts")
local tokens = tonumber(data[1]) or ${capacity}
local ts = tonumber(data[2]) or now
tokens = math.min(${capacity}, tokens + ((now - ts) / 1000) * ${rate})
if tokens < 1 then return 0 end
redis.call("HMSET", key, "tokens", tokens - 1, "ts", now)
redis.call("EXPIRE", key, ${Math.ceil(capacity / rate) + 5})
return 1`;
        case 'leaky-bucket':
          return `-- Redis Lua Script: Leaky Bucket (cap=${capacity}, drain=${rate}/s)
local key = KEYS[1]
local now = tonumber(ARGV[1])
local data = redis.call("HMGET", key, "water", "ts")
local water = tonumber(data[1]) or 0
local ts = tonumber(data[2]) or now
water = math.max(0, water - ((now - ts) / 1000) * ${rate})
if water + 1 > ${capacity} then return 0 end
redis.call("HMSET", key, "water", water + 1, "ts", now)
return 1`;
        case 'fixed-window':
          return `-- Redis Atomic Fixed Window (max=${capacity}, window=${windowSec}s)
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], ${windowSec})
end
if current > ${capacity} then return 0 end
return 1`;
        case 'sliding-window':
          return `-- Redis Sorted Set Sliding Window (max=${capacity}, window=${windowSec}s)
local now = tonumber(ARGV[1])
local cutoff = now - ${windowSec * 1000}
redis.call("ZREMRANGEBYSCORE", KEYS[1], 0, cutoff)
local count = redis.call("ZCARD", KEYS[1])
if count >= ${capacity} then return 0 end
redis.call("ZADD", KEYS[1], now, now .. "-" .. math.random(1000))
redis.call("PEXPIRE", KEYS[1], ${windowSec * 1000})
return 1`;
      }
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getGeneratedCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const windowElapsed = Math.min(windowSec, Math.max(0, simTime - windowStart));
  const windowProgressPct = Math.round((windowElapsed / windowSec) * 100);

  return (
    <div className="space-y-5">
      {/* Algorithm Selector Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {ALGORITHMS.map((algo) => {
          const active = algo.id === algorithm;
          return (
            <button
              key={algo.id}
              onClick={() => resetSimulation(algo.id)}
              className={`text-left p-3 rounded-xl border transition-all ${
                active
                  ? 'bg-emerald-500/10 border-emerald-500/60 shadow-sm shadow-emerald-500/10'
                  : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className={`text-xs font-bold ${active ? 'text-emerald-400' : 'text-slate-200'}`}>
                  {algo.name}
                </span>
                {active && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
              </div>
              <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{algo.shortDesc}</p>
            </button>
          );
        })}
      </div>

      {/* Main Grid: Controls + Visualizer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Controls & Parameters */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" />
              Parameters & Traffic
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsRunning((r) => !r)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 transition-colors"
              >
                {isRunning ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3 text-emerald-400" />}
                {isRunning ? 'Pause' : 'Resume'}
              </button>
              <button
                onClick={() => resetSimulation()}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
                title="Reset simulation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-3 bg-slate-950/60 border border-slate-800/80 rounded-lg p-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400">
                  {algorithm === 'token-bucket'
                    ? 'Burst Capacity (Tokens)'
                    : algorithm === 'leaky-bucket'
                    ? 'Queue Capacity'
                    : 'Max Requests / Window'}
                </span>
                <span className="font-mono font-bold text-emerald-400">{capacity}</span>
              </div>
              <input
                type="range"
                min={2}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {algorithm === 'token-bucket' || algorithm === 'leaky-bucket' ? (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">
                    {algorithm === 'token-bucket' ? 'Refill Rate (tokens/sec)' : 'Drain Rate (req/sec)'}
                  </span>
                  <span className="font-mono font-bold text-cyan-400">{rate} /s</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={8}
                  step={0.5}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
            ) : (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Window Duration (sec)</span>
                  <span className="font-mono font-bold text-cyan-400">{windowSec}s</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={15}
                  step={1}
                  value={windowSec}
                  onChange={(e) => setWindowSec(Number(e.target.value))}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Manual Request Triggers */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Manual Injection
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => sendRequests(1)}
                className="py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" /> +1 Req
              </button>
              <button
                onClick={() => sendRequests(5)}
                className="py-2 px-3 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> Burst +5
              </button>
              <button
                onClick={() => sendRequests(10)}
                className="py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" /> Burst +10
              </button>
            </div>
          </div>

          {/* Auto Traffic Generator */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Auto Traffic Generator
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {(['off', 'steady', 'spiky', 'flood'] as TrafficPattern[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setTrafficPattern(mode)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold capitalize border transition-colors cursor-pointer ${
                    trafficPattern === mode
                      ? 'bg-indigo-500/20 border-indigo-400 text-indigo-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode === 'flood' ? 'DDoS' : mode}
                </button>
              ))}
            </div>
          </div>

          {/* Trade-off Note */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-lg p-3 text-[11px] space-y-1">
            <div className="flex items-center justify-between text-slate-300 font-semibold">
              <span>{activeMeta.name} Trade-offs</span>
              <span className="font-mono text-[10px] text-emerald-400">{activeMeta.complexity}</span>
            </div>
            <p className="text-emerald-300/90">+ {activeMeta.pros}</p>
            <p className="text-amber-300/90">- {activeMeta.cons}</p>
          </div>
        </div>

        {/* Right: Live Visual Engine */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Live State Visualizer
              </span>
            </div>
            <div className="flex items-center gap-2">
              {lastDecision && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold flex items-center gap-1 ${
                    lastDecision === 'allowed'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  }`}
                >
                  {lastDecision === 'allowed' ? (
                    <ShieldCheck className="w-3 h-3" />
                  ) : (
                    <ShieldAlert className="w-3 h-3" />
                  )}
                  {lastDecision === 'allowed' ? '200 OK' : '429 LIMITED'}
                </span>
              )}
              <span className="font-mono text-xs text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                {simTime.toFixed(1)}s
              </span>
            </div>
          </div>

          {/* Algorithm-Specific Visual */}
          <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-center min-h-[210px]">
            {algorithm === 'token-bucket' && (
              <div className="flex flex-col sm:flex-row items-center gap-6">
                {/* Visual Bucket */}
                <div className="relative w-36 h-44 border-2 border-t-0 border-cyan-500/50 rounded-b-2xl bg-slate-900/60 overflow-hidden flex flex-col justify-end shrink-0">
                  <div
                    className="w-full bg-gradient-to-t from-emerald-500/50 to-cyan-400/40 transition-all duration-100"
                    style={{ height: `${Math.min(100, (tokens / capacity) * 100)}%` }}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <Droplets className="w-5 h-5 text-cyan-300 mb-1" />
                    <span className="font-mono text-xl font-bold text-white">{tokens.toFixed(1)}</span>
                    <span className="text-[10px] text-slate-300 uppercase tracking-wider">/ {capacity} tokens</span>
                  </div>
                </div>

                {/* Token Slots Grid */}
                <div className="flex-1 w-full space-y-3">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Available Whole Tokens</span>
                    <span className="font-mono text-emerald-400">
                      {Math.floor(tokens)} / {capacity}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {Array.from({ length: capacity }).map((_, idx) => {
                      const filled = idx < Math.floor(tokens);
                      const partial = !filled && idx === Math.floor(tokens) && tokens % 1 > 0.05;
                      return (
                        <div
                          key={idx}
                          className={`h-7 rounded-md border flex items-center justify-center text-[10px] font-mono transition-all ${
                            filled
                              ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-300'
                              : partial
                              ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                              : 'bg-slate-900 border-slate-800 text-slate-600'
                          }`}
                        >
                          {filled ? 'T' : partial ? `${Math.round((tokens % 1) * 100)}%` : '·'}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Refilling continuously at <span className="text-cyan-400 font-mono">{rate} tokens/sec</span>. Each
                    accepted request consumes 1 token.
                  </p>
                </div>
              </div>
            )}

            {algorithm === 'leaky-bucket' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-400" />
                    FIFO Request Queue ({queueCount} / {capacity} occupied)
                  </span>
                  <span className="font-mono text-cyan-400">Draining @ {rate} req/s</span>
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {Array.from({ length: capacity }).map((_, idx) => {
                    const occupied = idx < queueCount;
                    return (
                      <div
                        key={idx}
                        className={`h-12 rounded-lg border flex flex-col items-center justify-center text-[10px] font-mono transition-all ${
                          occupied
                            ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200'
                            : 'bg-slate-900 border-slate-800 text-slate-600'
                        }`}
                      >
                        <span>#{idx + 1}</span>
                        <span className="text-[9px]">{occupied ? 'QUEUED' : 'FREE'}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Next Drip Progress</span>
                    <span className="font-mono">{Math.round(drainProgress * 100)}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full bg-cyan-400 transition-all duration-100"
                      style={{ width: `${Math.round(drainProgress * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {algorithm === 'fixed-window' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Current Window [{windowStart.toFixed(1)}s – {(windowStart + windowSec).toFixed(1)}s]
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {fixedCount} / {capacity} used
                  </span>
                </div>
                <div className="w-full h-3 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-100"
                    style={{ width: `${windowProgressPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                  {Array.from({ length: capacity }).map((_, idx) => {
                    const used = idx < fixedCount;
                    return (
                      <div
                        key={idx}
                        className={`h-9 rounded-md border flex items-center justify-center text-[11px] font-mono ${
                          used
                            ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-600'
                        }`}
                      >
                        {used ? 'REQ' : '·'}
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-400">
                  Counter hard-resets to 0 in{' '}
                  <span className="text-cyan-400 font-mono">{(windowSec - windowElapsed).toFixed(1)}s</span>.
                </p>
              </div>
            )}

            {algorithm === 'sliding-window' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">
                    Rolling Window [{Math.max(0, simTime - windowSec).toFixed(1)}s → {simTime.toFixed(1)}s]
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    {slidingLog.length} / {capacity} active
                  </span>
                </div>

                {/* Rolling Timeline Track */}
                <div className="relative h-20 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden px-3 flex items-center">
                  <div className="w-full h-0.5 bg-slate-700 relative">
                    {slidingLog.map((ts, idx) => {
                      const age = simTime - ts;
                      const pctFromLeft = Math.max(0, Math.min(100, (1 - age / windowSec) * 100));
                      return (
                        <div
                          key={`${ts}-${idx}`}
                          title={`t=${ts.toFixed(1)}s`}
                          className="absolute -top-2 w-4 h-4 -ml-2 rounded-full bg-emerald-400 border-2 border-slate-950 shadow-sm shadow-emerald-400/50 transition-all duration-100"
                          style={{ left: `${pctFromLeft}%` }}
                        />
                      );
                    })}
                  </div>
                  <span className="absolute left-2 bottom-1.5 text-[10px] font-mono text-slate-500">
                    -{windowSec}s (expires)
                  </span>
                  <span className="absolute right-2 bottom-1.5 text-[10px] font-mono text-emerald-400">now</span>
                </div>

                <p className="text-[11px] text-slate-400">
                  Each dot is an accepted request timestamp. Dots slide left and drop off automatically after{' '}
                  <span className="font-mono text-cyan-400">{windowSec}s</span>.
                </p>
              </div>
            )}
          </div>

          {/* 4 Telemetry Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Total Requests</div>
              <div className="font-mono text-lg font-bold text-slate-100">{stats.total}</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-emerald-500/80">Allowed (200)</div>
              <div className="font-mono text-lg font-bold text-emerald-400">{stats.allowed}</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-rose-500/80">Throttled (429)</div>
              <div className="font-mono text-lg font-bold text-rose-400">{stats.limited}</div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-cyan-500/80 flex items-center gap-1">
                <Gauge className="w-3 h-3" /> Accept Rate
              </div>
              <div className="font-mono text-lg font-bold text-cyan-400">{acceptRate}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Request Log + Production Code Export */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Request Event Log */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              HTTP Request Stream (Recent 40)
            </h3>
            <span className="text-[11px] font-mono text-slate-500">X-RateLimit-Limit: {capacity}</span>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg h-48 overflow-y-auto divide-y divide-slate-800/60">
            {logs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Click &ldquo;+1 Req&rdquo;, &ldquo;Burst&rdquo;, or enable Auto Traffic to inspect decisions.
              </div>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="px-3 py-2 flex items-center justify-between text-[11px] font-mono gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-500">#{entry.id}</span>
                    <span className="text-slate-400">@{entry.timeSec.toFixed(1)}s</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        entry.status === 200
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {entry.status}
                    </span>
                    <span className="text-slate-300 truncate">{entry.note}</span>
                  </div>
                  <span className="text-slate-500 shrink-0">
                    rem:{entry.remaining}
                    {entry.retryAfterSec !== null ? ` · retry:${entry.retryAfterSec}s` : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Code Export Panel */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Code2 className="w-4 h-4 text-emerald-400" />
              Production {activeMeta.name} Snippet
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCodeLang('typescript')}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  codeLang === 'typescript'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                TypeScript
              </button>
              <button
                onClick={() => setCodeLang('redis')}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                  codeLang === 'redis'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                Redis Lua
              </button>
              <button
                onClick={handleCopyCode}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 h-48 overflow-auto font-mono text-[11px] text-emerald-300/90 leading-relaxed">
            {getGeneratedCode()}
          </pre>
        </div>
      </div>
    </div>
  );
};
