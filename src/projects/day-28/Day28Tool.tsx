import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Plus,
  X,
  Copy,
  Check,
  Download,
  Sparkles,
  Code2,
  Upload,
  RotateCcw,
  Lock,
  Info,
} from 'lucide-react';

type DirectiveKey =
  | 'default-src'
  | 'script-src'
  | 'style-src'
  | 'img-src'
  | 'font-src'
  | 'connect-src'
  | 'frame-ancestors'
  | 'base-uri'
  | 'form-action'
  | 'object-src'
  | 'upgrade-insecure-requests';

interface DirectiveMeta {
  key: DirectiveKey;
  label: string;
  description: string;
  valueless?: boolean;
}

const DIRECTIVE_CATALOG: DirectiveMeta[] = [
  {
    key: 'default-src',
    label: 'default-src',
    description: 'Fallback policy for fetch directives not explicitly listed.',
  },
  {
    key: 'script-src',
    label: 'script-src',
    description: 'Valid sources for JavaScript execution and <script> tags.',
  },
  {
    key: 'style-src',
    label: 'style-src',
    description: 'Valid sources for stylesheets and inline <style> blocks.',
  },
  {
    key: 'img-src',
    label: 'img-src',
    description: 'Allowed origins for images, favicons, and SVG data URIs.',
  },
  {
    key: 'font-src',
    label: 'font-src',
    description: 'Allowed origins for web fonts loaded via @font-face.',
  },
  {
    key: 'connect-src',
    label: 'connect-src',
    description: 'Restricts URLs loaded via fetch(), XHR, WebSockets, and EventSource.',
  },
  {
    key: 'frame-ancestors',
    label: 'frame-ancestors',
    description: 'Controls which parents may embed this page (clickjacking defense).',
  },
  {
    key: 'base-uri',
    label: 'base-uri',
    description: 'Restricts URLs usable in a document <base> element.',
  },
  {
    key: 'form-action',
    label: 'form-action',
    description: 'Restricts valid endpoints for HTML <form> submissions.',
  },
  {
    key: 'object-src',
    label: 'object-src',
    description: 'Controls legacy plugin containers (<object>, <embed>, <applet>).',
  },
  {
    key: 'upgrade-insecure-requests',
    label: 'upgrade-insecure-requests',
    description: 'Instructs browsers to rewrite HTTP subresource URLs to HTTPS.',
    valueless: true,
  },
];

const QUICK_TOKENS = [
  "'self'",
  "'none'",
  "'unsafe-inline'",
  "'unsafe-eval'",
  "'strict-dynamic'",
  'https:',
  'data:',
  'blob:',
  '*',
];

type PolicyMap = Partial<Record<DirectiveKey, string[]>>;

interface PolicyPreset {
  id: string;
  label: string;
  policy: PolicyMap;
}

const PRESETS: PolicyPreset[] = [
  {
    id: 'strict-spa',
    label: 'Strict Zero-Trust SPA',
    policy: {
      'default-src': ["'none'"],
      'script-src': ["'self'"],
      'style-src': ["'self'"],
      'img-src': ["'self'", 'data:'],
      'font-src': ["'self'"],
      'connect-src': ["'self'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'object-src': ["'none'"],
      'upgrade-insecure-requests': [],
    },
  },
  {
    id: 'nextjs-analytics',
    label: 'Web App + Analytics',
    policy: {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://www.googletagmanager.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'img-src': ["'self'", 'data:', 'https:'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'connect-src': ["'self'", 'https://www.google-analytics.com', 'wss:'],
      'frame-ancestors': ["'self'"],
      'base-uri': ["'self'"],
      'object-src': ["'none'"],
      'upgrade-insecure-requests': [],
    },
  },
  {
    id: 'api-only',
    label: 'API / JSON Service',
    policy: {
      'default-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'none'"],
      'form-action': ["'none'"],
    },
  },
  {
    id: 'legacy-permissive',
    label: 'Permissive (Audit Demo)',
    policy: {
      'default-src': ['*'],
      'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'http://cdn.example.com'],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ['*', 'data:'],
    },
  },
];

type ExportFormat = 'header' | 'meta' | 'nginx' | 'helmet' | 'cloudflare';

interface AuditFinding {
  severity: 'critical' | 'warning' | 'pass';
  directive: string;
  message: string;
}

function parseCspHeader(raw: string): PolicyMap {
  const cleaned = raw
    .replace(/^content-security-policy(-report-only)?:\s*/i, '')
    .trim();
  const next: PolicyMap = {};
  if (!cleaned) return next;

  const parts = cleaned
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);

  const validKeys = new Set<string>(DIRECTIVE_CATALOG.map((d) => d.key));

  for (const part of parts) {
    const tokens = part.split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const key = tokens[0].toLowerCase() as DirectiveKey;
    if (!validKeys.has(key)) continue;
    const meta = DIRECTIVE_CATALOG.find((d) => d.key === key);
    if (meta?.valueless) {
      next[key] = [];
    } else {
      next[key] = Array.from(new Set(tokens.slice(1)));
    }
  }
  return next;
}

