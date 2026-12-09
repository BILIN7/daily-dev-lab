import React, { useState, useMemo } from 'react';
import {
  Search,
  Copy,
  Check,
  Terminal,
  Globe,
  BookOpen,
  Sparkles,
} from 'lucide-react';

type StatusClass = 'All' | '1xx' | '2xx' | '3xx' | '4xx' | '5xx';

interface HttpStatus {
  code: number;
  title: string;
  group: '1xx' | '2xx' | '3xx' | '4xx' | '5xx';
  rfc: string;
  summary: string;
  whenToUse: string;
  sampleMethod: string;
  samplePath: string;
  sampleBody: string;
}

const HTTP_STATUSES: HttpStatus[] = [
  {
    code: 100,
    title: 'Continue',
    group: '1xx',
    rfc: 'RFC 9110 §15.2.1',
    summary: 'The initial part of a request has been received and the client should continue with the rest.',
    whenToUse: 'Large file uploads using the Expect: 100-continue header before transmitting the payload.',
    sampleMethod: 'POST',
    samplePath: '/api/v1/uploads',
    sampleBody: '{"status":"continue","message":"Ready for payload"}',
  },
  {
    code: 101,
    title: 'Switching Protocols',
    group: '1xx',
    rfc: 'RFC 9110 §15.2.2',
    summary: 'The server agrees to switch protocols as requested by the client Upgrade header.',
    whenToUse: 'Upgrading an HTTP/1.1 connection to WebSockets (ws:// or wss://).',
    sampleMethod: 'GET',
    samplePath: '/ws/stream',
    sampleBody: '{"upgrade":"websocket","connection":"Upgrade"}',
  },
  {
    code: 200,
    title: 'OK',
    group: '2xx',
    rfc: 'RFC 9110 §15.3.1',
    summary: 'The request succeeded. Meaning depends on the HTTP method (GET, POST, PUT, DELETE).',
    whenToUse: 'Standard successful API responses returning requested data or action confirmation.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/users/me',
    sampleBody: '{"id":"usr_42","username":"bilin7","role":"developer"}',
  },
  {
    code: 201,
    title: 'Created',
    group: '2xx',
    rfc: 'RFC 9110 §15.3.2',
    summary: 'The request succeeded and one or more new resources were created as a result.',
    whenToUse: 'Successful POST or PUT requests that create a new database record.',
    sampleMethod: 'POST',
    samplePath: '/api/v1/projects',
    sampleBody: '{"id":"proj_20","title":"HTTP Status Studio","created":true}',
  },
  {
    code: 204,
    title: 'No Content',
    group: '2xx',
    rfc: 'RFC 9110 §15.3.5',
    summary: 'The server successfully processed the request and is not returning any content.',
    whenToUse: 'DELETE endpoints or autosave PUT updates where no response body is needed.',
    sampleMethod: 'DELETE',
    samplePath: '/api/v1/sessions/current',
    sampleBody: '',
  },
  {
    code: 301,
    title: 'Moved Permanently',
    group: '3xx',
    rfc: 'RFC 9110 §15.4.2',
    summary: 'The URL of the requested resource has been changed permanently. Search engines update links.',
    whenToUse: 'Permanent domain migrations or canonicalizing trailing slashes.',
    sampleMethod: 'GET',
    samplePath: '/legacy-docs',
    sampleBody: '{"redirect":"/docs/v2","permanent":true}',
  },
  {
    code: 304,
    title: 'Not Modified',
    group: '3xx',
    rfc: 'RFC 9110 §15.4.5',
    summary: 'Indicates the cached response is still valid; client can reuse its local copy.',
    whenToUse: 'Conditional GET requests with ETag / If-None-Match headers to save bandwidth.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/config',
    sampleBody: '',
  },
  {
    code: 400,
    title: 'Bad Request',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.1',
    summary: 'The server cannot process the request due to malformed syntax or invalid client parameters.',
    whenToUse: 'Schema validation failures, missing required JSON fields, or invalid query strings.',
    sampleMethod: 'POST',
    samplePath: '/api/v1/orders',
    sampleBody: '{"error":"Bad Request","details":["quantity must be a positive integer"]}',
  },
  {
    code: 401,
    title: 'Unauthorized',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.2',
    summary: 'Authentication is required and has failed or has not yet been provided.',
    whenToUse: 'Missing, expired, or invalid Bearer JWT / API key credentials.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/admin/metrics',
    sampleBody: '{"error":"Unauthorized","message":"Valid Bearer token required"}',
  },
  {
    code: 403,
    title: 'Forbidden',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.4',
    summary: 'The client is authenticated, but does not have permission to access the requested resource.',
    whenToUse: 'RBAC permission checks where a standard user tries to access admin-only routes.',
    sampleMethod: 'DELETE',
    samplePath: '/api/v1/org/billing',
    sampleBody: '{"error":"Forbidden","requiredRole":"OWNER"}',
  },
  {
    code: 404,
    title: 'Not Found',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.5',
    summary: 'The server cannot find the requested resource or endpoint.',
    whenToUse: 'Non-existent entity IDs or unknown API route paths.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/users/99999',
    sampleBody: '{"error":"Not Found","resource":"User","id":"99999"}',
  },
  {
    code: 409,
    title: 'Conflict',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.10',
    summary: 'The request conflicts with the current state of the target resource.',
    whenToUse: 'Duplicate email registration or optimistic locking version mismatches.',
    sampleMethod: 'POST',
    samplePath: '/api/v1/auth/register',
    sampleBody: '{"error":"Conflict","message":"Email already registered"}',
  },
  {
    code: 422,
    title: 'Unprocessable Content',
    group: '4xx',
    rfc: 'RFC 9110 §15.5.21',
    summary: 'The syntax is valid JSON, but semantic validation rules failed.',
    whenToUse: 'Business logic validation errors (e.g., endDate is before startDate).',
    sampleMethod: 'POST',
    samplePath: '/api/v1/bookings',
    sampleBody: '{"error":"Unprocessable Content","field":"endDate"}',
  },
  {
    code: 429,
    title: 'Too Many Requests',
    group: '4xx',
    rfc: 'RFC 6585 §4',
    summary: 'The user has sent too many requests in a given amount of time (rate limiting).',
    whenToUse: 'API throttling / token bucket limit exceeded; pair with Retry-After header.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/search?q=react',
    sampleBody: '{"error":"Too Many Requests","retryAfterSeconds":30}',
  },
  {
    code: 500,
    title: 'Internal Server Error',
    group: '5xx',
    rfc: 'RFC 9110 §15.6.1',
    summary: 'The server encountered an unexpected condition that prevented it from fulfilling the request.',
    whenToUse: 'Unhandled runtime exceptions or unexpected backend failures.',
    sampleMethod: 'POST',
    samplePath: '/api/v1/checkout',
    sampleBody: '{"error":"Internal Server Error","traceId":"req_8f92a1"}',
  },
  {
    code: 502,
    title: 'Bad Gateway',
    group: '5xx',
    rfc: 'RFC 9110 §15.6.3',
    summary: 'The server acting as a gateway or proxy received an invalid response from an upstream server.',
    whenToUse: 'Reverse proxy (Nginx/Cloudflare) cannot parse response from crashing app container.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/payments/webhook',
    sampleBody: '{"error":"Bad Gateway","upstream":"payments-service"}',
  },
  {
    code: 503,
    title: 'Service Unavailable',
    group: '5xx',
    rfc: 'RFC 9110 §15.6.4',
    summary: 'The server is temporarily unable to handle the request due to overload or maintenance.',
    whenToUse: 'Planned maintenance windows, database failover, or circuit breaker open state.',
    sampleMethod: 'GET',
    samplePath: '/health',
    sampleBody: '{"status":"unavailable","retryAfterSeconds":120}',
  },
  {
    code: 504,
    title: 'Gateway Timeout',
    group: '5xx',
    rfc: 'RFC 9110 §15.6.5',
    summary: 'The gateway/proxy did not receive a timely response from the upstream server.',
    whenToUse: 'Upstream microservice or slow SQL query exceeded proxy timeout threshold.',
    sampleMethod: 'GET',
    samplePath: '/api/v1/reports/annual',
    sampleBody: '{"error":"Gateway Timeout","timeoutMs":30000}',
  },
];

