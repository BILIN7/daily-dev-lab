import React, { useState, useMemo } from 'react';
import {
  Braces,
  Copy,
  Check,
  Download,
  AlertCircle,
  Sparkles,
  FileCode2,
} from 'lucide-react';

const PRESETS: Record<string, { label: string; rootName: string; json: string }> = {
  githubUser: {
    label: 'GitHub User API',
    rootName: 'GitHubUser',
    json: JSON.stringify(
      {
        id: 1029384,
        login: 'bilin7',
        isActive: true,
        followers: 142,
        bio: null,
        skills: ['TypeScript', 'React', 'Node.js'],
        profile: {
          theme: 'dark',
          streakDays: 15,
          badges: [
            { name: 'CodeCraft', tier: 1 },
            { name: 'OpenSource', tier: 2 },
          ],
        },
      },
      null,
      2
    ),
  },
  orderPayload: {
    label: 'E-Commerce Order',
    rootName: 'OrderPayload',
    json: JSON.stringify(
      {
        orderId: 'ORD-99412',
        totalAmount: 149.99,
        currency: 'USD',
        paid: true,
        items: [
          { sku: 'KB-MECH-01', qty: 1, price: 119.99 },
          { sku: 'MOUSE-PAD', qty: 2, price: 15.0 },
        ],
        shipping: {
          city: 'Bengaluru',
          express: true,
        },
      },
      null,
      2
    ),
  },
};

function toPascalCase(str: string): string {
  const cleaned = str.replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase());
  const pascal = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return pascal || 'GeneratedType';
}

function singularize(str: string): string {
  if (str.endsWith('ies')) return str.slice(0, -3) + 'y';
  if (str.endsWith('s') && !str.endsWith('ss')) return str.slice(0, -1);
  return str;
}

interface TranspileOptions {
  rootName: string;
  useTypeKeyword: boolean;
  addExport: boolean;
  readonlyProps: boolean;
}

function jsonToTs(data: unknown, options: TranspileOptions): string {
  const interfaces = new Map<string, string>();
  const { rootName, useTypeKeyword, addExport, readonlyProps } = options;
  const exportPrefix = addExport ? 'export ' : '';
  const readonlyPrefix = readonlyProps ? 'readonly ' : '';

  function resolveType(val: unknown, suggestedName: string): string {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return 'string';
    if (typeof val === 'number') return 'number';
    if (typeof val === 'boolean') return 'boolean';

    if (Array.isArray(val)) {
      if (val.length === 0) return 'unknown[]';
      const itemTypes = Array.from(
        new Set(val.map((item) => resolveType(item, toPascalCase(singularize(suggestedName)))))
      );
      if (itemTypes.length === 1) {
        return `${itemTypes[0]}[]`;
      }
      return `(${itemTypes.join(' | ')})[]`;
    }

    if (typeof val === 'object') {
      const ifaceName = toPascalCase(suggestedName);
      const entries = Object.entries(val as Record<string, unknown>);
      if (entries.length === 0) return 'Record<string, unknown>';

      const lines = entries.map(([key, propVal]) => {
        const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(key) ? key : `'${key}'`;
        const propType = resolveType(propVal, key);
        return `  ${readonlyPrefix}${safeKey}: ${propType};`;
      });

      const body = useTypeKeyword
        ? `${exportPrefix}type ${ifaceName} = {\n${lines.join('\n')}\n};`
        : `${exportPrefix}interface ${ifaceName} {\n${lines.join('\n')}\n}`;

      interfaces.set(ifaceName, body);
      return ifaceName;
    }

    return 'unknown';
  }

  const rootType = resolveType(data, rootName || 'RootObject');
  if (interfaces.size === 0) {
    return `${exportPrefix}type ${toPascalCase(rootName || 'RootObject')} = ${rootType};`;
  }

  // Put root interface first, followed by nested interfaces
  const ordered = Array.from(interfaces.entries());
  const rootKey = toPascalCase(rootName || 'RootObject');
  ordered.sort(([a], [b]) => (a === rootKey ? -1 : b === rootKey ? 1 : 0));
  return ordered.map(([, def]) => def).join('\n\n');
}