function serializeCsp(policy: PolicyMap): string {
  const segments: string[] = [];
  for (const meta of DIRECTIVE_CATALOG) {
    const values = policy[meta.key];
    if (values === undefined) continue;
    if (meta.valueless) {
      segments.push(meta.key);
    } else if (values.length > 0) {
      segments.push(`${meta.key} ${values.join(' ')}`);
    }
  }
  return segments.join('; ');
}

function auditPolicy(policy: PolicyMap): { score: number; findings: AuditFinding[] } {
  const findings: AuditFinding[] = [];
  let score = 100;

  const defaultSrc = policy['default-src'];
  const scriptSrc = policy['script-src'] ?? defaultSrc;
  const styleSrc = policy['style-src'] ?? defaultSrc;
  const objectSrc = policy['object-src'] ?? defaultSrc;
  const frameAncestors = policy['frame-ancestors'];
  const baseUri = policy['base-uri'];

  if (!defaultSrc || defaultSrc.length === 0) {
    score -= 18;
    findings.push({
      severity: 'warning',
      directive: 'default-src',
      message: "Missing default-src fallback; unlisted fetch directives default to unrestricted.",
    });
  } else if (defaultSrc.includes('*')) {
    score -= 22;
    findings.push({
      severity: 'critical',
      directive: 'default-src',
      message: "Wildcard (*) in default-src allows arbitrary external resource loading.",
    });
  } else if (defaultSrc.includes("'none'") || defaultSrc.includes("'self'")) {
    findings.push({
      severity: 'pass',
      directive: 'default-src',
      message: `Strong baseline fallback (${defaultSrc.join(' ')}).`,
    });
  }

  if (scriptSrc) {
    if (scriptSrc.includes("'unsafe-inline'") && !scriptSrc.includes("'strict-dynamic'")) {
      score -= 25;
      findings.push({
        severity: 'critical',
        directive: 'script-src',
        message: "'unsafe-inline' in script-src enables reflected/stored XSS payload execution.",
      });
    }
    if (scriptSrc.includes("'unsafe-eval'")) {
      score -= 20;
      findings.push({
        severity: 'critical',
        directive: 'script-src',
        message: "'unsafe-eval' permits eval() and Function() string-to-code execution.",
      });
    }
    if (scriptSrc.includes('*')) {
      score -= 25;
      findings.push({
        severity: 'critical',
        directive: 'script-src',
        message: 'Wildcard (*) in script-src allows loading scripts from any domain.',
      });
    }
    if (scriptSrc.some((t) => t.startsWith('http://'))) {
      score -= 12;
      findings.push({
        severity: 'warning',
        directive: 'script-src',
        message: 'Insecure http:// script origin is vulnerable to MITM tampering.',
      });
    }
    if (
      !scriptSrc.includes("'unsafe-inline'") &&
      !scriptSrc.includes("'unsafe-eval'") &&
      !scriptSrc.includes('*')
    ) {
      findings.push({
        severity: 'pass',
        directive: 'script-src',
        message: 'Script execution is tightly scoped without unsafe-inline or unsafe-eval.',
      });
    }
  }

  if (styleSrc && styleSrc.includes("'unsafe-inline'")) {
    score -= 6;
    findings.push({
      severity: 'warning',
      directive: 'style-src',
      message: "'unsafe-inline' in style-src weakens CSS injection defenses (consider nonces).",
    });
  }

  if (!objectSrc || !objectSrc.includes("'none'")) {
    score -= 10;
    findings.push({
      severity: 'warning',
      directive: 'object-src',
      message: "Set object-src 'none' to block legacy Flash/PDF plugin execution.",
    });
  } else {
    findings.push({
      severity: 'pass',
      directive: 'object-src',
      message: "Legacy plugin containers blocked via object-src 'none'.",
    });
  }

  if (!frameAncestors || frameAncestors.length === 0) {
    score -= 10;
    findings.push({
      severity: 'warning',
      directive: 'frame-ancestors',
      message: "Missing frame-ancestors leaves the app exposed to clickjacking (note: <meta> ignores this).",
    });
  } else {
    findings.push({
      severity: 'pass',
      directive: 'frame-ancestors',
      message: `Clickjacking protection active (${frameAncestors.join(' ')}).`,
    });
  }

  if (!baseUri || baseUri.length === 0) {
    score -= 6;
    findings.push({
      severity: 'warning',
      directive: 'base-uri',
      message: "Missing base-uri allows attackers to hijack relative script URLs via <base> injection.",
    });
  }

  return { score: Math.max(0, Math.min(100, score)), findings };
}

