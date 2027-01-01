import React, { useState, useMemo } from 'react';
import {
  Network,
  Binary,
  Split,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Sparkles,
  ShieldCheck,
  SlidersHorizontal,
  GitFork,
  RotateCcw,
  Terminal,
  AlertTriangle,
  ArrowRightLeft,
  Layers,
} from 'lucide-react';

interface CidrDetails {
  ipInt: number;
  ipStr: string;
  prefix: number;
  maskInt: number;
  maskStr: string;
  wildcardInt: number;
  wildcardStr: string;
  networkInt: number;
  networkStr: string;
  broadcastInt: number;
  broadcastStr: string;
  firstUsableInt: number;
  firstUsableStr: string;
  lastUsableInt: number;
  lastUsableStr: string;
  totalAddresses: number;
  usableHosts: number;
  hasHostBits: boolean;
  hexStr: string;
  ipClass: string;
  scope: {
    label: string;
    rfc: string;
    tone: 'emerald' | 'amber' | 'cyan' | 'indigo' | 'rose';
  };
}

interface TreeSubnetNode {
  id: string;
  networkInt: number;
  prefix: number;
  label: string;
}

interface PresetCidr {
  label: string;
  cidr: string;
  note: string;
}

const PRESETS: PresetCidr[] = [
  { label: 'Home / Office LAN', cidr: '192.168.1.45/24', note: 'RFC 1918 Class C with host bits' },
  { label: 'AWS VPC', cidr: '10.0.0.0/16', note: '65,536 total IPs for multi-AZ subnets' },
  { label: 'K8s Pod Subnet', cidr: '10.244.1.0/26', note: '62 usable pod IPs per node' },
  { label: 'Docker Bridge', cidr: '172.17.0.0/16', note: 'Default container bridge network' },
  { label: 'CGNAT Pool', cidr: '100.64.0.0/22', note: 'RFC 6598 carrier-grade NAT block' },
  { label: 'P2P Link (/31)', cidr: '198.51.100.10/31', note: 'RFC 3021 router-to-router link' },
  { label: 'Host Route (/32)', cidr: '203.0.113.42/32', note: 'Single-host firewall/BGP route' },
];

const SUBNET_COLORS = [
  'bg-emerald-500/80 border-emerald-400 text-emerald-950',
  'bg-cyan-500/80 border-cyan-400 text-cyan-950',
  'bg-indigo-500/80 border-indigo-400 text-indigo-950',
  'bg-amber-500/80 border-amber-400 text-amber-950',
  'bg-violet-500/80 border-violet-400 text-violet-950',
  'bg-rose-500/80 border-rose-400 text-rose-950',
  'bg-teal-500/80 border-teal-400 text-teal-950',
  'bg-sky-500/80 border-sky-400 text-sky-950',
];

function parseIpv4(ipStr: string): number | null {
  const trimmed = ipStr.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;

  let acc = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    acc = ((acc << 8) | n) >>> 0;
  }
  return acc;
}

function intToIpv4(num: number): string {
  const u = num >>> 0;
  return [(u >>> 24) & 0xff, (u >>> 16) & 0xff, (u >>> 8) & 0xff, u & 0xff].join('.');
}

function prefixToMask(prefix: number): number {
  if (prefix <= 0) return 0;
  if (prefix >= 32) return 0xffffffff >>> 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

function maskToPrefix(maskInt: number): number | null {
  const u = maskInt >>> 0;
  if (u === 0) return 0;
  let seenZero = false;
  let ones = 0;
  for (let bit = 31; bit >= 0; bit--) {
    const isOne = ((u >>> bit) & 1) === 1;
    if (isOne) {
      if (seenZero) return null;
      ones++;
    } else {
      seenZero = true;
    }
  }
  return ones;
}

function parseCidrInput(raw: string): { ipInt: number; prefix: number } | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;

  if (cleaned.includes('/')) {
    const parts = cleaned.split('/');
    if (parts.length !== 2) return null;
    const ipInt = parseIpv4(parts[0]);
    if (ipInt === null) return null;

    const suffix = parts[1].trim();
    if (/^\d{1,2}$/.test(suffix)) {
      const prefix = Number(suffix);
      if (prefix < 0 || prefix > 32) return null;
      return { ipInt, prefix };
    }

    const maskInt = parseIpv4(suffix);
    if (maskInt === null) return null;
    const prefix = maskToPrefix(maskInt);
    if (prefix === null) return null;
    return { ipInt, prefix };
  }

  const ipInt = parseIpv4(cleaned);
  if (ipInt === null) return null;
  return { ipInt, prefix: 24 };
}

