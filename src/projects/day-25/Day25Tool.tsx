import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Radio,
  Send,
  Plug,
  PlugZap,
  Activity,
  Trash2,
  Copy,
  Check,
  Download,
  Search,
  Zap,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  Info,
  Braces,
  AlertCircle,
} from 'lucide-react';

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';
type MessageDirection = 'tx' | 'rx' | 'sys';
type ComposerMode = 'text' | 'json';
type LogFilter = 'all' | 'tx' | 'rx' | 'sys';

interface LogEntry {
  id: string;
  timestamp: string;
  direction: MessageDirection;
  payload: string;
  bytes: number;
  rttMs?: number;
  isJson: boolean;
}

interface EndpointPreset {
  label: string;
  url: string;
  note: string;
}

const ENDPOINT_PRESETS: EndpointPreset[] = [
  {
    label: 'Postman Echo',
    url: 'wss://ws.postman-echo.com/raw',
    note: 'Public raw WebSocket echo server',
  },
  {
    label: 'Websocket.events',
    url: 'wss://echo.websocket.events',
    note: 'Public echo.websocket.events endpoint',
  },
  {
    label: 'Local Simulator',
    url: 'local://loopback-sim',
    note: 'Offline in-memory WS echo (12–45ms simulated RTT)',
  },
];

const PAYLOAD_SNIPPETS = [
  {
    label: 'Greeting',
    mode: 'text' as ComposerMode,
    value: 'Hello from Daily Dev Lab Day 25!',
  },
  {
    label: 'JSON Event',
    mode: 'json' as ComposerMode,
    value: JSON.stringify(
      {
        event: 'telemetry.ping',
        channel: 'realtime-lab',
        payload: { client: 'daily-dev-lab', seq: 1 },
      },
      null,
      2
    ),
  },
  {
    label: 'Subscribe',
    mode: 'json' as ComposerMode,
    value: JSON.stringify(
      {
        action: 'subscribe',
        topics: ['trades.btc-usd', 'orderbook.l2'],
      },
      null,
      2
    ),
  },
];

