import type { ProjectDay } from '../types';
import { RegexSandbox } from '../projects/day-01/RegexSandbox';
import { JwtInspector } from '../projects/day-02/JwtInspector';
import { SortingVisualizer } from '../projects/day-03/SortingVisualizer';
import { GlassmorphismStudio } from '../projects/day-04/GlassmorphismStudio';
import { CronExplainer } from '../projects/day-05/CronExplainer';
import { MarkdownStudio } from '../projects/day-06/MarkdownStudio';
import { Day07Tool } from '../projects/day-07/Day07Tool';
import { Day08Tool } from '../projects/day-08/Day08Tool';
import { Day09Tool } from '../projects/day-09/Day09Tool';
import { Day10Tool } from '../projects/day-10/Day10Tool';
import { Day11Tool } from '../projects/day-11/Day11Tool';
import { Day12Tool } from '../projects/day-12/Day12Tool';
import { Day13Tool } from '../projects/day-13/Day13Tool';
import { Day14Tool } from '../projects/day-14/Day14Tool';
import { Day15Tool } from '../projects/day-15/Day15Tool';
import { Day16Tool } from '../projects/day-16/Day16Tool';
import { Day17Tool } from '../projects/day-17/Day17Tool';
import { Day18Tool } from '../projects/day-18/Day18Tool';
import { Day19Tool } from '../projects/day-19/Day19Tool';
import { Day20Tool } from '../projects/day-20/Day20Tool';
import { Day21Tool } from '../projects/day-21/Day21Tool';
import { Day22Tool } from '../projects/day-22/Day22Tool';
import { Day23Tool } from '../projects/day-23/Day23Tool';
import { Day24Tool } from '../projects/day-24/Day24Tool';
import { Day25Tool } from '../projects/day-25/Day25Tool';
import { Day26Tool } from '../projects/day-26/Day26Tool';
import { Day27Tool } from '../projects/day-27/Day27Tool';
import { Day28Tool } from '../projects/day-28/Day28Tool';
import { Day29Tool } from '../projects/day-29/Day29Tool';
import { Day30Tool } from '../projects/day-30/Day30Tool';
import { Day31Tool } from '../projects/day-31/Day31Tool';
import { Day32Tool } from '../projects/day-32/Day32Tool';
import { Day33Tool } from '../projects/day-33/Day33Tool';