export const Day15Tool: React.FC = () => {
  const [jsonInput, setJsonInput] = useState<string>(PRESETS.githubUser.json);
  const [rootName, setRootName] = useState<string>(PRESETS.githubUser.rootName);
  const [useTypeKeyword, setUseTypeKeyword] = useState<boolean>(false);
  const [addExport, setAddExport] = useState<boolean>(true);
  const [readonlyProps, setReadonlyProps] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const { tsOutput, error } = useMemo(() => {
    if (!jsonInput.trim()) {
      return { tsOutput: '', error: null };
    }
    try {
      const parsed = JSON.parse(jsonInput);
      const result = jsonToTs(parsed, {
        rootName,
        useTypeKeyword,
        addExport,
        readonlyProps,
      });
      return { tsOutput: result, error: null };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      return { tsOutput: '', error: msg };
    }
  }, [jsonInput, rootName, useTypeKeyword, addExport, readonlyProps]);

  const copyOutput = () => {
    if (!tsOutput) return;
    navigator.clipboard.writeText(tsOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadTs = () => {
    if (!tsOutput) return;
    const blob = new Blob([tsOutput], { type: 'text/typescript' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${(rootName || 'types').toLowerCase()}.ts`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, 2));
    } catch {
      // ignore if invalid
    }
  };

  return (
    <div className="space-y-5">
      {/* Presets & Config Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Presets:
          </span>
          {Object.entries(PRESETS).map(([key, preset]) => (
            <button
              key={key}
              onClick={() => {
                setJsonInput(preset.json);
                setRootName(preset.rootName);
              }}
              className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Options */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <input
            type="text"
            value={rootName}
            onChange={(e) => setRootName(e.target.value)}
            placeholder="Root Name"
            className="w-32 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs font-mono text-emerald-300 outline-none focus:border-emerald-500"
          />
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={addExport}
              onChange={(e) => setAddExport(e.target.checked)}
              className="accent-emerald-500"
            />
            export
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={useTypeKeyword}
              onChange={(e) => setUseTypeKeyword(e.target.checked)}
              className="accent-emerald-500"
            />
            use type
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
            <input
              type="checkbox"
              checked={readonlyProps}
              onChange={(e) => setReadonlyProps(e.target.checked)}
              className="accent-emerald-500"
            />
            readonly
          </label>
        </div>
      </div>

      {/* Dual Pane: JSON Input -> TS Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* JSON Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Braces className="w-4 h-4 text-amber-400" /> JSON Payload Input
            </label>
            <button
              onClick={formatJson}
              className="text-[11px] text-cyan-400 hover:text-cyan-300 font-medium"
            >
              Prettify JSON
            </button>
          </div>
          <textarea
            rows={15}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='{"hello": "world"}'
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-3.5 font-mono text-xs text-slate-200 outline-none focus:border-emerald-500 transition-colors resize-y"
          />
        </div>

        {/* TypeScript Output */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label className="font-semibold text-slate-300 flex items-center gap-1.5">
              <FileCode2 className="w-4 h-4 text-emerald-400" /> Generated TypeScript
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={copyOutput}
                disabled={!tsOutput}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition-colors disabled:opacity-40"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy TS'}
              </button>
              <button
                onClick={downloadTs}
                disabled={!tsOutput}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors disabled:opacity-40"
                title="Download .ts file"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {error ? (
            <div className="h-[346px] bg-rose-950/20 border border-rose-900/50 rounded-2xl p-4 flex items-start gap-2.5 text-rose-300 text-xs font-mono">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>JSON Parse Error: {error}</span>
            </div>
          ) : (
            <pre className="h-[346px] bg-slate-950 border border-slate-800 rounded-2xl p-4 font-mono text-xs text-emerald-300 overflow-auto leading-relaxed">
              {tsOutput || '// Paste valid JSON on the left to generate interfaces...'}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