function formatTimestamp(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  const ms = String(date.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

function tryParseJson(raw: string): { valid: boolean; formatted: string } {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return { valid: false, formatted: raw };
  }
  try {
    const parsed = JSON.parse(trimmed);
    return { valid: true, formatted: JSON.stringify(parsed, null, 2) };
  } catch {
    return { valid: false, formatted: raw };
  }
}

function getByteSize(str: string): number {
  return new TextEncoder().encode(str).length;
}

export const Day25Tool: React.FC = () => {
  const [url, setUrl] = useState<string>('local://loopback-sim');
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [statusDetail, setStatusDetail] = useState<string>('Ready to connect');

  const [composerMode, setComposerMode] = useState<ComposerMode>('json');
  const [draft, setDraft] = useState<string>(PAYLOAD_SNIPPETS[1].value);

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [autoPing, setAutoPing] = useState<boolean>(false);

  const [rttHistory, setRttHistory] = useState<number[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const simConnectedRef = useRef<boolean>(false);
  const pendingPingsRef = useRef<Map<string, number>>(new Map());
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const logCounterRef = useRef<number>(0);

  const appendLog = (direction: MessageDirection, payload: string, rttMs?: number) => {
    logCounterRef.current += 1;
    const parsed = tryParseJson(payload);
    const entry: LogEntry = {
      id: `msg-${logCounterRef.current}-${Date.now()}`,
      timestamp: formatTimestamp(),
      direction,
      payload: parsed.valid ? parsed.formatted : payload,
      bytes: getByteSize(payload),
      rttMs,
      isJson: parsed.valid,
    };
    setLogs((prev) => [...prev.slice(-199), entry]);
  };

  // Auto-scroll message history when enabled
  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [logs, autoScroll]);

  // Cleanup WebSocket on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      simConnectedRef.current = false;
    };
  }, []);

  const handleDisconnect = () => {
    setAutoPing(false);
    pendingPingsRef.current.clear();

    if (wsRef.current) {
      wsRef.current.close(1000, 'Client disconnected');
      wsRef.current = null;
    }
    if (simConnectedRef.current) {
      simConnectedRef.current = false;
      appendLog('sys', 'Disconnected from local loopback simulator');
    }
    setStatus('disconnected');
    setStatusDetail('Disconnected');
  };

  const handleIncomingMessage = (rawData: string) => {
    // Check if this is an echoed ping probe
    const pingMatch = rawData.match(/^__ping__:(\d+):([\w-]+)$/);
    if (pingMatch) {
      const sentTime = pendingPingsRef.current.get(pingMatch[2]);
      if (sentTime !== undefined) {
        const rtt = Math.max(1, Math.round(performance.now() - sentTime));
        pendingPingsRef.current.delete(pingMatch[2]);
        setRttHistory((prev) => [...prev.slice(-23), rtt]);
        appendLog('rx', `PONG (${pingMatch[2]}) — RTT ${rtt} ms`, rtt);
        return;
      }
    }
    appendLog('rx', rawData);
  };

  const handleConnect = () => {
    if (status === 'connected' || status === 'connecting') {
      handleDisconnect();
      return;
    }

    const target = url.trim();
    if (!target) return;

    setStatus('connecting');
    setStatusDetail(`Connecting to ${target}...`);

    if (target.startsWith('local://')) {
      window.setTimeout(() => {
        simConnectedRef.current = true;
        setStatus('connected');
        setStatusDetail('Connected (Local Loopback Simulator)');
        appendLog('sys', `Connected to ${target} (simulated WebSocket echo)`);
      }, 180);
      return;
    }

    try {
      const socket = new WebSocket(target);
      wsRef.current = socket;

      socket.onopen = () => {
        setStatus('connected');
        setStatusDetail(`Connected (${socket.protocol || 'raw'})`);
        appendLog('sys', `Handshake complete with ${target}`);
      };

      socket.onmessage = (event) => {
        const text = typeof event.data === 'string' ? event.data : '[Binary Frame]';
        handleIncomingMessage(text);
      };

      socket.onerror = () => {
        setStatus('error');
        setStatusDetail('Connection error (check URL or network/CORS)');
        appendLog('sys', `WebSocket error on ${target}`);
      };

      socket.onclose = (event) => {
        wsRef.current = null;
        setAutoPing(false);
        setStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
        setStatusDetail(`Closed (code ${event.code}${event.reason ? `: ${event.reason}` : ''})`);
        appendLog('sys', `Connection closed (code ${event.code})`);
      };
    } catch (err) {
      setStatus('error');
      setStatusDetail(err instanceof Error ? err.message : 'Invalid WebSocket URL');
      appendLog('sys', `Failed to open WebSocket: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const sendRawPayload = (text: string, isPing = false) => {
    if (status !== 'connected') return;

    if (!isPing) {
      appendLog('tx', text);
    }

    if (simConnectedRef.current) {
      const simulatedRtt = Math.round(12 + Math.random() * 34);
      window.setTimeout(() => {
        if (simConnectedRef.current) {
          handleIncomingMessage(text);
        }
      }, simulatedRtt);
      return;
    }

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(text);
    }
  };

  const sendPing = () => {
    if (status !== 'connected') return;
    const token = Math.random().toString(36).slice(2, 8);
    const probe = `__ping__:${Date.now()}:${token}`;
    pendingPingsRef.current.set(token, performance.now());
    appendLog('tx', `PING (${token})`);
    sendRawPayload(probe, true);
  };

  // Auto-ping heartbeat timer
  useEffect(() => {
    if (!autoPing || status !== 'connected') return;
    const timer = window.setInterval(() => {
      const token = Math.random().toString(36).slice(2, 8);
      const probe = `__ping__:${Date.now()}:${token}`;
      pendingPingsRef.current.set(token, performance.now());
      appendLog('tx', `PING (${token})`);
      if (simConnectedRef.current) {
        const simulatedRtt = Math.round(12 + Math.random() * 34);
        window.setTimeout(() => {
          if (simConnectedRef.current) {
            handleIncomingMessage(probe);
          }
        }, simulatedRtt);
      } else if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(probe);
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [autoPing, status]);

  const jsonValidationError = useMemo(() => {
    if (composerMode !== 'json') return null;
    try {
      JSON.parse(draft);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Invalid JSON';
    }
  }, [composerMode, draft]);

  const handleSendDraft = () => {
    if (status !== 'connected' || !draft.trim()) return;
    if (composerMode === 'json' && jsonValidationError) return;
    sendRawPayload(draft);
  };

  const handleFormatJson = () => {
    const parsed = tryParseJson(draft);
    if (parsed.valid) setDraft(parsed.formatted);
  };

  const handleCopyEntry = (entry: LogEntry) => {
    navigator.clipboard.writeText(entry.payload);
    setCopiedId(entry.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportLogs = () => {
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `ws-echo-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(blobUrl);
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((item) => {
      if (logFilter !== 'all' && item.direction !== logFilter) return false;
      if (q && !item.payload.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [logs, logFilter, searchQuery]);

  const stats = useMemo(() => {
    let txCount = 0;
    let rxCount = 0;
    let totalBytes = 0;
    for (const item of logs) {
      if (item.direction === 'tx') {
        txCount++;
        totalBytes += item.bytes;
      } else if (item.direction === 'rx') {
        rxCount++;
        totalBytes += item.bytes;
      }
    }
    const lastRtt = rttHistory.length > 0 ? rttHistory[rttHistory.length - 1] : null;
    const avgRtt =
      rttHistory.length > 0
        ? Math.round(rttHistory.reduce((acc, v) => acc + v, 0) / rttHistory.length)
        : null;
    const minRtt = rttHistory.length > 0 ? Math.min(...rttHistory) : null;
    const maxRtt = rttHistory.length > 0 ? Math.max(...rttHistory) : null;
    return { txCount, rxCount, totalBytes, lastRtt, avgRtt, minRtt, maxRtt };
  }, [logs, rttHistory]);

  // Sparkline SVG points for latency history
  const sparklinePath = useMemo(() => {
    if (rttHistory.length === 0) return '';
    const w = 240;
    const h = 48;
    const maxVal = Math.max(60, ...rttHistory);
    return rttHistory
      .map((val, idx) => {
        const x = rttHistory.length === 1 ? w : (idx / (rttHistory.length - 1)) * w;
        const y = h - Math.max(4, Math.min(h - 4, (val / maxVal) * (h - 8) + 4));
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [rttHistory]);

  const statusBadgeStyles: Record<ConnectionStatus, string> = {
    disconnected: 'bg-slate-800 text-slate-300 border-slate-700',
    connecting: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    connected: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    error: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  };

  return (
    <div className="space-y-5">
      {/* Connection Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              WebSocket Endpoint
            </span>
          </div>
          <div className={`px-2.5 py-1 rounded-full text-[11px] font-medium border flex items-center gap-1.5 ${statusBadgeStyles[status]}`}>
            <span
              className={`w-2 h-2 rounded-full ${
                status === 'connected'
                  ? 'bg-emerald-400 animate-pulse'
                  : status === 'connecting'
                    ? 'bg-amber-400 animate-ping'
                    : status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-slate-500'
              }`}
            />
            {statusDetail}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={status === 'connected' || status === 'connecting'}
            placeholder="wss://ws.postman-echo.com/raw or local://loopback-sim"
            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm font-mono text-slate-100 outline-none focus:border-emerald-500 disabled:opacity-60"
          />
          <button
            onClick={handleConnect}
            className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
              status === 'connected' || status === 'connecting'
                ? 'bg-rose-500 hover:bg-rose-400 text-slate-950'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {status === 'connected' || status === 'connecting' ? (
              <>
                <Plug className="w-3.5 h-3.5" /> Disconnect
              </>
            ) : (
              <>
                <PlugZap className="w-3.5 h-3.5" /> Connect
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-500 mr-1">Presets:</span>
          {ENDPOINT_PRESETS.map((preset) => (
            <button
              key={preset.url}
              disabled={status === 'connected' || status === 'connecting'}
              onClick={() => setUrl(preset.url)}
              title={preset.note}
              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors disabled:opacity-50 ${
                url === preset.url
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Latency Ping Meter & Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Latency Ping Meter (RTT)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-md">
                <input
                  type="checkbox"
                  checked={autoPing}
                  disabled={status !== 'connected'}
                  onChange={(e) => setAutoPing(e.target.checked)}
                  className="accent-cyan-400"
                />
                Auto-Ping (2s)
              </label>
              <button
                onClick={sendPing}
                disabled={status !== 'connected'}
                className="px-3 py-1 rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs flex items-center gap-1 transition-colors"
              >
                <Zap className="w-3.5 h-3.5" /> Ping
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Last RTT</div>
              <div
                className={`font-mono text-sm font-bold mt-0.5 ${
                  stats.lastRtt === null
                    ? 'text-slate-500'
                    : stats.lastRtt < 80
                      ? 'text-emerald-400'
                      : stats.lastRtt < 200
                        ? 'text-amber-400'
                        : 'text-rose-400'
                }`}
              >
                {stats.lastRtt !== null ? `${stats.lastRtt} ms` : '—'}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Average</div>
              <div className="font-mono text-sm font-bold text-cyan-400 mt-0.5">
                {stats.avgRtt !== null ? `${stats.avgRtt} ms` : '—'}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">Min / Max</div>
              <div className="font-mono text-xs font-semibold text-slate-200 mt-1">
                {stats.minRtt !== null ? `${stats.minRtt} / ${stats.maxRtt} ms` : '—'}
              </div>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[10px] text-slate-500 uppercase">TX / RX Frames</div>
              <div className="font-mono text-xs font-semibold text-slate-200 mt-1">
                {stats.txCount} / {stats.rxCount} ({stats.totalBytes} B)
              </div>
            </div>
          </div>
        </div>

        {/* RTT Sparkline */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              RTT History ({rttHistory.length} samples)
            </span>
            {rttHistory.length > 0 && (
              <button
                onClick={() => setRttHistory([])}
                className="text-[11px] text-slate-500 hover:text-slate-300"
              >
                Reset
              </button>
            )}
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 h-20 flex items-center justify-center">
            {rttHistory.length === 0 ? (
              <span className="text-[11px] text-slate-500">
                Connect and click Ping to measure round-trip latency
              </span>
            ) : (
              <svg viewBox="0 0 240 48" className="w-full h-full overflow-visible">
                <line x1="0" y1="24" x2="240" y2="24" stroke="#1e293b" strokeDasharray="3 3" />
                <path
                  d={sparklinePath}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Composer + History Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Message Composer */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Braces className="w-4 h-4 text-emerald-400" />
              Message Composer
            </span>
            <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              {(['text', 'json'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setComposerMode(mode)}
                  className={`px-2.5 py-1 rounded-md text-[11px] uppercase font-medium transition-colors ${
                    composerMode === mode
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={7}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSendDraft();
              }
            }}
            placeholder={composerMode === 'json' ? '{ "hello": "world" }' : 'Type message to echo...'}
            className="w-full bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-100 outline-none focus:border-emerald-500 resize-y"
          />

          {jsonValidationError && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-300 bg-rose-950/40 border border-rose-800/60 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{jsonValidationError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {PAYLOAD_SNIPPETS.map((snippet) => (
                <button
                  key={snippet.label}
                  onClick={() => {
                    setComposerMode(snippet.mode);
                    setDraft(snippet.value);
                  }}
                  className="px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
                >
                  {snippet.label}
                </button>
              ))}
              {composerMode === 'json' && !jsonValidationError && (
                <button
                  onClick={handleFormatJson}
                  className="px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-cyan-300 transition-colors"
                >
                  Format
                </button>
              )}
            </div>

            <button
              onClick={handleSendDraft}
              disabled={status !== 'connected' || !draft.trim() || Boolean(jsonValidationError)}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" /> Send Frame
            </button>
          </div>
          <div className="text-[10px] text-slate-500">
            Tip: Press <kbd className="px-1 py-0.5 bg-slate-950 border border-slate-800 rounded">Ctrl</kbd> +{' '}
            <kbd className="px-1 py-0.5 bg-slate-950 border border-slate-800 rounded">Enter</kbd> to send.
          </div>
        </div>

        {/* Message History Log */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Message Stream ({filteredLogs.length})
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2 top-1.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter..."
                  className="bg-slate-950 border border-slate-800 rounded-md pl-7 pr-2 py-1 text-[11px] text-slate-200 w-28 sm:w-36 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex bg-slate-950 p-0.5 rounded-md border border-slate-800 text-[11px]">
                {(['all', 'tx', 'rx', 'sys'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setLogFilter(f)}
                    className={`px-2 py-0.5 rounded uppercase transition-colors ${
                      logFilter === f
                        ? 'bg-slate-800 text-slate-100 font-semibold'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <button
                onClick={handleExportLogs}
                disabled={logs.length === 0}
                title="Export log JSON"
                className="p-1.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLogs([])}
                disabled={logs.length === 0}
                title="Clear log"
                className="p-1.5 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-rose-400 disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 h-72 overflow-y-auto space-y-2 font-mono text-xs">
            {filteredLogs.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-500 text-xs">
                No frames recorded yet. Connect to an endpoint and send a message or ping.
              </div>
            ) : (
              filteredLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-slate-900/80 border border-slate-800/80 rounded-lg p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <div className="flex items-center gap-2">
                      {entry.direction === 'tx' && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 font-semibold">
                          <ArrowUpRight className="w-3 h-3" /> TX
                        </span>
                      )}
                      {entry.direction === 'rx' && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 flex items-center gap-1 font-semibold">
                          <ArrowDownLeft className="w-3 h-3" /> RX
                        </span>
                      )}
                      {entry.direction === 'sys' && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1 font-semibold">
                          <Info className="w-3 h-3" /> SYS
                        </span>
                      )}
                      <span className="text-slate-500">{entry.timestamp}</span>
                      <span className="text-slate-500">{entry.bytes} B</span>
                      {entry.rttMs !== undefined && (
                        <span className="px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/60">
                          {entry.rttMs} ms
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleCopyEntry(entry)}
                      className="text-slate-500 hover:text-emerald-400 flex items-center gap-1"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                  <pre className="text-[11px] text-slate-200 whitespace-pre-wrap break-all overflow-x-auto">
                    {entry.payload}
                  </pre>
                </div>
              ))
            )}
            <div ref={logEndRef} />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                className="accent-emerald-500"
              />
              Auto-scroll to latest frame
            </label>
            <span className="text-slate-500">Retains latest 200 frames</span>
          </div>
        </div>
      </div>
    </div>
  );
};