function classifyIp(ipInt: number): { ipClass: string; scope: CidrDetails['scope'] } {
  const o1 = (ipInt >>> 24) & 0xff;
  const o2 = (ipInt >>> 16) & 0xff;
  const o3 = (ipInt >>> 8) & 0xff;

  let ipClass = 'Class E (Experimental)';
  if (o1 < 128) ipClass = 'Class A';
  else if (o1 < 192) ipClass = 'Class B';
  else if (o1 < 224) ipClass = 'Class C';
  else if (o1 < 240) ipClass = 'Class D (Multicast)';

  if (o1 === 10) {
    return { ipClass, scope: { label: 'Private (RFC 1918)', rfc: '10.0.0.0/8', tone: 'emerald' } };
  }
  if (o1 === 172 && o2 >= 16 && o2 <= 31) {
    return { ipClass, scope: { label: 'Private (RFC 1918)', rfc: '172.16.0.0/12', tone: 'emerald' } };
  }
  if (o1 === 192 && o2 === 168) {
    return { ipClass, scope: { label: 'Private (RFC 1918)', rfc: '192.168.0.0/16', tone: 'emerald' } };
  }
  if (o1 === 100 && o2 >= 64 && o2 <= 127) {
    return { ipClass, scope: { label: 'Shared CGNAT', rfc: 'RFC 6598', tone: 'amber' } };
  }
  if (o1 === 127) {
    return { ipClass, scope: { label: 'Loopback', rfc: 'RFC 1122', tone: 'indigo' } };
  }
  if (o1 === 169 && o2 === 254) {
    return { ipClass, scope: { label: 'Link-Local', rfc: 'RFC 3927', tone: 'amber' } };
  }
  if (
    (o1 === 192 && o2 === 0 && o3 === 2) ||
    (o1 === 198 && o2 === 51 && o3 === 100) ||
    (o1 === 203 && o2 === 0 && o3 === 113)
  ) {
    return { ipClass, scope: { label: 'Documentation', rfc: 'RFC 5737', tone: 'cyan' } };
  }
  if (o1 >= 224 && o1 <= 239) {
    return { ipClass, scope: { label: 'Multicast', rfc: 'RFC 5771', tone: 'rose' } };
  }
  if (o1 >= 240) {
    return { ipClass, scope: { label: 'Reserved', rfc: 'RFC 1112', tone: 'rose' } };
  }
  if (o1 === 0) {
    return { ipClass, scope: { label: 'This Network', rfc: 'RFC 1122', tone: 'indigo' } };
  }
  return { ipClass, scope: { label: 'Public Routable', rfc: 'Global Unicast', tone: 'cyan' } };
}

function computeCidrDetails(ipInt: number, prefix: number): CidrDetails {
  const maskInt = prefixToMask(prefix);
  const wildcardInt = (~maskInt) >>> 0;
  const networkInt = (ipInt & maskInt) >>> 0;
  const broadcastInt = (networkInt | wildcardInt) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);

  let usableHosts = 0;
  let firstUsableInt = networkInt;
  let lastUsableInt = broadcastInt;

  if (prefix === 32) {
    usableHosts = 1;
    firstUsableInt = networkInt;
    lastUsableInt = networkInt;
  } else if (prefix === 31) {
    usableHosts = 2;
    firstUsableInt = networkInt;
    lastUsableInt = broadcastInt;
  } else {
    usableHosts = totalAddresses - 2;
    firstUsableInt = (networkInt + 1) >>> 0;
    lastUsableInt = (broadcastInt - 1) >>> 0;
  }

  const { ipClass, scope } = classifyIp(ipInt);

  return {
    ipInt: ipInt >>> 0,
    ipStr: intToIpv4(ipInt),
    prefix,
    maskInt,
    maskStr: intToIpv4(maskInt),
    wildcardInt,
    wildcardStr: intToIpv4(wildcardInt),
    networkInt,
    networkStr: intToIpv4(networkInt),
    broadcastInt,
    broadcastStr: intToIpv4(broadcastInt),
    firstUsableInt,
    firstUsableStr: intToIpv4(firstUsableInt),
    lastUsableInt,
    lastUsableStr: intToIpv4(lastUsableInt),
    totalAddresses,
    usableHosts,
    hasHostBits: (ipInt >>> 0) !== networkInt,
    hexStr: '0x' + (ipInt >>> 0).toString(16).toUpperCase().padStart(8, '0'),
    ipClass,
    scope,
  };
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

function getBits(num: number): number[] {
  const bits: number[] = [];
  const u = num >>> 0;
  for (let i = 31; i >= 0; i--) {
    bits.push((u >>> i) & 1);
  }
  return bits;
}

