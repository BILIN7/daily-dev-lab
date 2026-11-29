import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  UploadCloud,
  KeyRound,
  FileText,
  Hash,
} from 'lucide-react';

type HashAlgo = 'SHA-256' | 'SHA-384' | 'SHA-512' | 'SHA-1';
type OutputFormat = 'hex' | 'base64';

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export const Day17Tool: React.FC = () => {
  const [inputMode, setInputMode] = useState<'text' | 'file'>('text');
  const [textInput, setTextInput] = useState<string>('DailyDevLab Integrity Payload v1.0');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number; buffer: ArrayBuffer } | null>(null);
  const [algo, setAlgo] = useState<HashAlgo>('SHA-256');
  const [useHmac, setUseHmac] = useState<boolean>(false);
  const [hmacSecret, setHmacSecret] = useState<string>('my-super-secret-webhook-key');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('hex');
  const [digest, setDigest] = useState<string>('');
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function computeHash() {
      try {
        const dataBuffer =
          inputMode === 'file' && fileInfo
            ? fileInfo.buffer
            : new TextEncoder().encode(textInput).buffer;

        let resultBuffer: ArrayBuffer;

        if (useHmac) {
          const keyBuffer = new TextEncoder().encode(hmacSecret || ' ');
          const cryptoKey = await window.crypto.subtle.importKey(
            'raw',
            keyBuffer,
            { name: 'HMAC', hash: algo },
            false,
            ['sign']
          );
          resultBuffer = await window.crypto.subtle.sign('HMAC', cryptoKey, dataBuffer);
        } else {
          resultBuffer = await window.crypto.subtle.digest(algo, dataBuffer);
        }

        if (!cancelled) {
          setDigest(outputFormat === 'hex' ? bufferToHex(resultBuffer) : bufferToBase64(resultBuffer));
        }
      } catch {
        if (!cancelled) setDigest('SubtleCrypto unavailable in this context');
      }
    }

    computeHash();
    return () => {
      cancelled = true;
    };
  }, [inputMode, textInput, fileInfo, algo, useHmac, hmacSecret, outputFormat]);

  const handleFileSelect = async (file: File) => {
    const buffer = await file.arrayBuffer();
    setFileInfo({ name: file.name, size: file.size, buffer });
    setInputMode('file');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files?.[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const copyDigest = () => {
    if (!digest) return;
    navigator.clipboard.writeText(digest);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const normalizedExpected = expectedHash.trim().toLowerCase();
  const normalizedDigest = digest.trim().toLowerCase();
  const hasComparison = normalizedExpected.length > 0;
  const isMatch = hasComparison && normalizedExpected === normalizedDigest;

  return (
    <div className="space-y-6">
      {/* Algorithm & Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['SHA-256', 'SHA-384', 'SHA-512', 'SHA-1'] as HashAlgo[]).map((a) => (
            <button
              key={a}
              onClick={() => setAlgo(a)}
              className={`text-xs px-3 py-1.5 rounded-lg font-mono font-bold transition-all ${
                algo === a
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-slate-200">
            <input
              type="checkbox"
              checked={useHmac}
              onChange={(e) => setUseHmac(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Enable HMAC Key</span>
          </label>

          <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800">
            {(['hex', 'base64'] as OutputFormat[]).map((fmt) => (
              <button
                key={fmt}
                onClick={() => setOutputFormat(fmt)}
                className={`px-2.5 py-1 rounded-md font-mono uppercase text-[11px] transition-colors ${
                  outputFormat === fmt
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Input Source Switcher */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={() => setInputMode('text')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              inputMode === 'text'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-emerald-400" /> Plaintext Input
          </button>
          <button
            onClick={() => setInputMode('file')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              inputMode === 'file'
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 text-cyan-400" /> Local File Checksum
          </button>
        </div>

        {inputMode === 'text' ? (
          <textarea
            rows={4}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Enter message or payload to hash..."
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-3.5 font-mono text-xs sm:text-sm text-slate-200 outline-none focus:border-emerald-500 resize-y"
          />
        ) : (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-700 hover:border-cyan-500/80 rounded-2xl p-6 text-center cursor-pointer bg-slate-900/50 hover:bg-slate-900 transition-all"
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
            />
            <UploadCloud className="w-8 h-8 text-cyan-400 mx-auto mb-2" />
            {fileInfo ? (
              <p className="text-xs text-slate-200 font-semibold">
                Loaded: <span className="text-emerald-400 font-mono">{fileInfo.name}</span> ({(fileInfo.size / 1024).toFixed(2)} KB)
              </p>
            ) : (
              <p className="text-xs text-slate-300">
                Drop any binary, ISO, ZIP, or script here to hash locally in your browser
              </p>
            )}
          </div>
        )}
      </div>

      {/* Optional HMAC Secret */}
      {useHmac && (
        <div className="bg-slate-900/70 border border-amber-500/30 rounded-xl p-3.5 space-y-1.5">
          <label className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5" /> HMAC Secret Signing Key
          </label>
          <input
            type="text"
            value={hmacSecret}
            onChange={(e) => setHmacSecret(e.target.value)}
            placeholder="Enter secret key..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-xs text-amber-200 outline-none focus:border-amber-500"
          />
        </div>
      )}

      {/* Computed Digest Output */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2">
        <div className="flex justify-between items-center text-xs">
          <span className="font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Hash className="w-3.5 h-3.5 text-emerald-400" />
            {useHmac ? `HMAC-${algo}` : algo} Digest ({outputFormat.toUpperCase()})
          </span>
          <button
            onClick={copyDigest}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] transition-colors"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy Digest'}
          </button>
        </div>
        <p className="font-mono text-xs sm:text-sm text-emerald-300 break-all bg-slate-900 p-3 rounded-xl border border-slate-800 select-all">
          {digest}
        </p>
      </div>

      {/* Integrity Verification Box */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
        <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
          <span>Verify Against Expected Checksum</span>
          {hasComparison && (
            <span
              className={`flex items-center gap-1 font-bold ${
                isMatch ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {isMatch ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
              {isMatch ? 'Checksum Verified (Exact Match)' : 'Mismatch Detected'}
            </span>
          )}
        </label>
        <input
          type="text"
          value={expectedHash}
          onChange={(e) => setExpectedHash(e.target.value)}
          placeholder="Paste expected hash here to verify integrity..."
          className={`w-full bg-slate-950 border rounded-xl px-3 py-2 font-mono text-xs text-slate-200 outline-none transition-colors ${
            hasComparison
              ? isMatch
                ? 'border-emerald-500/80'
                : 'border-rose-500/80'
              : 'border-slate-800 focus:border-cyan-500'
          }`}
        />
      </div>
    </div>
  );
};