export const Day28Tool: React.FC = () => {
  const [policy, setPolicy] = useState<PolicyMap>(PRESETS[0].policy);
  const [activeDirective, setActiveDirective] = useState<DirectiveKey>('script-src');
  const [customSource, setCustomSource] = useState<string>('');
  const [reportOnly, setReportOnly] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('header');
  const [copied, setCopied] = useState<boolean>(false);
  const [showImport, setShowImport] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');

  const headerName = reportOnly
    ? 'Content-Security-Policy-Report-Only'
    : 'Content-Security-Policy';

  const rawCspString = useMemo(() => serializeCsp(policy), [policy]);
  const audit = useMemo(() => auditPolicy(policy), [policy]);

  const activeMeta = useMemo(
    () => DIRECTIVE_CATALOG.find((d) => d.key === activeDirective)!,
    [activeDirective]
  );

  const isDirectiveEnabled = policy[activeDirective] !== undefined;
  const activeTokens = policy[activeDirective] ?? [];

  const toggleDirective = (key: DirectiveKey) => {
    setPolicy((prev) => {
      const next = { ...prev };
      if (next[key] !== undefined) {
        delete next[key];
      } else {
        const meta = DIRECTIVE_CATALOG.find((d) => d.key === key);
        next[key] = meta?.valueless ? [] : ["'self'"];
      }
      return next;
    });
  };

  const toggleToken = (key: DirectiveKey, token: string) => {
    setPolicy((prev) => {
      const current = prev[key] ?? [];
      let updated: string[];
      if (current.includes(token)) {
        updated = current.filter((t) => t !== token);
      } else if (token === "'none'") {
        updated = ["'none'"];
      } else {
        updated = [...current.filter((t) => t !== "'none'"), token];
      }
      return { ...prev, [key]: updated };
    });
  };

  const handleAddCustomSource = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customSource.trim();
    if (!trimmed) return;
    setPolicy((prev) => {
      const current = prev[activeDirective] ?? [];
      if (current.includes(trimmed)) return prev;
      return {
        ...prev,
        [activeDirective]: [...current.filter((t) => t !== "'none'"), trimmed],
      };
    });
    setCustomSource('');
  };

  const handleImportSubmit = () => {
    const parsed = parseCspHeader(importText);
    if (Object.keys(parsed).length > 0) {
      setPolicy(parsed);
      setShowImport(false);
      setImportText('');
    }
  };

  const exportedSnippet = useMemo(() => {
    const csp = rawCspString || "default-src 'self'";
    switch (exportFormat) {
      case 'header':
        return `${headerName}: ${csp}`;
      case 'meta':
        return `<meta http-equiv="Content-Security-Policy" content="${csp}" />`;
      case 'nginx':
        return `add_header ${headerName} "${csp}" always;`;
      case 'helmet': {
        const entries = Object.entries(policy)
          .filter(([, vals]) => vals !== undefined)
          .map(([k, vals]) => {
            const camel = k.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
            return `      ${camel}: [${(vals ?? []).map((v) => `"${v}"`).join(', ')}],`;
          })
          .join('\n');
        return `app.use(\n  helmet.contentSecurityPolicy({\n    reportOnly: ${reportOnly},\n    directives: {\n${entries}\n    },\n  })\n);`;
      }
      case 'cloudflare':
        return `/*\n  ${headerName}: ${csp}`;
    }
  }, [exportFormat, headerName, rawCspString, policy, reportOnly]);

  const handleCopy = () => {
    navigator.clipboard.writeText(exportedSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([exportedSnippet + '\n'], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFormat === 'cloudflare' ? '_headers' : `csp-${exportFormat}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scoreBadge =
    audit.score >= 85
      ? { label: 'Hardened', color: 'text-emerald-400', bg: 'bg-emerald-500/15 border-emerald-500/40' }
      : audit.score >= 60
      ? { label: 'Moderate', color: 'text-amber-400', bg: 'bg-amber-500/15 border-amber-500/40' }
      : { label: 'At Risk', color: 'text-rose-400', bg: 'bg-rose-500/15 border-rose-500/40' };

  return (
    <div className="space-y-5">
      {/* Top Bar: Presets & Import */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" /> Presets:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => setPolicy(preset.policy)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-950 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setReportOnly((r) => !r)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 ${
              reportOnly
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {reportOnly ? 'Report-Only Mode' : 'Enforce Mode'}
          </button>
          <button
            onClick={() => setShowImport((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-800 transition-colors flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" /> Parse Header
          </button>
          <button
            onClick={() => setPolicy({})}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-950 hover:bg-rose-500/15 text-slate-400 hover:text-rose-300 border border-slate-800 transition-colors flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Optional Paste-to-Parse Drawer */}
      {showImport && (
        <div className="bg-slate-900 border border-cyan-500/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-300">
              Paste an existing Content-Security-Policy header to parse & audit
            </span>
            <button
              onClick={() => setShowImport(false)}
              className="text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={3}
            placeholder="e.g. default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com; object-src 'none'"
            className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg p-3 text-xs font-mono text-slate-200 outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={handleImportSubmit}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors"
            >
              Parse & Load Policy
            </button>
          </div>
        </div>
      )}

      {/* Main Split: Directives & Token Editor (7 cols) + Security Auditor (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Directive List + Active Directive Editor */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              CSP Directives ({Object.keys(policy).length} active)
            </h3>
            <span className="text-[11px] text-slate-500">
              Click a directive to edit sources
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {DIRECTIVE_CATALOG.map((dir) => {
              const enabled = policy[dir.key] !== undefined;
              const isActive = activeDirective === dir.key;
              const count = policy[dir.key]?.length ?? 0;

              return (
                <button
                  key={dir.key}
                  onClick={() => setActiveDirective(dir.key)}
                  className={`text-left px-2.5 py-2 rounded-lg border transition-all flex items-center justify-between gap-1.5 ${
                    isActive
                      ? 'bg-emerald-500/15 border-emerald-500/60 text-white'
                      : enabled
                      ? 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-600'
                      : 'bg-slate-950/50 border-slate-800/70 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <span className="text-[11px] font-mono truncate">{dir.label}</span>
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                      enabled
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {dir.valueless ? (enabled ? 'ON' : 'OFF') : enabled ? count : 'off'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Directive Configuration Panel */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-emerald-300">
                    {activeMeta.label}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      isDirectiveEnabled
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isDirectiveEnabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  {activeMeta.description}
                </p>
              </div>

              <button
                onClick={() => toggleDirective(activeDirective)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isDirectiveEnabled
                    ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {isDirectiveEnabled ? 'Disable Directive' : 'Enable Directive'}
              </button>
            </div>

            {isDirectiveEnabled && !activeMeta.valueless && (
              <>
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                    Quick Source Tokens
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TOKENS.map((tok) => {
                      const active = activeTokens.includes(tok);
                      const isRisky =
                        tok === "'unsafe-inline'" || tok === "'unsafe-eval'" || tok === '*';
                      return (
                        <button
                          key={tok}
                          onClick={() => toggleToken(activeDirective, tok)}
                          className={`px-2 py-1 rounded-md text-xs font-mono border transition-colors ${
                            active
                              ? isRisky
                                ? 'bg-rose-500/20 border-rose-500/60 text-rose-200'
                                : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {tok}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleAddCustomSource} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customSource}
                    onChange={(e) => setCustomSource(e.target.value)}
                    placeholder="Add origin, nonce, or hash (e.g. https://api.github.com, 'nonce-abc')"
                    className="flex-1 bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-200 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>

                {activeTokens.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeTokens.map((tok) => (
                      <span
                        key={tok}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-xs font-mono text-cyan-300"
                      >
                        {tok}
                        <button
                          onClick={() => toggleToken(activeDirective, tok)}
                          className="text-slate-500 hover:text-rose-400"
                          aria-label={`Remove ${tok}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Security Posture Score & Live Auditor */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              {audit.score >= 85 ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-400" />
              )}
              Security Posture Audit
            </h3>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold border ${scoreBadge.bg} ${scoreBadge.color}`}
            >
              {audit.score}/100 · {scoreBadge.label}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                audit.score >= 85
                  ? 'bg-emerald-500'
                  : audit.score >= 60
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${audit.score}%` }}
            />
          </div>

          {/* Audit Findings List */}
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {audit.findings.map((finding, idx) => (
              <div
                key={`${finding.directive}-${idx}`}
                className={`rounded-lg border p-2.5 text-xs flex items-start gap-2 ${
                  finding.severity === 'critical'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : finding.severity === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {finding.severity === 'critical' ? (
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ) : finding.severity === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-mono font-bold mr-1.5">[{finding.directive}]</span>
                  <span className="opacity-90">{finding.message}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Export Panel */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900/70 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-400" />
            <div className="inline-flex flex-wrap bg-slate-950 border border-slate-800 rounded-lg p-0.5">
              {(
                [
                  { id: 'header', label: 'HTTP Header' },
                  { id: 'meta', label: '<meta> Tag' },
                  { id: 'nginx', label: 'Nginx' },
                  { id: 'helmet', label: 'Express Helmet' },
                  { id: 'cloudflare', label: 'Cloudflare _headers' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setExportFormat(tab.id)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    exportFormat === tab.id
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copy
                </>
              )}
            </button>
            <button
              onClick={handleDownload}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>

        <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed whitespace-pre-wrap break-all">
          {exportedSnippet}
        </pre>
      </div>
    </div>
  );
};