const GROUP_STYLES: Record<HttpStatus['group'], string> = {
  '1xx': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  '2xx': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  '3xx': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  '4xx': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  '5xx': 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export const Day20Tool: React.FC = () => {
  const [groupFilter, setGroupFilter] = useState<StatusClass>('All');
  const [query, setQuery] = useState<string>('');
  const [selectedCode, setSelectedCode] = useState<number>(200);
  const [copiedCurl, setCopiedCurl] = useState<boolean>(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HTTP_STATUSES.filter((item) => {
      const matchGroup = groupFilter === 'All' || item.group === groupFilter;
      const matchQuery =
        !q ||
        String(item.code).includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return matchGroup && matchQuery;
    });
  }, [groupFilter, query]);

  const activeStatus = useMemo(() => {
    return (
      HTTP_STATUSES.find((s) => s.code === selectedCode) ||
      filtered[0] ||
      HTTP_STATUSES[0]
    );
  }, [selectedCode, filtered]);

  const curlSnippet = useMemo(() => {
    const base = `curl -i -X ${activeStatus.sampleMethod} "https://api.dailydevlab.dev${activeStatus.samplePath}" \\\n  -H "Accept: application/json"`;
    if (activeStatus.sampleMethod === 'POST') {
      return `${base} \\\n  -H "Content-Type: application/json" \\\n  -d '{"demo":true}'`;
    }
    return base;
  }, [activeStatus]);

  const copyCurl = () => {
    navigator.clipboard.writeText(curlSnippet);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', '1xx', '2xx', '3xx', '4xx', '5xx'] as StatusClass[]).map((grp) => (
            <button
              key={grp}
              onClick={() => setGroupFilter(grp)}
              className={`text-xs px-3 py-1.5 rounded-lg font-mono font-bold transition-all ${
                groupFilter === grp
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {grp}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search code or keyword..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Split Layout: Status Code Grid + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Status Code List */}
        <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="col-span-full text-xs text-slate-500 italic py-6 text-center">
              No matching HTTP status codes found.
            </div>
          ) : (
            filtered.map((item) => {
              const isSelected = item.code === activeStatus.code;
              return (
                <button
                  key={item.code}
                  onClick={() => setSelectedCode(item.code)}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-slate-800 border-emerald-500/70 shadow-md'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                        GROUP_STYLES[item.group]
                      }`}
                    >
                      {item.code}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">{item.group}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-200 truncate">{item.title}</p>
                </button>
              );
            })
          )}
        </div>

        {/* Detailed Inspector Card */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <span
                className={`text-lg font-mono font-extrabold px-3 py-1 rounded-xl border ${
                  GROUP_STYLES[activeStatus.group]
                }`}
              >
                {activeStatus.code}
              </span>
              <div>
                <h3 className="text-base font-bold text-white">{activeStatus.title}</h3>
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  <BookOpen className="w-3 h-3 text-cyan-400" /> {activeStatus.rfc}
                </span>
              </div>
            </div>

            <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5">
              <Globe className="w-3 h-3 text-emerald-400" /> HTTP/1.1 · HTTP/2
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-3.5 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Specification Summary
              </span>
              <p className="text-slate-200 leading-relaxed">{activeStatus.summary}</p>
            </div>

            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-3.5 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> When to Return This Status
              </span>
              <p className="text-slate-200 leading-relaxed">{activeStatus.whenToUse}</p>
            </div>
          </div>

          {/* Sample cURL & Mock Response */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-400 flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" /> Sample cURL Request
              </span>
              <button
                onClick={copyCurl}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] transition-colors"
              >
                {copiedCurl ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copiedCurl ? 'Copied!' : 'Copy cURL'}
              </button>
            </div>
            <pre className="bg-slate-900 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-cyan-300 overflow-x-auto">
              {curlSnippet}
            </pre>

            {activeStatus.sampleBody && (
              <div className="space-y-1 pt-1">
                <span className="text-[11px] font-mono text-slate-500">
                  Mock Response Body ({activeStatus.code} {activeStatus.title}):
                </span>
                <pre className="bg-slate-900 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">
                  {activeStatus.sampleBody}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