export const PROJECTS_REGISTRY: ProjectDay[] = [
  {
    day: 1,
    id: 'day-01-regex-sandbox',
    title: 'Regex Interactive Visualizer & Matcher',
    tagline: 'Test regular expressions in real-time with group capture and execution metrics',
    category: 'Utility',
    date: 'Day 1',
    difficulty: 'Intermediate',
    tags: ['RegExp', 'Regex Engine', 'Parser', 'Text Processing'],
    complexity: {
      time: 'O(N) to O(2^N)',
      space: 'O(M) captures',
    },
    keyTakeaway:
      'Understanding regex back-tracking risks and how flag combinations (g, i, m, s) affect stateful execution in JS.',
    description:
      'An interactive regular expression sandbox that evaluates expressions dynamically against custom text samples, captures sub-groups, handles syntax exceptions, and measures microsecond execution times.',
    component: RegexSandbox,
    codeSnippet: `// Regex Evaluation with match groups and metrics
const regex = new RegExp(pattern, flags);
const matches: MatchResult[] = [];
let match;
while ((match = regex.exec(testString)) !== null) {
  matches.push({ match: match[0], index: match.index, groups: match.slice(1) });
  if (match.index === regex.lastIndex) regex.lastIndex++;
}`,
  },
  {
    day: 2,
    id: 'day-02-jwt-inspector',
    title: 'Client-Side JWT Token Inspector',
    tagline: 'Zero-network base64url decoder, header claims parser, and token expiration check',
    category: 'Security & Auth',
    date: 'Day 2',
    difficulty: 'Intermediate',
    tags: ['JWT', 'Security', 'Base64URL', 'Auth', 'RFC 7519'],
    complexity: {
      time: 'O(N) string decode',
      space: 'O(N) parsed JSON',
    },
    keyTakeaway:
      'JWT tokens are encoded, NOT encrypted by default. Sensitive data must never be stored in plaintext claims.',
    description:
      'A client-side JSON Web Token parser that inspects header algorithms, payload expiration dates (iat/exp), and signature structure without sending private credentials across the network.',
    component: JwtInspector,
    codeSnippet: `// Base64URL safe decoding
function base64UrlDecode(str: string) {
  let output = str.replace(/-/g, '+').replace(/_/g, '/');
  while (output.length % 4) output += '=';
  return decodeURIComponent(
    atob(output).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
  );
}`,
  },
  {
    day: 3,
    id: 'day-03-sorting-visualizer',
    title: 'Sorting Algorithm Step Visualizer',
    tagline: 'Watch Bubble, Selection, and Insertion sorts step-by-step with comparison tracking',
    category: 'Algorithm Visualizer',
    date: 'Day 3',
    difficulty: 'Intermediate',
    tags: ['Algorithms', 'Sorting', 'Data Structures', 'Async/Await'],
    complexity: {
      time: 'O(N²) Bubble/Selection, O(N log N) Best',
      space: 'O(1) in-place',
    },
    keyTakeaway:
      'State-driven animation in React using async delay promises allows decoupled rendering of algorithmic step counters.',
    description:
      'Interactive visualizer comparing bubble sort, selection sort, and insertion sort with dynamic array sizing, speed sliders, comparisons, and swap metrics.',
    component: SortingVisualizer,
    codeSnippet: `// Step-by-step stateful bubble sort loop
for (let i = 0; i < n; i++) {
  for (let j = 0; j < n - i - 1; j++) {
    setComparingIndices([j, j + 1]);
    await sleep(speed);
    if (arr[j] > arr[j + 1]) {
      [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
      setArray([...arr]);
    }
  }
}`,
  },
  {
    day: 4,
    id: 'day-04-glassmorphism-studio',
    title: 'CSS Glassmorphism & Shadow Studio',
    tagline: 'Real-time backdrop blur, surface reflection generator, and 1-click Tailwind export',
    category: 'CSS & UI Studio',
    date: 'Day 4',
    difficulty: 'Beginner',
    tags: ['CSS', 'Tailwind', 'Backdrop-Filter', 'Design Tokens'],
    complexity: {
      time: 'O(1)',
      space: 'O(1)',
    },
    keyTakeaway:
      'Hardware-accelerated CSS backdrop-filter works best when pairing translucent borders with soft ambient drop-shadows.',
    description:
      'An interactive design studio to configure backdrop blur, surface opacities, border highlights, and color tints over dynamic vibrant gradients with instant CSS/Tailwind code export.',
    component: GlassmorphismStudio,
    codeSnippet: `/* Glassmorphism CSS Formula */
background: rgba(255, 255, 255, 0.25);
backdrop-filter: blur(16px);
-webkit-backdrop-filter: blur(16px);
border: 1px solid rgba(255, 255, 255, 0.3);
box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);`,
  },
  {
    day: 5,
    id: 'day-05-cron-explainer',
    title: 'Cron Expression Parser & Humanizer',
    tagline: 'Translates 5-part crontab syntax into clear conversational English',
    category: 'Utility',
    date: 'Day 5',
    difficulty: 'Intermediate',
    tags: ['Cron', 'DevOps', 'Time', 'Automation'],
    complexity: {
      time: 'O(1)',
      space: 'O(1)',
    },
    keyTakeaway:
      'Crontab field semantics: minute (0-59), hour (0-23), day-of-month (1-31), month (1-12), day-of-week (0-6).',
    description:
      'Parses cron expressions into readable English sentences with breakdown cards for each time part and quick presets for common scheduling patterns.',
    component: CronExplainer,
    codeSnippet: `// Parse cron segment values
const [min, hour, dom, mon, dow] = cron.trim().split(/\\s+/);
if (min.startsWith('*/')) {
  const step = min.replace('*/', '');
  summary += 'every ' + step + ' minutes';
}`,
  },
  {
    day: 6,
    id: 'day-06-markdown-studio',
    title: 'Markdown Live Studio & Reading Metrics',
    tagline: 'Dual-pane live markdown editor with word count, character count, and read time',
    category: 'Web API & Parsers',
    date: 'Day 6',
    difficulty: 'Intermediate',
    tags: ['Markdown', 'Parser', 'Text Editor', 'Metrics'],
    complexity: {
      time: 'O(N) regex parse',
      space: 'O(N) HTML string',
    },
    keyTakeaway:
      'Regex-based markdown tokenizers provide snappy single-component previews without heavy external dependencies.',
    description:
      'A dual-pane markdown live editor featuring live HTML compilation, word and character statistics, estimated reading time, and one-click raw markdown copy.',
    component: MarkdownStudio,
    codeSnippet: `// Words and reading time calculation
const words = text.trim() ? text.trim().split(/\\s+/).length : 0;
const readTimeMinutes = Math.max(1, Math.ceil(words / 200));`,
  },
  {
    day: 7,
    id: 'day-07-url-slugifier-meta-tag-generator',
    title: 'URL Slugifier & Meta Tag Generator',
    tagline: 'Daily engineering challenge and interactive utility for Day 7',
    category: 'Utility',
    date: 'Day 7',
    difficulty: 'Intermediate',
    tags: ['Day7', 'Utility'],
    complexity: {
      time: 'O(1)',
      space: 'O(1)',
    },
    keyTakeaway: 'Built Day 7 milestone demonstrating modular architecture and clean state handling.',
    description: 'Daily engineering challenge and interactive utility for Day 7',
    component: Day07Tool,
    codeSnippet: `// Day 7: URL Slugifier & Meta Tag Generator implementation\nexport const Day07Tool = () => { ... };`,
  },
  {
    day: 8,
    id: 'day-08-base64-file-image-studio',
    title: 'Base64 File & Image Studio',
    tagline: 'Drag-and-drop file encoder, image previewer, and Base64-to-binary decoder',
    category: 'Utility',
    date: 'Day 8',
    difficulty: 'Intermediate',
    tags: ['Base64', 'FileReader', 'Blob', 'RFC 4648', 'Assets'],
    complexity: {
      time: 'O(N) file streaming',
      space: 'O(N) 33% expanded buffer',
    },
    keyTakeaway: 'Base64 encodes 3 binary bytes into 4 ASCII characters, resulting in an exact 33.3% payload size expansion.',
    description: 'An interactive dual-mode file and image studio to encode media to Data URIs, compute file size tax, and decode Base64 back into viewable files.',
    component: Day08Tool,
    codeSnippet: `// File to Base64 Data URI via FileReader API
const reader = new FileReader();
reader.onload = (e) => {
  const dataUri = e.target?.result as string;
  setDataUri(dataUri);
};
reader.readAsDataURL(file);`,
  },
  {
    day: 9,
    id: 'day-09-binary-search-tree-visualizer',
    title: 'Binary Search Tree Visualizer',
    tagline: 'Interactive BST node insertion, search path highlighter, and traversals',
    category: 'Algorithm Visualizer',
    date: 'Day 9',
    difficulty: 'Intermediate',
    tags: ['BST', 'Trees', 'Recursion', 'Data Structures', 'Traversals'],
    complexity: {
      time: 'O(log N) average, O(N) worst',
      space: 'O(H) recursion stack height',
    },
    keyTakeaway: 'In-order traversal (Left -> Root -> Right) on a valid BST always produces values in monotonically ascending sorted order.',
    description: 'An interactive SVG tree visualizer supporting dynamic node insertion, recursive path search, depth calculations, and in-order / pre-order / post-order traversals.',
    component: Day09Tool,
    codeSnippet: `// BST Insertion Algorithm
const insertNode = (current: TreeNode | null, val: number): TreeNode => {
  if (!current) return { val, left: null, right: null };
  if (val < current.val) current.left = insertNode(current.left, val);
  else if (val > current.val) current.right = insertNode(current.right, val);
  return current;
};`,
  },
  {
    day: 10,
    id: 'day-10-password-entropy-security-studio',
    title: 'Password Entropy & Security Studio',
    tagline: 'Shannon entropy analyzer, GPU brute-force crack time estimator, and CSPRNG generator',
    category: 'Security & Auth',
    date: 'Day 10',
    difficulty: 'Intermediate',
    tags: ['Entropy', 'Security', 'Cryptography', 'CSPRNG', 'BruteForce'],
    complexity: {
      time: 'O(N) character scan',
      space: 'O(1) bit metrics',
    },
    keyTakeaway: 'Password entropy scales logarithmically with character pool size: E = L * log2(R). Increasing length exponentially outperforms adding symbols.',
    description: 'An interactive security auditor that computes Shannon entropy bits, evaluates offline GPU hash cracking exhaustion times, and provides a CSPRNG cryptographically secure password generator.',
    component: Day10Tool,
    codeSnippet: `// Shannon Entropy Formula: E = L * log2(R)
const poolSize = (hasLower ? 26 : 0) + (hasUpper ? 26 : 0) + (hasNum ? 10 : 0) + (hasSym ? 33 : 0);
const entropy = +(length * Math.log2(poolSize || 1)).toFixed(1);`,
  },
  {
    day: 11,
    id: 'day-11-wcag-contrast-color-harmony-studio',
    title: 'WCAG Contrast & Color Harmony Studio',
    tagline: 'WCAG 2.1 contrast ratio calculator, AA/AAA compliance auditor, and color harmony generator',
    category: 'CSS & UI Studio',
    date: 'Day 11',
    difficulty: 'Intermediate',
    tags: ['Accessibility', 'WCAG', 'ColorTheory', 'Contrast', 'CSS', 'UI'],
    complexity: {
      time: 'O(1) relative luminance math',
      space: 'O(1) color tokens',
    },
    keyTakeaway: 'WCAG 2.1 relative luminance accounts for human eye spectral sensitivity (Green 71.5%, Red 21.3%, Blue 7.2%). Normal text requires at least 4.5:1 for AA.',
    description: 'An interactive design accessibility studio that evaluates contrast ratios against WCAG 2.1 AA/AAA guidelines, previews accessible live UI typography, and generates harmonic palettes.',
    component: Day11Tool,
    codeSnippet: `// Relative Luminance & WCAG Contrast Formula
const lum = 0.2126 * r_s + 0.7152 * g_s + 0.0722 * b_s;
const contrastRatio = (Math.max(lum1, lum2) + 0.05) / (Math.min(lum1, lum2) + 0.05);`,
  },
  {
    day: 12,
    id: 'day-12-uuid-v4-nanoid-generator',
    title: 'UUID v4, NanoID & ULID Generator',
    tagline: 'CSPRNG unique identifier generator with collision probability analysis and bulk export',
    category: 'Utility',
    date: 'Day 12',
    difficulty: 'Intermediate',
    tags: ['UUID', 'NanoID', 'ULID', 'CSPRNG', 'Cryptography', 'DatabaseKeys'],
    complexity: {
      time: 'O(N) batch size',
      space: 'O(N) identifier array',
    },
    keyTakeaway: 'ULIDs combine a 48-bit millisecond timestamp with 80 bits of cryptographic randomness to preserve B-tree index locality while avoiding collision.',
    description: 'A multi-format identifier studio supporting RFC 4122 UUID v4, compact URL-safe NanoID, and timestamp-sortable ULID with entropy metrics and one-click export.',
    component: Day12Tool,
    codeSnippet: `// Cryptographically Secure UUID v4 Generator
const bytes = new Uint8Array(16);
window.crypto.getRandomValues(bytes);
bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10xx`,
  },
  {
    day: 13,
    id: 'day-13-bfs-dijkstra-pathfinding-visualizer',
    title: 'BFS & Dijkstra Pathfinding Visualizer',
    tagline: 'Interactive 2D obstacle grid with live wavefront expansion and shortest path backtracking',
    category: 'Algorithm Visualizer',
    date: 'Day 13',
    difficulty: 'Advanced',
    tags: ['Graph', 'BFS', 'Dijkstra', 'Pathfinding', 'Grid', 'Algorithms'],
    complexity: {
      time: 'O(V + E) = O(R * C)',
      space: 'O(V) queue and parent map',
    },
    keyTakeaway: 'Breadth-First Search (BFS) is mathematically guaranteed to find the shortest path on unweighted graphs because it explores all nodes level-by-level.',
    description: 'An interactive 2D graph pathfinding laboratory. Draw walls, generate random obstacle mazes, and watch BFS explore the frontier with live backtracking.',
    component: Day13Tool,
    codeSnippet: `// BFS Pathfinding Queue Loop
while (queue.length > 0) {
  const [currR, currC] = queue.shift()!;
  if (currR === targetR && currC === targetC) break;
  for (const [dr, dc] of directions) {
    const nr = currR + dr, nc = currC + dc;
    if (isValid(nr, nc) && !visited.has(\`\${nr},\${nc}\`)) {
      visited.add(\`\${nr},\${nc}\`);
      parentMap.set(\`\${nr},\${nc}\`, \`\${currR},\${currC}\`);
      queue.push([nr, nc]);
    }
  }
}`,
  },
  {
    day: 14,
    id: 'day-14-pomodoro-focus-engine-web-audio-chimes',
    title: 'Pomodoro Focus Engine & Web Audio Chimes',
    tagline: 'Deep work interval timer with circular SVG progress ring and synthesized audio chimes',
    category: 'Utility',
    date: 'Day 14',
    difficulty: 'Beginner',
    tags: ['Pomodoro', 'WebAudio', 'Timers', 'StateManagement', 'Productivity', 'SVG'],
    complexity: {
      time: 'O(1) interval tick',
      space: 'O(1) timer state',
    },
    keyTakeaway: 'The Web Audio API allows generating rich harmonic chord alerts with zero external asset latency via OscillatorNode and GainNode exponential ramps.',
    description: 'An interactive productivity focus engine featuring 25/5/15 minute modes, animated circular SVG stroke dashoffset progress, session tallies, and pure synthesized chimes.',
    component: Day14Tool,
    codeSnippet: `// Web Audio API Synthesized Harmonic Chime
const ctx = new AudioContext();
[523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6 + idx * 0.08);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + idx * 0.08);
});`,
  },
  {
    day: 15,
    id: 'day-15-json-to-typescript-transpiler',
    title: 'JSON to TypeScript Transpiler',
    tagline: 'Recursive AST type inference converting nested JSON payloads into TypeScript interfaces',
    category: 'Web API & Parsers',
    date: 'Day 15',
    difficulty: 'Intermediate',
    tags: ['TypeScript', 'JSON', 'AST', 'Transpiler', 'DevTools', 'Recursion'],
    complexity: {
      time: 'O(N) JSON nodes',
      space: 'O(D) recursion depth + interfaces map',
    },
    keyTakeaway: 'Recursive structural type inference handles nested objects, mixed-type array unions, and identifier sanitization in a single pass.',
    description: 'Paste any raw JSON payload to instantaneously infer nested TypeScript interfaces or type aliases with export, readonly, and .ts file download support.',
    component: Day15Tool,
    codeSnippet: `// Recursive Type Inference
function resolveType(val: unknown, name: string): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) {
    const types = Array.from(new Set(val.map(v => resolveType(v, singularize(name)))));
    return types.length === 1 ? \`\${types[0]}[]\` : \`(\${types.join(' | ')})[]\`;
  }
  if (typeof val === 'object') return buildInterface(val, name);
  return typeof val;
}`,
  },
  {
    day: 16,
    id: 'day-16-web-audio-synthesizer-sequencer',
    title: 'Web Audio Synthesizer & Sequencer',
    tagline: 'Interactive polyphonic keyboard and 8-step tone matrix powered by Web Audio API',
    category: 'Mini Game',
    date: 'Day 16',
    difficulty: 'Intermediate',
    tags: ['WebAudio', 'Synthesizer', 'Oscillator', 'Music', 'Sequencer'],
    complexity: {
      time: 'O(R) per sequencer beat',
      space: 'O(R * S) matrix grid',
    },
    keyTakeaway: 'Combining OscillatorNode waveforms with GainNode attack/decay ramps prevents audio clicking and creates smooth musical synthesis directly in the browser.',
    description: 'Play a full C4–C5 octave via mouse or keyboard (A–K), switch oscillator waveforms (sine, triangle, sawtooth, square), and program an 8-step BPM-controlled tone matrix.',
    component: Day16Tool,
    codeSnippet: `// Web Audio Polyphonic Envelope
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = waveform;
osc.frequency.setValueAtTime(freq, ctx.currentTime);
gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.02);
gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);`,
  },
  {
    day: 17,
    id: 'day-17-sha-256-hmac-checksum-studio',
    title: 'SHA-256 & HMAC Checksum Studio',
    tagline: 'Client-side SubtleCrypto hash calculator, HMAC signer, and file integrity verifier',
    category: 'Security & Auth',
    date: 'Day 17',
    difficulty: 'Intermediate',
    tags: ['SHA256', 'HMAC', 'SubtleCrypto', 'Cryptography', 'Integrity'],
    complexity: {
      time: 'O(N) byte stream',
      space: 'O(1) fixed digest output',
    },
    keyTakeaway: 'window.crypto.subtle executes hardware-accelerated SHA and HMAC operations asynchronously in native browser C++/Rust bindings without exposing secrets.',
    description: 'Hash plaintext or local files locally using SHA-256, SHA-384, SHA-512, or HMAC secret keys with Hex/Base64 formatting and instant checksum comparison.',
    component: Day17Tool,
    codeSnippet: `// Web Crypto Subtle HMAC Signing
const cryptoKey = await window.crypto.subtle.importKey(
  'raw',
  new TextEncoder().encode(secret),
  { name: 'HMAC', hash: 'SHA-256' },
  false,
  ['sign']
);
const signature = await window.crypto.subtle.sign('HMAC', cryptoKey, dataBuffer);`,
  },
  {
    day: 18,
    id: 'day-18-css-keyframe-animation-playground',
    title: 'CSS Keyframe Animation Playground',
    tagline: 'Interactive @keyframes motion studio with cubic-bezier easing and instant CSS export',
    category: 'CSS & UI Studio',
    date: 'Day 18',
    difficulty: 'Beginner',
    tags: ['CSS', 'Keyframes', 'Animation', 'CubicBezier', 'Motion', 'UI'],
    complexity: {
      time: 'O(1) compositor frame',
      space: 'O(1) GPU layer',
    },
    keyTakeaway: 'Animating GPU-composited properties like transform and opacity avoids layout thrashing and keeps animations locked at 60+ FPS.',
    description: 'Preview and customize Smooth Float, Spring Bounce, Neon Pulse, Orbital Spin, Organic Morph, and Alert Shake keyframe animations with live duration, easing, and iteration controls.',
    component: Day18Tool,
    codeSnippet: `@keyframes ddl_float {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  50% { transform: translateY(-18px) rotate(2deg); }
}
.animated-element {
  animation: ddl_float 2.4s ease-in-out infinite;
}`,
  },
  {
    day: 19,
    id: 'day-19-conway-game-of-life-cellular-automata',
    title: "Conway's Game of Life Cellular Automata",
    tagline: 'Toroidal 2D cellular automaton with Glider, Pulsar, and Spaceship presets',
    category: 'Algorithm Visualizer',
    date: 'Day 19',
    difficulty: 'Intermediate',
    tags: ['CellularAutomata', 'Simulation', 'Algorithms', 'Math', 'Grid'],
    complexity: {
      time: 'O(R * C) per generation tick',
      space: 'O(R * C) double-buffered grid',
    },
    keyTakeaway: 'Turing-complete emergent behavior arises from just two local state rules (B3/S23) evaluated synchronously across a 2D toroidal grid.',
    description: 'Interactive simulation of John Conway’s B3/S23 cellular automaton featuring click-and-drag cell painting, single-step debugging, speed control, and classic oscillator/spaceship patterns.',
    component: Day19Tool,
    codeSnippet: `// B3/S23 Synchronous Generation Step (Toroidal Grid)
const neighbors = countMooreNeighbors(grid, r, c);
const nextAlive = alive ? (neighbors === 2 || neighbors === 3) : (neighbors === 3);`,
  },
  {
    day: 20,
    id: 'day-20-http-status-codes-reference-mock-studio',
    title: 'HTTP Status Codes Reference & Mock Studio',
    tagline: 'Searchable RFC 9110 HTTP status explorer with sample cURL requests and mock JSON bodies',
    category: 'Web API & Parsers',
    date: 'Day 20',
    difficulty: 'Beginner',
    tags: ['HTTP', 'REST', 'RFC9110', 'cURL', 'Networking', 'API'],
    complexity: {
      time: 'O(N) filter lookup',
      space: 'O(N) status catalog',
    },
    keyTakeaway: 'Distinguishing 401 Unauthorized (unauthenticated) from 403 Forbidden (authenticated without permission) and 422 Unprocessable Content prevents ambiguous REST API contracts.',
    description: 'Explore 1xx through 5xx HTTP status codes with RFC 9110 references, semantic usage guidelines, 1-click cURL command generation, and realistic mock JSON payloads.',
    component: Day20Tool,
    codeSnippet: `// Filter HTTP Statuses by Class (1xx-5xx) and Keyword
const filtered = HTTP_STATUSES.filter((item) => {
  const matchGroup = groupFilter === 'All' || item.group === groupFilter;
  const matchQuery = !q || String(item.code).includes(q) || item.title.toLowerCase().includes(q);
  return matchGroup && matchQuery;
});`,
  },
  {
    day: 21,
    id: 'day-21-interactive-kanban-board',
    title: 'Interactive Kanban Board',
    tagline: 'HTML5 drag-and-drop task board with priority tags and localStorage persistence',
    category: 'Utility',
    date: 'Day 21',
    difficulty: 'Intermediate',
    tags: ['Kanban', 'DragAndDrop', 'LocalStorage', 'Productivity', 'State'],
    complexity: {
      time: 'O(N) task column move',
      space: 'O(N) persisted task list',
    },
    keyTakeaway: 'Pairing native HTML5 Drag-and-Drop events (onDragStart, onDragOver, onDrop) with accessible directional button controls ensures both desktop and mobile usability.',
    description: 'Manage tasks across To Do, In Progress, and Done columns with priority tags, drag-and-drop reordering, keyboard/button fallback controls, and automatic localStorage persistence.',
    component: Day21Tool,
    codeSnippet: `// HTML5 Drag & Drop Column Drop Handler
onDrop={(e) => {
  e.preventDefault();
  if (draggedTaskId) moveTask(draggedTaskId, col.id);
  setDraggedTaskId(null);
  setDragOverCol(null);
}}`,
  },
  {
    day: 22,
    id: 'day-22-sudoku-solver-generator-backtracking',
    title: 'Sudoku Solver & Generator (Backtracking)',
    tagline: 'Visual backtracking 9x9 Sudoku generator, interactive solver, and MRV heuristic tracer',
    category: 'Algorithm Visualizer',
    date: 'Day 22',
    difficulty: 'Advanced',
    tags: ['Recursion', 'Backtracking', 'MRVHeuristic', 'Sudoku', 'Algorithms', 'Puzzles'],
    complexity: {
      time: 'O(9^M) worst, drastically pruned via MRV',
      space: 'O(M) recursion stack depth (M <= 81)',
    },
    keyTakeaway:
      'Choosing the most constrained empty cell first (Minimum Remaining Values heuristic) collapses the backtracking search tree by orders of magnitude compared to naive row-major scanning.',
    description:
      'Generate uniquely solvable 9x9 Sudoku puzzles across Easy, Medium, and Hard tiers, edit or input custom boards with real-time conflict detection, and visualize recursive branch-and-prune solving step-by-step.',
    component: Day22Tool,
    codeSnippet: `// MRV Backtracking Solver Loop
const next = findNextMrvCell(grid);
if (!next) return true;
for (const num of next.candidates) {
  grid[next.r][next.c] = num;
  if (solve(grid)) return true;
  grid[next.r][next.c] = 0; // Backtrack
}`,
  },
  {
    day: 23,
    id: 'day-23-svg-path-morphing-wave-generator',
    title: 'SVG Path Morphing & Wave Generator',
    tagline: 'Catmull-Rom cubic Bezier wave generator with real-time SVG path morphing and React/CSS export',
    category: 'CSS & UI Studio',
    date: 'Day 23',
    difficulty: 'Intermediate',
    tags: ['SVG', 'BezierCurves', 'CatmullRom', 'Morphing', 'Waves', 'CSS'],
    complexity: {
      time: 'O(L * P) per animation frame',
      space: 'O(L * P) anchor coordinates',
    },
    keyTakeaway:
      'Smooth SVG path morphing requires identical command structures and anchor counts across keyframes; converting uniform Catmull-Rom control points into cubic Beziers keeps every morph transition artifact-free.',
    description:
      'Design multi-layered smooth, organic, peaked, or stepped SVG wave section dividers with live anchor overlays, real-time A↔B path morphing interpolation, SMIL animation embedding, and 1-click SVG/React/CSS export.',
    component: Day23Tool,
    codeSnippet: `// Catmull-Rom to Cubic Bezier SVG Path Conversion
for (let i = 0; i < points.length - 1; i++) {
  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i], p2 = points[i + 1];
  const p3 = points[Math.min(points.length - 1, i + 2)];
  const cp1x = p1.x + (p2.x - p0.x) / 6;
  const cp1y = p1.y + (p2.y - p0.y) / 6;
  const cp2x = p2.x - (p3.x - p1.x) / 6;
  const cp2y = p2.y - (p3.y - p1.y) / 6;
  d += \` C \${cp1x} \${cp1y}, \${cp2x} \${cp2y}, \${p2.x} \${p2.y}\`;
}`,
  },
  {
    day: 24,
    id: 'day-24-qr-code-generator-styling-studio',
    title: 'QR Code Generator & Styling Studio',
    tagline: 'Pure TypeScript ISO/IEC 18004 QR encoder with Reed-Solomon ECC, SVG styling, and logo embedding',
    category: 'Utility',
    date: 'Day 24',
    difficulty: 'Intermediate',
    tags: ['QRCode', 'ReedSolomon', 'GF256', 'SVG', 'Canvas', 'Encoding'],
    complexity: {
      time: 'O(N^2) matrix masking & penalty scoring',
      space: 'O(N^2) module grid',
    },
    keyTakeaway:
      'QR codes survive center logo occlusion thanks to Reed-Solomon error correction over GF(256) and interleaved codewords; choosing the lowest-penalty mask prevents scanner-confusing finder-like patterns.',
    description:
      'Generate custom QR codes for URLs, Wi-Fi networks, vCard contacts, and emails using a zero-dependency ISO/IEC 18004 encoder with module shape geometry, gradient colors, center logo embedding, anatomy inspection, and 1024px PNG/SVG export.',
    component: Day24Tool,
    codeSnippet: `// GF(256) Reed-Solomon Error Correction Remainder
function rsComputeEcc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const buf = [...data, ...new Array(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const factor = buf[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return buf.slice(data.length);
}`,
  },
  {
    day: 25,
    id: 'day-25-websockets-realtime-echo-client',
    title: 'WebSockets Realtime Echo Client',
    tagline: 'Live wss:// & loopback WebSocket debugger with RTT ping sparkline and frame log inspector',
    category: 'Web API & Parsers',
    date: 'Day 25',
    difficulty: 'Intermediate',
    tags: ['WebSockets', 'Realtime', 'Networking', 'Latency', 'Ping', 'RFC6455'],
    complexity: {
      time: 'O(1) per WebSocket frame event',
      space: 'O(M) bounded frame log (last 200)',
    },
    keyTakeaway:
      'Because browser WebSocket APIs do not expose low-level RFC 6455 PING/PONG control frames, application-level correlated echo probes with performance.now() timestamps provide sub-millisecond RTT and jitter telemetry.',
    description:
      'Connect to public wss:// echo servers or a built-in local loopback simulator, compose validated JSON/text payloads, run manual or 2s auto-ping RTT probes with an SVG latency sparkline, and filter or export TX/RX/SYS frames.',
    component: Day25Tool,
    codeSnippet: `// Correlated Application-Level WebSocket RTT Ping Probe
const pingKey = \`__DDL_PING__:\${probeId}\`;
pendingPings.set(pingKey, performance.now());
socket.send(\`\${pingKey}:\${new Date().toISOString()}\`);

socket.onmessage = ({ data }) => {
  const start = pendingPings.get(extractKey(data));
  if (start !== undefined) {
    const rttMs = +(performance.now() - start).toFixed(1);
    recordLatencySample(rttMs);
  }
};`,
  },
  {
    day: 26,
    id: 'day-26-semantic-diff-json-patch-studio',
    title: 'Semantic Diff & JSON Patch Studio',
    tagline: 'LCS line/inline token diff viewer and recursive structural JSON diff with RFC 6902 patch export',
    category: 'Utility',
    date: 'Day 26',
    difficulty: 'Intermediate',
    tags: ['Diff', 'LCS', 'JSONPatch', 'RFC6902', 'Algorithms', 'DevTools'],
    complexity: {
      time: 'O(M * N) LCS line diff, O(K) JSON tree walk',
      space: 'O(M * N) DP table',
    },
    keyTakeaway:
      'Longest Common Subsequence (LCS) dynamic programming aligns unchanged lines before pairing contiguous removals and additions for inline token-level diffing, while RFC 6902 JSON Patch encodes structural mutations using escaped JSON Pointers (~0, ~1).',
    description:
      'Compare text/code in split or unified view with inline token highlights, or perform recursive structural JSON diffing with key-sorting, path inspection, and 1-click RFC 6902 JSON Patch / .diff export.',
    component: Day26Tool,
    codeSnippet: `// RFC 6902 JSON Pointer Escaping & Recursive Diff
function escapePointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\\//g, '~1');
}`,
  },
  {
    day: 27,
    id: 'day-27-css-grid-bento-layout-studio',
    title: 'CSS Grid & Bento Layout Studio',
    tagline: 'Drag-to-paint grid-template-areas designer with live responsive preview and CSS/Tailwind export',
    category: 'CSS & UI Studio',
    date: 'Day 27',
    difficulty: 'Intermediate',
    tags: ['CSSGrid', 'Bento', 'Layout', 'Tailwind', 'DesignTokens', 'UI'],
    complexity: {
      time: 'O(R * C) area matrix compilation',
      space: 'O(R * C) grid slot lookup',
    },
    keyTakeaway:
      'CSS grid-template-areas requires every named region to form a contiguous, non-overlapping rectangle; enforcing rectangular bounds during drag-painting guarantees valid template matrices on every edit.',
    description:
      'Design complex SaaS dashboards, Bento grids, and Holy Grail layouts by dragging cells to paint named grid areas, customizing fr/px/minmax track sizes, previewing across desktop/tablet/mobile viewports, and exporting clean CSS+HTML or Tailwind markup.',
    component: Day27Tool,
    codeSnippet: `// Compile non-overlapping rectangular areas into grid-template-areas
const matrix = rows.map((_, r) =>
  '"' + cols.map((__, c) => cellToArea.get(\`\${r},\${c}\`)?.name ?? '.').join(' ') + '"'
);`,
  },
  {
    day: 28,
    id: 'day-28-csp-builder-security-header-auditor',
    title: 'CSP Builder & Security Header Auditor',
    tagline: 'Interactive Content-Security-Policy directive builder, header parser, and XSS posture auditor',
    category: 'Security & Auth',
    date: 'Day 28',
    difficulty: 'Intermediate',
    tags: ['CSP', 'Security', 'XSS', 'Headers', 'Clickjacking', 'AppSec'],
    complexity: {
      time: 'O(D + T) directive & token scan',
      space: 'O(D + T) policy map',
    },
    keyTakeaway:
      "Pairing default-src 'none' with object-src 'none', frame-ancestors, and base-uri while avoiding 'unsafe-inline' and 'unsafe-eval' in script-src eliminates the primary XSS and clickjacking bypass vectors.",
    description:
      'Build or paste-to-parse Content-Security-Policy headers, toggle source tokens or custom origins/nonces, audit security posture with a 0–100 score, and export for HTTP headers, <meta>, Nginx, Express Helmet, or Cloudflare _headers.',
    component: Day28Tool,
    codeSnippet: `// Serialize active CSP directives into a valid header string
const csp = DIRECTIVE_CATALOG
  .filter((d) => policy[d.key] !== undefined)
  .map((d) => (d.valueless ? d.key : \`\${d.key} \${policy[d.key]!.join(' ')}\`))
  .join('; ');`,
  },
  {
    day: 29,
    id: 'day-29-rate-limiter-token-bucket-simulator',
    title: 'Rate Limiter & Token Bucket Simulator',
    tagline: 'Interactive Token Bucket, Leaky Bucket, Fixed Window, and Sliding Window Log traffic simulator',
    category: 'Algorithm Visualizer',
    date: 'Day 29',
    difficulty: 'Intermediate',
    tags: ['RateLimiting', 'TokenBucket', 'Algorithms', 'DistributedSystems', 'Redis'],
    complexity: {
      time: 'O(1) Bucket/Fixed, O(N) Sliding Log',
      space: 'O(1) Bucket/Fixed, O(N) Sliding Log',
    },
    keyTakeaway:
      'Token Bucket allows controlled traffic bursts up to capacity C while enforcing an average rate R, whereas Leaky Bucket smooths outflow at a strict constant rate and Sliding Window Log eliminates Fixed Window boundary spikes.',
    description:
      'Simulate and compare four classic API rate-limiting algorithms in real time with configurable burst capacity, refill/drain rates, manual or DDoS-style auto traffic injection, HTTP 200/429 telemetry, and TypeScript or Redis Lua code export.',
    component: Day29Tool,
    codeSnippet: `// Token Bucket allow() check with continuous elapsed-time refill
const elapsed = (now - this.lastRefill) / 1000;
this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerSec);
this.lastRefill = now;
if (this.tokens < 1) return false;
this.tokens -= 1;`,
  },
  {
    day: 30,
    id: 'day-30-lru-lfu-cache-eviction-visualizer',
    title: 'LRU & LFU Cache Eviction Visualizer',
    tagline: 'Interactive HashMap + Doubly Linked List / Frequency-Bucket cache simulator comparing LRU, LFU, and FIFO',
    category: 'Algorithm Visualizer',
    date: 'Day 30',
    difficulty: 'Intermediate',
    tags: ['Cache', 'LRU', 'LFU', 'FIFO', 'DoublyLinkedList', 'HashMap', 'Systems'],
    complexity: {
      time: 'O(1) get / put',
      space: 'O(C) capacity slots',
    },
    keyTakeaway:
      'Pairing an O(1) HashMap with a Doubly Linked List (LRU) or Frequency-Bucketed Linked Sets (LFU) delivers constant-time lookups and evictions, while workload shape determines whether recency or frequency wins.',
    description:
      'Explore how LRU, LFU, and FIFO cache eviction policies manage memory slots in real time with live HashMap indexes, Doubly Linked List / minFreq bucket diagrams, Zipfian vs Working-Set-Shift trace playback, shadow hit-rate benchmarks, and O(1) TypeScript code export.',
    component: Day30Tool,
    codeSnippet: `// O(1) LRU Cache get() promotion via Map insertion order
get(key: K): V | undefined {
  if (!this.map.has(key)) return undefined;
  const val = this.map.get(key)!;
  this.map.delete(key);
  this.map.set(key, val); // Move to MRU tail
  return val;
}`,
  },
  {
    day: 31,
    id: 'day-31-jsonpath-query-payload-explorer',
    title: 'JSONPath Query & Payload Explorer',
    tagline: 'Interactive RFC 9535 JSONPath evaluator with AST pipeline tracing, filter predicates, and clickable JSON tree',
    category: 'Web API & Parsers',
    date: 'Day 31',
    difficulty: 'Intermediate',
    tags: ['JSONPath', 'RFC9535', 'JSON', 'AST', 'Parser', 'DevTools'],
    complexity: {
      time: 'O(N * S) tree nodes by AST stages',
      space: 'O(N + M) AST & matched node paths',
    },
    keyTakeaway:
      'Separating JSONPath parsing into a typed AST stage pipeline lets you trace how each selector (child, recursive descent, slice, union, or filter predicate) transforms the working node set and emits RFC 9535 normalized paths.',
    description:
      'Evaluate JSONPath expressions in real time against nested API payloads with an interactive AST stage pipeline, clickable JSON tree path generator, recursive descent (..), array slices, negative indices, regex filters (=~), and normalized path export.',
    component: Day31Tool,
    codeSnippet: `// Evaluate JSONPath AST stages with RFC 9535 normalized paths
const result = evaluateJsonPath(payload, "$.store.book[?(@.price < 13 && @.inStock)].title");
// result.stages -> [{ raw: '$', outputCount: 1 }, ..., { raw: '.title', outputCount: 2 }]`,
  },
  {
    day: 32,
    id: 'day-32-cidr-ipv4-subnet-calculator',
    title: 'CIDR & IPv4 Subnet Calculator',
    tagline: 'Interactive 32-bit IPv4 CIDR analyzer, binary bitmask visualizer, VLSM subnet splitter, and containment checker',
    category: 'Utility',
    date: 'Day 32',
    difficulty: 'Intermediate',
    tags: ['CIDR', 'IPv4', 'Networking', 'Bitwise', 'Subnetting', 'VLSM', 'DevOps'],
    complexity: {
      time: 'O(1) bitwise mask, O(K) subnet split',
      space: 'O(K) generated subnet blocks',
    },
    keyTakeaway:
      'Unsigned 32-bit bitwise operations (>>> 0) derive network, wildcard, and broadcast boundaries in O(1), while recursive binary halving enables conflict-free VLSM subnet allocation.',
    description:
      'Analyze any IPv4 CIDR or dotted netmask in real time with an interactive 32-bit binary bit-toggle matrix, RFC 1918/3021/6598 scope detection, equal and VLSM subnet splitting, IP/CIDR containment testing, and Terraform/Nginx/Cisco ACL export.',
    component: Day32Tool,
    codeSnippet: `// Unsigned 32-bit CIDR Network & Broadcast Calculation
const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
const network = (ipInt & mask) >>> 0;
const broadcast = (network | (~mask >>> 0)) >>> 0;`,
  },
  {
    day: 33,
    id: 'day-33-trie-autocomplete-engine',
    title: 'Trie & Autocomplete Engine',
    tagline: 'Interactive Prefix Tree visualizer with frequency-ranked autocomplete, Levenshtein fuzzy fallback, and Radix compression telemetry',
    category: 'Data Structure',
    date: 'Day 33',
    difficulty: 'Intermediate',
    tags: ['Trie', 'PrefixTree', 'Autocomplete', 'RadixTree', 'Levenshtein', 'DataStructures'],
    complexity: {
      time: 'O(P + K) prefix lookup & collect',
      space: 'O(N * A) character nodes',
    },
    keyTakeaway:
      'Tries decouple lookup latency from dictionary size by walking O(P) prefix edges instead of scanning N strings, while Radix compression collapses single-child chains to cut pointer overhead.',
    description:
      'Explore how a Prefix Tree (Trie) indexes strings character-by-character with a live interactive SVG graph, real-time prefix path highlighting, frequency-ranked autocomplete, edit-distance fuzzy fallback, Radix Tree compression analysis, and TypeScript class export.',
    component: Day33Tool,
    codeSnippet: `// O(P) Prefix Walk & Ranked Subtree Collection
let curr = this.root;
for (const ch of prefix) {
  const next = curr.children.get(ch);
  if (!next) return [];
  curr = next;
}
// DFS subtree from curr -> sort by frequency descending`,
  },
];