export const Day32Tool: React.FC = () => {
  const [cidrInput, setCidrInput] = useState<string>('192.168.1.45/24');
  const [activeTab, setActiveTab] = useState<'bitmask' | 'splitter' | 'checker' | 'export'>('bitmask');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Equal subnet splitter state
  const [splitTargetPrefix, setSplitTargetPrefix] = useState<number>(26);
  const [splitSearch, setSplitSearch] = useState<string>('');

  // Custom VLSM tree state (keyed to current parent network/prefix)
  const [vlsmEnabled, setVlsmEnabled] = useState<boolean>(false);
  const [vlsmNodes, setVlsmNodes] = useState<TreeSubnetNode[]>([]);
  const [vlsmOriginKey, setVlsmOriginKey] = useState<string>('');

  // IP containment / overlap checker state
  const [testTargets, setTestTargets] = useState<string>(
    '192.168.1.1\n192.168.1.254\n192.168.2.10\n192.168.1.128/25\n192.168.0.0/23'
  );

  // Export format state
  const [exportFormat, setExportFormat] = useState<'json' | 'terraform' | 'nginx' | 'cisco'>('terraform');

  const parsed = useMemo(() => parseCidrInput(cidrInput), [cidrInput]);

  const details = useMemo(() => {
    if (!parsed) return null;
    return computeCidrDetails(parsed.ipInt, parsed.prefix);
  }, [parsed]);

  // Keep split target prefix clamped to valid range whenever parent prefix changes
  const effectiveSplitPrefix = useMemo(() => {
    if (!details) return 26;
    const min = Math.min(32, details.prefix + 1);
    const max = Math.min(32, details.prefix + 6);
    if (splitTargetPrefix < min) return min;
    if (splitTargetPrefix > max) return max;
    return splitTargetPrefix;
  }, [details, splitTargetPrefix]);

  // Synchronize VLSM root when user resets or parent network changes
  const currentOriginKey = details ? `${details.networkStr}/${details.prefix}` : '';
  const activeVlsmNodes: TreeSubnetNode[] = useMemo(() => {
    if (!details) return [];
    if (vlsmEnabled && vlsmOriginKey === currentOriginKey && vlsmNodes.length > 0) {
      return vlsmNodes;
    }
    return [
      {
        id: `${details.networkInt}-${details.prefix}`,
        networkInt: details.networkInt,
        prefix: details.prefix,
        label: 'subnet-1',
      },
    ];
  }, [details, vlsmEnabled, vlsmOriginKey, currentOriginKey, vlsmNodes]);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleSelectPreset = (cidr: string) => {
    setCidrInput(cidr);
    const p = parseCidrInput(cidr);
    if (p) {
      setSplitTargetPrefix(Math.min(32, p.prefix + 2));
      setVlsmEnabled(false);
    }
  };

  const handlePrefixSlider = (newPrefix: number) => {
    if (!details) return;
    setCidrInput(`${details.ipStr}/${newPrefix}`);
    setVlsmEnabled(false);
  };

  const handleSnapToNetwork = () => {
    if (!details) return;
    setCidrInput(`${details.networkStr}/${details.prefix}`);
  };

  const handleToggleBit = (bitIndexFromLeft: number) => {
    if (!details) return;
    const shift = 31 - bitIndexFromLeft;
    const toggledIp = (details.ipInt ^ (1 << shift)) >>> 0;
    setCidrInput(`${intToIpv4(toggledIp)}/${details.prefix}`);
    setVlsmEnabled(false);
  };

  // Equal-sized subnet division list (up to 64 blocks)
  const equalSubnets = useMemo(() => {
    if (!details || details.prefix >= 32) return [];
    const diff = effectiveSplitPrefix - details.prefix;
    if (diff <= 0 || diff > 6) return [];
    const count = Math.pow(2, diff);
    const blockSize = Math.pow(2, 32 - effectiveSplitPrefix);
    const list: CidrDetails[] = [];
    for (let i = 0; i < count; i++) {
      const subNetInt = (details.networkInt + i * blockSize) >>> 0;
      list.push(computeCidrDetails(subNetInt, effectiveSplitPrefix));
    }
    return list;
  }, [details, effectiveSplitPrefix]);

  const filteredEqualSubnets = useMemo(() => {
    const q = splitSearch.trim().toLowerCase();
    if (!q) return equalSubnets;
    return equalSubnets.filter(
      (sub) =>
        `${sub.networkStr}/${sub.prefix}`.includes(q) ||
        sub.firstUsableStr.includes(q) ||
        sub.lastUsableStr.includes(q) ||
        sub.broadcastStr.includes(q)
    );
  }, [equalSubnets, splitSearch]);

  const handleVlsmSplit = (nodeIndex: number) => {
    if (!details) return;
    const target = activeVlsmNodes[nodeIndex];
    if (!target || target.prefix >= 32) return;

    const childPrefix = target.prefix + 1;
    const childSize = Math.pow(2, 32 - childPrefix);
    const left: TreeSubnetNode = {
      id: `${target.networkInt}-${childPrefix}`,
      networkInt: target.networkInt,
      prefix: childPrefix,
      label: `${target.label}a`,
    };
    const right: TreeSubnetNode = {
      id: `${(target.networkInt + childSize) >>> 0}-${childPrefix}`,
      networkInt: (target.networkInt + childSize) >>> 0,
      prefix: childPrefix,
      label: `${target.label}b`,
    };

    const next = [
      ...activeVlsmNodes.slice(0, nodeIndex),
      left,
      right,
      ...activeVlsmNodes.slice(nodeIndex + 1),
    ];
    setVlsmOriginKey(currentOriginKey);
    setVlsmNodes(next);
    setVlsmEnabled(true);
  };

  const handleVlsmMerge = (nodeIndex: number) => {
    if (!details || activeVlsmNodes.length <= 1) return;
    const curr = activeVlsmNodes[nodeIndex];
    const nextNode = activeVlsmNodes[nodeIndex + 1];
    if (!curr || !nextNode || curr.prefix !== nextNode.prefix) return;
    const parentPrefix = curr.prefix - 1;
    const parentMask = prefixToMask(parentPrefix);
    if (((curr.networkInt & parentMask) >>> 0) !== ((nextNode.networkInt & parentMask) >>> 0)) return;

    const merged: TreeSubnetNode = {
      id: `${(curr.networkInt & parentMask) >>> 0}-${parentPrefix}`,
      networkInt: (curr.networkInt & parentMask) >>> 0,
      prefix: parentPrefix,
      label: curr.label.replace(/[ab]$/, '') || `subnet-${nodeIndex + 1}`,
    };

    const next = [
      ...activeVlsmNodes.slice(0, nodeIndex),
      merged,
      ...activeVlsmNodes.slice(nodeIndex + 2),
    ];
    setVlsmOriginKey(currentOriginKey);
    setVlsmNodes(next);
    setVlsmEnabled(true);
  };

  const handleResetVlsm = () => {
    setVlsmEnabled(false);
    setVlsmNodes([]);
  };

  // IP & CIDR Containment Checker Evaluation
  const checkResults = useMemo(() => {
    if (!details) return [];
    const lines = testTargets
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    return lines.map((raw) => {
      const hasSlash = raw.includes('/');
      const parsedTarget = parseCidrInput(raw);
      if (!parsedTarget) {
        return {
          raw,
          valid: false as const,
          status: 'invalid' as const,
          reason: 'Invalid IPv4 or CIDR syntax',
        };
      }

      const targetPrefix = hasSlash ? parsedTarget.prefix : 32;
      const targetNet = (parsedTarget.ipInt & prefixToMask(targetPrefix)) >>> 0;
      const targetIpStr = intToIpv4(parsedTarget.ipInt);
      const targetNetStr = intToIpv4(targetNet);

      // Check containment inside active CIDR
      const parentMask = details.maskInt;
      const ipInside = ((parsedTarget.ipInt & parentMask) >>> 0) === details.networkInt;
      const fullyContained = ipInside && targetPrefix >= details.prefix;

      // Check overlap (e.g. target is a supernet of active CIDR)
      const minMask = prefixToMask(Math.min(details.prefix, targetPrefix));
      const overlaps = ((details.networkInt & minMask) >>> 0) === ((targetNet & minMask) >>> 0);

      let status: 'inside' | 'overlap' | 'outside' = 'outside';
      let reason = `Diverges within the first /${details.prefix} network bits`;

      if (fullyContained) {
        status = 'inside';
        if (!hasSlash) {
          if (parsedTarget.ipInt === details.networkInt && details.prefix < 31) {
            reason = 'Matches Network ID (reserved in /0–/30)';
          } else if (parsedTarget.ipInt === details.broadcastInt && details.prefix < 31) {
            reason = 'Matches Broadcast address (reserved in /0–/30)';
          } else {
            reason = `Usable host inside ${details.networkStr}/${details.prefix}`;
          }
        } else {
          reason = `Subnet ${targetNetStr}/${targetPrefix} fits inside ${details.networkStr}/${details.prefix}`;
        }
      } else if (overlaps) {
        status = 'overlap';
        reason = `Supernet ${targetNetStr}/${targetPrefix} encloses ${details.networkStr}/${details.prefix}`;
      }

      // Find first differing bit index for educational trace
      const xor = (details.networkInt ^ parsedTarget.ipInt) >>> 0;
      let firstDiffBit: number | null = null;
      for (let b = 31; b >= 0; b--) {
        if (((xor >>> b) & 1) === 1) {
          firstDiffBit = 31 - b;
          break;
        }
      }

      return {
        raw,
        valid: true as const,
        hasSlash,
        targetIpStr,
        targetNetStr,
        targetPrefix,
        status,
        reason,
        firstDiffBit,
      };
    });
  }, [details, testTargets]);

  // Export Snippet Builder
  const exportCode = useMemo(() => {
    if (!details) return '';
    const cidr = `${details.networkStr}/${details.prefix}`;
    if (exportFormat === 'json') {
      return JSON.stringify(
        {
          inputIp: details.ipStr,
          cidr,
          network: details.networkStr,
          broadcast: details.broadcastStr,
          subnetMask: details.maskStr,
          wildcardMask: details.wildcardStr,
          prefix: details.prefix,
          firstUsable: details.firstUsableStr,
          lastUsable: details.lastUsableStr,
          totalAddresses: details.totalAddresses,
          usableHosts: details.usableHosts,
          scope: details.scope.label,
          ipClass: details.ipClass,
          hex: details.hexStr,
        },
        null,
        2
      );
    }
    if (exportFormat === 'terraform') {
      const subBlocks = (vlsmEnabled ? activeVlsmNodes : equalSubnets.slice(0, 4).map((s, idx) => ({
        id: `${s.networkInt}-${s.prefix}`,
        networkInt: s.networkInt,
        prefix: s.prefix,
        label: `subnet_${idx + 1}`,
      })));

      const subnetResources = subBlocks
        .map(
          (sub, idx) => `resource "aws_subnet" "tier_${idx + 1}" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "${intToIpv4(sub.networkInt)}/${sub.prefix}" # ${formatNumber(
            computeCidrDetails(sub.networkInt, sub.prefix).usableHosts
          )} usable hosts
  tags = {
    Name = "${sub.label}"
  }
}`
        )
        .join('\n\n');

      return `# Terraform AWS VPC & Subnet Plan (${cidr})
resource "aws_vpc" "main" {
  cidr_block           = "${cidr}"
  enable_dns_support   = true
  enable_dns_hostnames = true
}

${subnetResources}`;
    }
    if (exportFormat === 'nginx') {
      return `# Nginx HTTP Access Control Module
location /internal/ {
    allow ${cidr};
    deny  all;
}`;
    }
    return `! Cisco IOS Extended ACL / OSPF Network Statement
access-list 101 permit ip ${details.networkStr} ${details.wildcardStr} any
!
router ospf 1
 network ${details.networkStr} ${details.wildcardStr} area 0`;
  }, [details, exportFormat, vlsmEnabled, activeVlsmNodes, equalSubnets]);

  const ipBits = useMemo(() => (details ? getBits(details.ipInt) : []), [details]);
  const maskBits = useMemo(() => (details ? getBits(details.maskInt) : []), [details]);
  const netBits = useMemo(() => (details ? getBits(details.networkInt) : []), [details]);
  const bcastBits = useMemo(() => (details ? getBits(details.broadcastInt) : []), [details]);

  const scopeBadgeStyles: Record<CidrDetails['scope']['tone'], string> = {
    emerald: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
    cyan: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30',
    indigo: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/30',
    rose: 'bg-rose-500/10 text-rose-300 border-rose-500/30',
  };

  return (
    <div className="space-y-5">
      {/* Top Input & Prefix Slider Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-slate-100">IPv4 CIDR &amp; Subnet Input</h2>
              {details && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    scopeBadgeStyles[details.scope.tone]
                  }`}
                >
                  {details.scope.label}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Enter CIDR notation (e.g. <code className="text-emerald-300">10.0.0.0/16</code>) or IP + dotted mask (
              <code className="text-emerald-300">192.168.1.45/255.255.255.0</code>)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset.cidr}
                type="button"
                onClick={() => handleSelectPreset(preset.cidr)}
                title={preset.note}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  cidrInput.trim() === preset.cidr
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-6 relative">
            <input
              type="text"
              value={cidrInput}
              onChange={(e) => {
                setCidrInput(e.target.value);
                setVlsmEnabled(false);
              }}
              placeholder="e.g. 192.168.1.0/24"
              spellCheck={false}
              className={`w-full bg-slate-950 border rounded-xl px-3.5 py-2.5 font-mono text-sm text-slate-100 outline-none transition-colors ${
                details
                  ? 'border-slate-800 focus:border-emerald-500'
                  : 'border-rose-500/60 focus:border-rose-400'
              }`}
            />
            {details && details.hasHostBits && (
              <button
                type="button"
                onClick={handleSnapToNetwork}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-semibold transition-colors"
              >
                Snap to {details.networkStr}/{details.prefix}
              </button>
            )}
          </div>

          <div className="md:col-span-6 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center gap-3">
            <SlidersHorizontal className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="flex-1 space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400 font-medium">CIDR Prefix Length</span>
                <span className="font-mono font-bold text-cyan-300">
                  /{details ? details.prefix : '--'}{' '}
                  <span className="text-slate-500 font-normal">
                    ({details ? details.maskStr : '---'})
                  </span>
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                value={details ? details.prefix : 24}
                onChange={(e) => handlePrefixSlider(Number(e.target.value))}
                disabled={!details}
                className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>
          </div>
        </div>

        {!details && (
          <div className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Could not parse IPv4 CIDR. Use four octets 0–255 without leading zeros and a prefix /0–/32 or contiguous subnet mask.
            </span>
          </div>
        )}

        {details && details.hasHostBits && (
          <div className="flex items-center justify-between gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                Input <code className="font-mono font-bold">{details.ipStr}/{details.prefix}</code> has non-zero host bits — its canonical network block is{' '}
                <code className="font-mono font-bold">{details.networkStr}/{details.prefix}</code>.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Key Metrics Grid */}
      {details && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              key: 'network',
              label: 'Network Address',
              value: `${details.networkStr}/${details.prefix}`,
              sub: `Hex: ${details.hexStr}`,
              accent: 'text-emerald-300',
            },
            {
              key: 'range',
              label: details.prefix === 31 ? 'P2P Link Range (RFC 3021)' : 'Usable Host Range',
              value:
                details.prefix === 32
                  ? details.firstUsableStr
                  : `${details.firstUsableStr} – ${details.lastUsableStr}`,
              sub: `${formatNumber(details.usableHosts)} usable / ${formatNumber(details.totalAddresses)} total`,
              accent: 'text-cyan-300',
            },
            {
              key: 'broadcast',
              label: details.prefix >= 31 ? 'Upper Boundary' : 'Broadcast Address',
              value: details.broadcastStr,
              sub: details.prefix >= 31 ? 'No broadcast on /31 or /32' : 'All host bits = 1',
              accent: 'text-amber-300',
            },
            {
              key: 'masks',
              label: 'Netmask & Wildcard',
              value: details.maskStr,
              sub: `Wildcard: ${details.wildcardStr} · ${details.ipClass}`,
              accent: 'text-indigo-300',
            },
          ].map((card) => (
            <div
              key={card.key}
              className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between gap-2 group"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {card.label}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(card.key, card.value)}
                  className="text-slate-500 hover:text-emerald-400 transition-colors"
                  title="Copy value"
                >
                  {copiedKey === card.key ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
              <div className={`font-mono text-xs sm:text-sm font-bold break-all ${card.accent}`}>
                {card.value}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate">{card.sub}</div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Workspace Tabs */}
      {details && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="flex flex-wrap border-b border-slate-800 bg-slate-950/60 px-2 pt-2 gap-1">
            {[
              { id: 'bitmask', label: '32-Bit Binary Matrix', icon: Binary },
              { id: 'splitter', label: 'Subnet Splitter & VLSM', icon: Split },
              { id: 'checker', label: 'IP / CIDR Containment', icon: ShieldCheck },
              { id: 'export', label: 'IaC & ACL Export', icon: Terminal },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-xl text-xs font-semibold border-b-2 transition-colors ${
                    active
                      ? 'bg-slate-900 text-emerald-300 border-emerald-400'
                      : 'text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-900/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5">
            {/* TAB 1: 32-BIT BINARY MATRIX */}
            {activeTab === 'bitmask' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-400">
                    Click any bit in the <strong className="text-slate-200">Input IP</strong> row to toggle it live and observe how bitwise{' '}
                    <code className="text-emerald-300">IP &amp; Mask</code> derives the Network ID.
                  </p>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="flex items-center gap-1.5 text-emerald-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/30 border border-emerald-400" />
                      Network ({details.prefix} bits)
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-300">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/20 border border-amber-400/60" />
                      Host ({32 - details.prefix} bits)
                    </span>
                  </div>
                </div>

                {/* 4 Octets Grid */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((octetIdx) => {
                    const start = octetIdx * 8;
                    const end = start + 8;
                    const ipOctet = (details.ipInt >>> ((3 - octetIdx) * 8)) & 0xff;
                    const maskOctet = (details.maskInt >>> ((3 - octetIdx) * 8)) & 0xff;
                    const netOctet = (details.networkInt >>> ((3 - octetIdx) * 8)) & 0xff;
                    const bcastOctet = (details.broadcastInt >>> ((3 - octetIdx) * 8)) & 0xff;

                    return (
                      <div
                        key={octetIdx}
                        className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800/80 pb-1.5">
                          <span className="font-semibold text-slate-300">
                            Octet {octetIdx + 1} (Bits {start}–{end - 1})
                          </span>
                          <span className="font-mono text-slate-500">128 64 32 16 8 4 2 1</span>
                        </div>

                        {[
                          { label: 'Input IP', bits: ipBits.slice(start, end), dec: ipOctet, interactive: true },
                          { label: 'Netmask', bits: maskBits.slice(start, end), dec: maskOctet, interactive: false },
                          { label: 'Network', bits: netBits.slice(start, end), dec: netOctet, interactive: false },
                          { label: 'Broadcast', bits: bcastBits.slice(start, end), dec: bcastOctet, interactive: false },
                        ].map((row) => (
                          <div key={row.label} className="grid grid-cols-12 items-center gap-1.5">
                            <span className="col-span-3 text-[11px] font-medium text-slate-400 truncate">
                              {row.label}
                            </span>
                            <div className="col-span-7 grid grid-cols-8 gap-1">
                              {row.bits.map((bit, bIdx) => {
                                const globalIdx = start + bIdx;
                                const isNetBit = globalIdx < details.prefix;
                                const baseStyle = isNetBit
                                  ? bit === 1
                                    ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-200'
                                    : 'bg-emerald-950/40 border-emerald-500/20 text-emerald-500/70'
                                  : bit === 1
                                  ? 'bg-amber-500/25 border-amber-500/50 text-amber-200'
                                  : 'bg-slate-900 border-slate-800 text-slate-500';

                                if (row.interactive) {
                                  return (
                                    <button
                                      key={bIdx}
                                      type="button"
                                      onClick={() => handleToggleBit(globalIdx)}
                                      title={`Toggle bit ${globalIdx} (weight ${Math.pow(2, 7 - bIdx)})`}
                                      className={`h-6 rounded border font-mono text-[11px] font-bold transition-transform hover:scale-105 cursor-pointer ${baseStyle}`}
                                    >
                                      {bit}
                                    </button>
                                  );
                                }
                                return (
                                  <div
                                    key={bIdx}
                                    className={`h-6 rounded border font-mono text-[11px] flex items-center justify-center ${baseStyle}`}
                                  >
                                    {bit}
                                  </div>
                                );
                              })}
                            </div>
                            <span className="col-span-2 text-right font-mono text-xs font-bold text-slate-200">
                              {row.dec}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: SUBNET SPLITTER & VLSM */}
            {activeTab === 'splitter' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <div className="flex items-center gap-2">
                    <GitFork className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-semibold text-slate-200">Division Mode:</span>
                    <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setVlsmEnabled(false)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          !vlsmEnabled ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Equal Subnets
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVlsmOriginKey(currentOriginKey);
                          if (vlsmNodes.length === 0 || vlsmOriginKey !== currentOriginKey) {
                            setVlsmNodes([
                              {
                                id: `${details.networkInt}-${details.prefix}`,
                                networkInt: details.networkInt,
                                prefix: details.prefix,
                                label: 'subnet-1',
                              },
                            ]);
                          }
                          setVlsmEnabled(true);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          vlsmEnabled ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Interactive VLSM Tree
                      </button>
                    </div>
                  </div>

                  {vlsmEnabled ? (
                    <button
                      type="button"
                      onClick={handleResetVlsm}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Tree
                    </button>
                  ) : details.prefix < 32 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400">Split into:</span>
                      {Array.from(
                        { length: Math.min(6, 32 - details.prefix) },
                        (_, idx) => details.prefix + idx + 1
                      ).map((targetP) => {
                        const count = Math.pow(2, targetP - details.prefix);
                        return (
                          <button
                            key={targetP}
                            type="button"
                            onClick={() => setSplitTargetPrefix(targetP)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border transition-colors ${
                              effectiveSplitPrefix === targetP
                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {count} × /{targetP}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="text-xs text-amber-300">/32 host route cannot be subdivided further.</span>
                  )}
                </div>

                {/* Address Space Allocation Bar */}
                {(() => {
                  const blocks = vlsmEnabled
                    ? activeVlsmNodes
                    : equalSubnets.map((s, i) => ({
                        id: `${s.networkInt}-${s.prefix}`,
                        networkInt: s.networkInt,
                        prefix: s.prefix,
                        label: `S${i + 1}`,
                      }));

                  if (blocks.length === 0) return null;

                  return (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-emerald-400" />
                          Address Space Partition Map ({blocks.length}{' '}
                          {blocks.length === 1 ? 'block' : 'blocks'})
                        </span>
                        <span className="font-mono">
                          {details.networkStr}/{details.prefix} ({formatNumber(details.totalAddresses)} IPs)
                        </span>
                      </div>
                      <div className="h-8 w-full rounded-xl overflow-hidden flex border border-slate-800 bg-slate-950 p-0.5 gap-0.5">
                        {blocks.map((blk, i) => {
                          const sharePct = Math.pow(2, details.prefix - blk.prefix) * 100;
                          const colorClass = SUBNET_COLORS[i % SUBNET_COLORS.length];
                          return (
                            <div
                              key={blk.id}
                              style={{ width: `${sharePct}%` }}
                              title={`${intToIpv4(blk.networkInt)}/${blk.prefix} (${sharePct.toFixed(2)}%)`}
                              className={`h-full rounded-md border flex items-center justify-center text-[10px] font-mono font-bold truncate px-1 ${colorClass}`}
                            >
                              {sharePct >= 8 ? `${intToIpv4(blk.networkInt)}/${blk.prefix}` : ''}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* VLSM Interactive Table or Equal Subnet Table */}
                {vlsmEnabled ? (
                  <div className="overflow-x-auto border border-slate-800 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="px-3 py-2.5">Subnet CIDR</th>
                          <th className="px-3 py-2.5">Usable Range</th>
                          <th className="px-3 py-2.5">Broadcast</th>
                          <th className="px-3 py-2.5 text-right">Usable Hosts</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {activeVlsmNodes.map((node, idx) => {
                          const sub = computeCidrDetails(node.networkInt, node.prefix);
                          const nextNode = activeVlsmNodes[idx + 1];
                          const canMergeNext =
                            nextNode &&
                            nextNode.prefix === node.prefix &&
                            ((node.networkInt & prefixToMask(node.prefix - 1)) >>> 0) ===
                              ((nextNode.networkInt & prefixToMask(node.prefix - 1)) >>> 0);

                          return (
                            <tr key={node.id} className="hover:bg-slate-800/30">
                              <td className="px-3 py-2.5 font-mono font-bold text-emerald-300">
                                {sub.networkStr}/{sub.prefix}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-300">
                                {sub.prefix === 32
                                  ? sub.firstUsableStr
                                  : `${sub.firstUsableStr} – ${sub.lastUsableStr}`}
                              </td>
                              <td className="px-3 py-2.5 font-mono text-slate-400">{sub.broadcastStr}</td>
                              <td className="px-3 py-2.5 font-mono text-right text-cyan-300">
                                {formatNumber(sub.usableHosts)}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {node.prefix < 32 && (
                                    <button
                                      type="button"
                                      onClick={() => handleVlsmSplit(idx)}
                                      className="px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold"
                                    >
                                      Split /{node.prefix + 1}
                                    </button>
                                  )}
                                  {canMergeNext && (
                                    <button
                                      type="button"
                                      onClick={() => handleVlsmMerge(idx)}
                                      className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold"
                                    >
                                      Merge ↓
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  details.prefix < 32 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={splitSearch}
                          onChange={(e) => setSplitSearch(e.target.value)}
                          placeholder="Filter subnets by IP or range..."
                          className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 font-mono outline-none focus:border-emerald-500 w-full sm:w-72"
                        />
                        <span className="text-[11px] text-slate-400 font-mono shrink-0">
                          Showing {filteredEqualSubnets.length} of {equalSubnets.length}
                        </span>
                      </div>

                      <div className="max-h-72 overflow-y-auto border border-slate-800 rounded-xl">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider sticky top-0">
                            <tr>
                              <th className="px-3 py-2">#</th>
                              <th className="px-3 py-2">CIDR</th>
                              <th className="px-3 py-2">Usable Range</th>
                              <th className="px-3 py-2">Broadcast</th>
                              <th className="px-3 py-2 text-right">Hosts</th>
                              <th className="px-3 py-2 text-right">Inspect</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {filteredEqualSubnets.map((sub, i) => {
                              const cidr = `${sub.networkStr}/${sub.prefix}`;
                              return (
                                <tr key={cidr} className="hover:bg-slate-800/30">
                                  <td className="px-3 py-2 font-mono text-slate-500">{i + 1}</td>
                                  <td className="px-3 py-2 font-mono font-bold text-emerald-300">{cidr}</td>
                                  <td className="px-3 py-2 font-mono text-slate-300">
                                    {sub.prefix === 32
                                      ? sub.firstUsableStr
                                      : `${sub.firstUsableStr} – ${sub.lastUsableStr}`}
                                  </td>
                                  <td className="px-3 py-2 font-mono text-slate-400">{sub.broadcastStr}</td>
                                  <td className="px-3 py-2 font-mono text-right text-cyan-300">
                                    {formatNumber(sub.usableHosts)}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setCidrInput(cidr)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px]"
                                    >
                                      <ArrowRightLeft className="w-3 h-3" /> Load
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* TAB 3: IP / CIDR CONTAINMENT CHECKER */}
            {activeTab === 'checker' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2">
                  <label className="text-xs font-semibold text-slate-300 block">
                    Test IPs or Subnets (one per line)
                  </label>
                  <textarea
                    value={testTargets}
                    onChange={(e) => setTestTargets(e.target.value)}
                    rows={7}
                    spellCheck={false}
                    placeholder="192.168.1.42&#10;192.168.1.128/25"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500 resize-y"
                  />
                  <p className="text-[11px] text-slate-400">
                    Tests whether each IPv4 address or CIDR block falls inside{' '}
                    <code className="text-emerald-300 font-mono">
                      {details.networkStr}/{details.prefix}
                    </code>{' '}
                    or overlaps as a supernet.
                  </p>
                </div>

                <div className="lg:col-span-7 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">
                      Containment Evaluation ({checkResults.length})
                    </span>
                    <span className="text-[11px] text-emerald-300 font-mono">
                      {checkResults.filter((r) => r.status === 'inside').length} matched
                    </span>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {checkResults.map((res, idx) => (
                      <div
                        key={`${res.raw}-${idx}`}
                        className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${
                          res.status === 'inside'
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : res.status === 'overlap'
                            ? 'bg-amber-500/10 border-amber-500/30'
                            : 'bg-slate-950 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {res.status === 'inside' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : res.status === 'overlap' ? (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-bold text-slate-100 truncate">
                              {res.raw}
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">{res.reason}</div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              res.status === 'inside'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : res.status === 'overlap'
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {res.status}
                          </span>
                          {res.valid && res.status === 'outside' && res.firstDiffBit !== null && (
                            <div className="text-[10px] font-mono text-slate-400 mt-1">
                              diff @ bit {res.firstDiffBit}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: EXPORT SNIPPETS */}
            {activeTab === 'export' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'terraform', label: 'Terraform AWS VPC' },
                      { id: 'json', label: 'JSON Telemetry' },
                      { id: 'nginx', label: 'Nginx Allow/Deny' },
                      { id: 'cisco', label: 'Cisco IOS ACL' },
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setExportFormat(fmt.id as typeof exportFormat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          exportFormat === fmt.id
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy('export', exportCode)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                  >
                    {copiedKey === 'export' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === 'export' ? 'Copied' : 'Copy Snippet'}
                  </button>
                </div>

                <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-emerald-300 overflow-x-auto leading-relaxed">
                  {exportCode}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
