import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Sparkles,
  Zap,
  Eraser,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Layers,
  GitBranch,
} from 'lucide-react';

type Grid = number[][];
type Difficulty = 'easy' | 'medium' | 'hard';
type SolverStrategy = 'mrv' | 'standard';
type CellAction = 'try' | 'backtrack' | 'solved';

interface TraceStep {
  board: number[]; // flattened 81 cells
  r: number;
  c: number;
  val: number;
  action: CellAction;
  depth: number;
  calls: number;
  backtracks: number;
}

interface TraceResult {
  solvable: boolean;
  hasInitialConflict: boolean;
  steps: TraceStep[];
  finalBoard: Grid | null;
  totalCalls: number;
  totalBacktracks: number;
  capped: boolean;
}

const MAX_TRACE_STEPS = 3500;

const DIFFICULTY_CLUES: Record<Difficulty, { label: string; clues: number }> = {
  easy: { label: 'Easy', clues: 38 },
  medium: { label: 'Medium', clues: 30 },
  hard: { label: 'Hard', clues: 24 },
};

// Famous hard puzzle ("AI Escargot" / classic tricky puzzle) for testing backtracking vs MRV
const PRESET_PUZZLES: Record<string, { label: string; grid: Grid }> = {
  classic: {
    label: 'Classic Puzzle',
    grid: [
      [5, 3, 0, 0, 7, 0, 0, 0, 0],
      [6, 0, 0, 1, 9, 5, 0, 0, 0],
      [0, 9, 8, 0, 0, 0, 0, 6, 0],
      [8, 0, 0, 0, 6, 0, 0, 0, 3],
      [4, 0, 0, 8, 0, 3, 0, 0, 1],
      [7, 0, 0, 0, 2, 0, 0, 0, 6],
      [0, 6, 0, 0, 0, 0, 2, 8, 0],
      [0, 0, 0, 4, 1, 9, 0, 0, 5],
      [0, 0, 0, 0, 8, 0, 0, 7, 9],
    ],
  },
  tricky: {
    label: 'Hard Backtrack',
    grid: [
      [0, 0, 0, 0, 0, 0, 0, 1, 2],
      [0, 0, 0, 0, 3, 5, 0, 0, 0],
      [0, 0, 1, 0, 0, 0, 7, 0, 0],
      [7, 0, 0, 0, 0, 0, 3, 0, 0],
      [0, 0, 0, 8, 0, 4, 0, 0, 0],
      [0, 0, 5, 0, 0, 0, 0, 0, 6],
      [0, 0, 6, 0, 0, 0, 4, 0, 0],
      [0, 0, 0, 2, 9, 0, 0, 0, 0],
      [4, 8, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  empty: {
    label: 'Blank Grid',
    grid: Array.from({ length: 9 }, () => Array(9).fill(0)),
  },
};

function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row]);
}

function flattenGrid(grid: Grid): number[] {
  const flat: number[] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      flat.push(grid[r][c]);
    }
  }
  return flat;
}

function unflattenGrid(flat: number[]): Grid {
  const grid: Grid = [];
  for (let r = 0; r < 9; r++) {
    grid.push(flat.slice(r * 9, r * 9 + 9));
  }
  return grid;
}

function isValidPlacement(grid: Grid, row: number, col: number, num: number): boolean {
  for (let i = 0; i < 9; i++) {
    if (i !== col && grid[row][i] === num) return false;
    if (i !== row && grid[i][col] === num) return false;
  }
  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if ((r !== row || c !== col) && grid[r][c] === num) return false;
    }
  }
  return true;
}

function getCandidates(grid: Grid, row: number, col: number): number[] {
  const used = new Set<number>();
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] !== 0) used.add(grid[row][i]);
    if (grid[i][col] !== 0) used.add(grid[i][col]);
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (grid[r][c] !== 0) used.add(grid[r][c]);
    }
  }
  const candidates: number[] = [];
  for (let n = 1; n <= 9; n++) {
    if (!used.has(n)) candidates.push(n);
  }
  return candidates;
}

function findConflicts(grid: Grid): Set<string> {
  const conflicts = new Set<string>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = grid[r][c];
      if (val !== 0 && !isValidPlacement(grid, r, c, val)) {
        conflicts.add(`${r}-${c}`);
      }
    }
  }
  return conflicts;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function findNextMrvCell(grid: Grid): { r: number; c: number; candidates: number[] } | null {
  let best: { r: number; c: number; candidates: number[] } | null = null;
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        const candidates = getCandidates(grid, r, c);
        if (!best || candidates.length < best.candidates.length) {
          best = { r, c, candidates };
          if (candidates.length <= 1) return best;
        }
      }
    }
  }
  return best;
}

function solveFastMrv(grid: Grid): boolean {
  const next = findNextMrvCell(grid);
  if (!next) return true;
  if (next.candidates.length === 0) return false;

  for (const num of next.candidates) {
    grid[next.r][next.c] = num;
    if (solveFastMrv(grid)) return true;
    grid[next.r][next.c] = 0;
  }
  return false;
}

function countSolutions(grid: Grid, limit = 2): number {
  const next = findNextMrvCell(grid);
  if (!next) return 1;
  if (next.candidates.length === 0) return 0;

  let count = 0;
  for (const num of next.candidates) {
    grid[next.r][next.c] = num;
    count += countSolutions(grid, limit - count);
    grid[next.r][next.c] = 0;
    if (count >= limit) break;
  }
  return count;
}

function generateSudoku(difficulty: Difficulty): { puzzle: Grid; solution: Grid } {
  const grid: Grid = Array.from({ length: 9 }, () => Array(9).fill(0));

  // Seed the 3 independent diagonal 3x3 boxes randomly
  for (let box = 0; box < 9; box += 3) {
    const nums = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let idx = 0;
    for (let r = box; r < box + 3; r++) {
      for (let c = box; c < box + 3; c++) {
        grid[r][c] = nums[idx++];
      }
    }
  }

  // Complete full valid grid using randomized backtracking
  const fillRandom = (): boolean => {
    const next = findNextMrvCell(grid);
    if (!next) return true;
    if (next.candidates.length === 0) return false;

    for (const num of shuffleArray(next.candidates)) {
      grid[next.r][next.c] = num;
      if (fillRandom()) return true;
      grid[next.r][next.c] = 0;
    }
    return false;
  };

  fillRandom();
  const solution = cloneGrid(grid);

  // Remove clues while preserving unique solvability
  const targetClues = DIFFICULTY_CLUES[difficulty].clues;
  let remainingClues = 81;
  const positions = shuffleArray(
    Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9] as [number, number])
  );

  for (const [r, c] of positions) {
    if (remainingClues <= targetClues) break;
    const backup = grid[r][c];
    grid[r][c] = 0;
    if (countSolutions(cloneGrid(grid), 2) !== 1) {
      grid[r][c] = backup;
    } else {
      remainingClues--;
    }
  }

  return { puzzle: grid, solution };
}

function computeBacktrackTrace(initialGrid: Grid, strategy: SolverStrategy): TraceResult {
  const conflicts = findConflicts(initialGrid);
  if (conflicts.size > 0) {
    return {
      solvable: false,
      hasInitialConflict: true,
      steps: [],
      finalBoard: null,
      totalCalls: 0,
      totalBacktracks: 0,
      capped: false,
    };
  }

  const work = cloneGrid(initialGrid);
  const steps: TraceStep[] = [];
  let calls = 0;
  let backtracks = 0;
  let capped = false;

  const findNextRowMajor = (): { r: number; c: number; candidates: number[] } | null => {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (work[r][c] === 0) {
          return { r, c, candidates: getCandidates(work, r, c) };
        }
      }
    }
    return null;
  };

  const pushStep = (r: number, c: number, val: number, action: CellAction, depth: number) => {
    if (steps.length < MAX_TRACE_STEPS) {
      steps.push({
        board: flattenGrid(work),
        r,
        c,
        val,
        action,
        depth,
        calls,
        backtracks,
      });
    } else {
      capped = true;
    }
  };

  const solve = (depth: number): boolean => {
    calls++;
    const next = strategy === 'mrv' ? findNextMrvCell(work) : findNextRowMajor();
    if (!next) {
      return true;
    }

    const { r, c, candidates } = next;
    if (candidates.length === 0) {
      backtracks++;
      pushStep(r, c, 0, 'backtrack', depth);
      return false;
    }

    for (const num of candidates) {
      work[r][c] = num;
      pushStep(r, c, num, 'try', depth);

      if (solve(depth + 1)) {
        return true;
      }

      work[r][c] = 0;
      backtracks++;
      pushStep(r, c, num, 'backtrack', depth);
    }

    return false;
  };

  const solved = solve(1);
  if (solved) {
    steps.push({
      board: flattenGrid(work),
      r: -1,
      c: -1,
      val: 0,
      action: 'solved',
      depth: 0,
      calls,
      backtracks,
    });
  }

  return {
    solvable: solved,
    hasInitialConflict: false,
    steps,
    finalBoard: solved ? cloneGrid(work) : null,
    totalCalls: calls,
    totalBacktracks: backtracks,
    capped,
  };
}

export const Day22Tool: React.FC = () => {
  const [givenGrid, setGivenGrid] = useState<Grid>(() => cloneGrid(PRESET_PUZZLES.classic.grid));
  const [board, setBoard] = useState<Grid>(() => cloneGrid(PRESET_PUZZLES.classic.grid));
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [strategy, setStrategy] = useState<SolverStrategy>('mrv');
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>([0, 2]);

  // Visualization state
  const [trace, setTrace] = useState<TraceResult | null>(null);
  const [stepIndex, setStepIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(35);
  const [statusMessage, setStatusMessage] = useState<string>('Ready. Enter digits or run Backtracking Solver.');

  const gridRef = useRef<HTMLDivElement | null>(null);

  const conflicts = useMemo(() => findConflicts(board), [board]);

  const filledCount = useMemo(
    () => board.reduce((acc, row) => acc + row.filter((v) => v !== 0).length, 0),
    [board]
  );

  const isBoardCompleteAndValid = filledCount === 81 && conflicts.size === 0;

  const activeStep: TraceStep | null =
    trace && stepIndex >= 0 && stepIndex < trace.steps.length ? trace.steps[stepIndex] : null;

  const clearTrace = useCallback(() => {
    setIsPlaying(false);
    setTrace(null);
    setStepIndex(-1);
  }, []);

  const loadNewPuzzle = useCallback(
    (diff: Difficulty) => {
      clearTrace();
      const { puzzle } = generateSudoku(diff);
      setDifficulty(diff);
      setGivenGrid(cloneGrid(puzzle));
      setBoard(cloneGrid(puzzle));
      setSelectedCell(null);
      setStatusMessage(`Generated unique ${DIFFICULTY_CLUES[diff].label} puzzle (${DIFFICULTY_CLUES[diff].clues} clues).`);
    },
    [clearTrace]
  );

  const loadPreset = (key: string) => {
    clearTrace();
    const preset = PRESET_PUZZLES[key];
    setGivenGrid(cloneGrid(preset.grid));
    setBoard(cloneGrid(preset.grid));
    setSelectedCell(null);
    setStatusMessage(
      key === 'empty'
        ? 'Blank grid loaded. Click any cell to input a custom Sudoku puzzle.'
        : `Loaded "${preset.label}" preset.`
    );
  };

  const resetUserProgress = () => {
    clearTrace();
    setBoard(cloneGrid(givenGrid));
    setStatusMessage('Reset board back to initial clues.');
  };

  // Playback loop for backtracking visualization
  useEffect(() => {
    if (!isPlaying || !trace) return;
    if (stepIndex >= trace.steps.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      const nextIdx = stepIndex + 1;
      const nextStep = trace.steps[nextIdx];
      setStepIndex(nextIdx);
      setBoard(unflattenGrid(nextStep.board));
      if (nextStep.action === 'solved') {
        setIsPlaying(false);
        setStatusMessage(
          `Solved in ${trace.totalCalls.toLocaleString()} recursive calls (${trace.totalBacktracks.toLocaleString()} backtracks).`
        );
      } else if (nextIdx === trace.steps.length - 1 && !trace.solvable) {
        setIsPlaying(false);
        setStatusMessage('No valid solution exists for this board configuration.');
      }
    }, speedMs);

    return () => clearTimeout(timer);
  }, [isPlaying, trace, stepIndex, speedMs]);

  const startVisualization = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    // Resume if paused mid-trace
    if (trace && stepIndex >= 0 && stepIndex < trace.steps.length - 1) {
      setIsPlaying(true);
      return;
    }

    const computed = computeBacktrackTrace(board, strategy);
    if (computed.hasInitialConflict) {
      setStatusMessage('Resolve highlighted rule conflicts before solving.');
      return;
    }
    if (computed.steps.length === 0) {
      setStatusMessage('Board is already complete!');
      return;
    }

    setTrace(computed);
    setStepIndex(0);
    setBoard(unflattenGrid(computed.steps[0].board));
    setIsPlaying(true);
    setStatusMessage(
      `Visualizing ${strategy === 'mrv' ? 'MRV Heuristic' : 'Row-Major'} backtracking...`
    );
  };

  const stepForward = () => {
    setIsPlaying(false);
    let currentTrace = trace;
    if (!currentTrace) {
      currentTrace = computeBacktrackTrace(board, strategy);
      if (currentTrace.hasInitialConflict) {
        setStatusMessage('Resolve highlighted rule conflicts before stepping.');
        return;
      }
      if (currentTrace.steps.length === 0) {
        setStatusMessage('Board is already complete!');
        return;
      }
      setTrace(currentTrace);
      setStepIndex(0);
      setBoard(unflattenGrid(currentTrace.steps[0].board));
      return;
    }

    if (stepIndex < currentTrace.steps.length - 1) {
      const nextIdx = stepIndex + 1;
      const nextStep = currentTrace.steps[nextIdx];
      setStepIndex(nextIdx);
      setBoard(unflattenGrid(nextStep.board));
      if (nextStep.action === 'solved') {
        setStatusMessage(
          `Solved in ${currentTrace.totalCalls.toLocaleString()} calls (${currentTrace.totalBacktracks.toLocaleString()} backtracks).`
        );
      }
    }
  };

  const solveInstantly = () => {
    clearTrace();
    const computed = computeBacktrackTrace(board, 'mrv');
    if (computed.hasInitialConflict) {
      setStatusMessage('Cannot solve: fix highlighted duplicate conflicts first.');
      return;
    }
    if (!computed.solvable || !computed.finalBoard) {
      setStatusMessage('This puzzle configuration has no valid solution.');
      return;
    }
    setBoard(computed.finalBoard);
    setTrace(computed);
    setStepIndex(computed.steps.length - 1);
    setStatusMessage(
      `Instant solve complete! (${computed.totalCalls.toLocaleString()} recursive calls, ${computed.totalBacktracks.toLocaleString()} backtracks)`
    );
  };

  const giveHint = () => {
    if (isPlaying) return;
    if (conflicts.size > 0) {
      setStatusMessage('Clear conflicting cells before requesting a hint.');
      return;
    }
    const work = cloneGrid(board);
    if (!solveFastMrv(work)) {
      setStatusMessage('Current board state is unsolvable — try undoing recent entries.');
      return;
    }

    // Prefer selected empty cell, otherwise pick most constrained empty cell
    let target: [number, number] | null = null;
    if (selectedCell && board[selectedCell[0]][selectedCell[1]] === 0) {
      target = selectedCell;
    } else {
      const mrv = findNextMrvCell(board);
      if (mrv) target = [mrv.r, mrv.c];
    }

    if (!target) {
      setStatusMessage('Board is already filled!');
      return;
    }

    clearTrace();
    const [tr, tc] = target;
    const nextBoard = cloneGrid(board);
    nextBoard[tr][tc] = work[tr][tc];
    setBoard(nextBoard);
    setSelectedCell([tr, tc]);
    setStatusMessage(`Hint placed ${work[tr][tc]} at Row ${tr + 1}, Col ${tc + 1}.`);
  };

  const setCellValue = useCallback(
    (r: number, c: number, val: number) => {
      if (isPlaying) return;
      if (givenGrid[r][c] !== 0) return; // Locked clue
      clearTrace();
      setBoard((prev) => {
        const next = cloneGrid(prev);
        next[r][c] = prev[r][c] === val ? 0 : val;
        return next;
      });
    },
    [givenGrid, isPlaying, clearTrace]
  );

  const lockCurrentAsGiven = () => {
    if (conflicts.size > 0) {
      setStatusMessage('Fix conflicts before locking custom clues.');
      return;
    }
    clearTrace();
    setGivenGrid(cloneGrid(board));
    setStatusMessage('Locked current digits as fixed clues.');
  };

  // Keyboard support for selected cell
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedCell || isPlaying) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) return;

      const [r, c] = selectedCell;
      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        setCellValue(r, c, parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        if (givenGrid[r][c] === 0) {
          clearTrace();
          setBoard((prev) => {
            const next = cloneGrid(prev);
            next[r][c] = 0;
            return next;
          });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCell([(r + 8) % 9, c]);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCell([(r + 1) % 9, c]);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedCell([r, (c + 8) % 9]);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedCell([r, (c + 1) % 9]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCell, isPlaying, givenGrid, setCellValue, clearTrace]);

  const recentLogs = useMemo(() => {
    if (!trace || stepIndex < 0) return [];
    const start = Math.max(0, stepIndex - 5);
    return trace.steps.slice(start, stepIndex + 1).reverse();
  }, [trace, stepIndex]);

  const selectedValue = selectedCell ? board[selectedCell[0]][selectedCell[1]] : 0;

  return (
    <div className="space-y-5 select-none">
      {/* Top Controls Bar: Generator & Strategy */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Generate:
          </span>
          {(['easy', 'medium', 'hard'] as Difficulty[]).map((diff) => (
            <button
              key={diff}
              onClick={() => loadNewPuzzle(diff)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                difficulty === diff
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700/60'
              }`}
            >
              {DIFFICULTY_CLUES[diff].label}
            </button>
          ))}

          <div className="h-4 w-[1px] bg-slate-700 mx-1 hidden sm:block" />

          {Object.entries(PRESET_PUZZLES).map(([key, p]) => (
            <button
              key={key}
              onClick={() => loadPreset(key)}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Algorithm Strategy Selector */}
        <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-xl text-xs">
          <GitBranch className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-slate-400">Strategy:</span>
          <button
            onClick={() => {
              clearTrace();
              setStrategy('mrv');
            }}
            className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
              strategy === 'mrv'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Minimum Remaining Values: chooses the cell with fewest valid candidates first"
          >
            MRV Heuristic
          </button>
          <button
            onClick={() => {
              clearTrace();
              setStrategy('standard');
            }}
            className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
              strategy === 'standard'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Standard Row-Major: scans top-left to bottom-right"
          >
            Row-Major
          </button>
        </div>
      </div>

      {/* Solver Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/60 border border-slate-800/80 p-3 rounded-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={startVisualization}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              isPlaying
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : trace && stepIndex >= 0 && stepIndex < trace.steps.length - 1 ? 'Resume' : 'Visualize Solve'}
          </button>

          <button
            onClick={stepForward}
            disabled={isPlaying}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors disabled:opacity-40"
          >
            <StepForward className="w-3.5 h-3.5 text-cyan-400" /> Step
          </button>

          <button
            onClick={solveInstantly}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors"
          >
            <Zap className="w-3.5 h-3.5" /> Instant Solve
          </button>

          <button
            onClick={giveHint}
            disabled={isPlaying}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold transition-colors disabled:opacity-40"
          >
            <Lightbulb className="w-3.5 h-3.5" /> Hint
          </button>

          <button
            onClick={resetUserProgress}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-400 text-xs transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        {/* Speed Slider */}
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>
            Step Delay: <strong className="text-cyan-400 font-mono">{speedMs}ms</strong>
          </span>
          <input
            type="range"
            min="5"
            max="250"
            step="5"
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="w-24 accent-cyan-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Main Content: 9x9 Grid + Telemetry Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 9x9 Sudoku Grid + Number Pad */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-4 bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5">
          <div
            ref={gridRef}
            className="grid grid-cols-9 bg-slate-700 border-2 border-slate-500 rounded-lg overflow-hidden shadow-2xl"
          >
            {board.map((row, r) =>
              row.map((val, c) => {
                const isGiven = givenGrid[r][c] !== 0;
                const isSelected = selectedCell?.[0] === r && selectedCell?.[1] === c;
                const isSamePeer =
                  selectedCell !== null &&
                  (selectedCell[0] === r ||
                    selectedCell[1] === c ||
                    (Math.floor(selectedCell[0] / 3) === Math.floor(r / 3) &&
                      Math.floor(selectedCell[1] / 3) === Math.floor(c / 3)));
                const isSameNumber = selectedValue !== 0 && val === selectedValue && !isSelected;
                const isConflict = conflicts.has(`${r}-${c}`);
                const isActiveStep = activeStep && activeStep.r === r && activeStep.c === c;
                const isBacktracking = isActiveStep && activeStep.action === 'backtrack';
                const isTrying = isActiveStep && activeStep.action === 'try';
                const isSolvedCell = !isGiven && val !== 0 && trace !== null;

                // Thicker 3x3 subgrid borders
                const borderRight =
                  c === 2 || c === 5
                    ? 'border-r-2 border-r-slate-500'
                    : c < 8
                    ? 'border-r border-r-slate-800'
                    : '';
                const borderBottom =
                  r === 2 || r === 5
                    ? 'border-b-2 border-b-slate-500'
                    : r < 8
                    ? 'border-b border-b-slate-800'
                    : '';

                let bgClass = 'bg-slate-950 hover:bg-slate-900';
                if (isConflict) {
                  bgClass = 'bg-rose-950/80';
                } else if (isBacktracking) {
                  bgClass = 'bg-rose-500/30';
                } else if (isTrying) {
                  bgClass = 'bg-amber-500/30';
                } else if (isSelected) {
                  bgClass = 'bg-cyan-500/25';
                } else if (isSameNumber) {
                  bgClass = 'bg-emerald-500/15';
                } else if (isSamePeer) {
                  bgClass = 'bg-slate-900/90';
                } else if (isGiven) {
                  bgClass = 'bg-slate-900/50';
                }

                let textClass = 'text-cyan-300 font-semibold';
                if (isConflict) {
                  textClass = 'text-rose-400 font-bold';
                } else if (isGiven) {
                  textClass = 'text-slate-100 font-bold';
                } else if (isTrying) {
                  textClass = 'text-amber-300 font-bold';
                } else if (isSolvedCell) {
                  textClass = 'text-emerald-400 font-semibold';
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => setSelectedCell([r, c])}
                    className={`w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 flex items-center justify-center text-sm sm:text-base font-mono transition-colors focus:outline-none ${borderRight} ${borderBottom} ${bgClass} ${textClass} ${
                      isSelected ? 'ring-2 ring-inset ring-cyan-400' : ''
                    }`}
                  >
                    {val !== 0 ? val : ''}
                  </button>
                );
              })
            )}
          </div>

          {/* Interactive Number Pad */}
          <div className="w-full max-w-md space-y-2">
            <div className="grid grid-cols-10 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <button
                  key={num}
                  type="button"
                  disabled={!selectedCell || isPlaying || givenGrid[selectedCell[0]][selectedCell[1]] !== 0}
                  onClick={() => selectedCell && setCellValue(selectedCell[0], selectedCell[1], num)}
                  className="py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-200 font-mono text-sm font-bold transition-colors disabled:opacity-40"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                disabled={!selectedCell || isPlaying || givenGrid[selectedCell[0]][selectedCell[1]] !== 0}
                onClick={() => {
                  if (!selectedCell || isPlaying) return;
                  const [r, c] = selectedCell;
                  if (givenGrid[r][c] === 0) {
                    clearTrace();
                    setBoard((prev) => {
                      const next = cloneGrid(prev);
                      next[r][c] = 0;
                      return next;
                    });
                  }
                }}
                title="Clear selected cell"
                className="py-2 rounded-lg bg-slate-900 hover:bg-rose-500/20 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <Eraser className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span>Click a cell &amp; use keyboard (1–9, Arrows, Backspace)</span>
              <button
                type="button"
                onClick={lockCurrentAsGiven}
                className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2"
              >
                Lock as Clues
              </button>
            </div>
          </div>
        </div>

        {/* Right: Backtracking Telemetry & Call Stack */}
        <div className="lg:col-span-5 space-y-4">
          {/* Status Banner */}
          <div
            className={`rounded-2xl p-3.5 border text-xs flex items-start gap-2.5 ${
              conflicts.size > 0
                ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                : isBoardCompleteAndValid
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-slate-900/90 border-slate-800 text-slate-300'
            }`}
          >
            {conflicts.size > 0 ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            ) : isBoardCompleteAndValid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Cpu className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-semibold">
                {conflicts.size > 0
                  ? `${conflicts.size} Rule Conflict${conflicts.size > 1 ? 's' : ''} Detected`
                  : isBoardCompleteAndValid
                  ? 'Puzzle Solved!'
                  : 'Solver Status'}
              </div>
              <p className="text-slate-400 leading-relaxed">{statusMessage}</p>
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Filled Cells</div>
              <div className="text-lg font-mono font-bold text-slate-100 mt-0.5">
                {filledCount} <span className="text-xs text-slate-500 font-normal">/ 81</span>
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Recursion Depth</div>
              <div className="text-lg font-mono font-bold text-cyan-400 mt-0.5">
                {activeStep ? activeStep.depth : 0}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Recursive Calls</div>
              <div className="text-lg font-mono font-bold text-emerald-400 mt-0.5">
                {activeStep ? activeStep.calls.toLocaleString() : trace ? trace.totalCalls.toLocaleString() : 0}
              </div>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Backtracks (Prunes)</div>
              <div className="text-lg font-mono font-bold text-rose-400 mt-0.5">
                {activeStep
                  ? activeStep.backtracks.toLocaleString()
                  : trace
                  ? trace.totalBacktracks.toLocaleString()
                  : 0}
              </div>
            </div>
          </div>

          {/* Live Backtracking Trace Log */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                Backtracking Decision Trace
              </span>
              {trace && (
                <span className="font-mono text-[11px] text-slate-400">
                  Step {Math.max(0, stepIndex + 1)} / {trace.steps.length}
                  {trace.capped ? '+' : ''}
                </span>
              )}
            </div>

            {recentLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                Click <strong className="text-emerald-400">Visualize Solve</strong> or{' '}
                <strong className="text-cyan-400">Step</strong> to inspect recursive branch-and-prune decisions.
              </div>
            ) : (
              <div className="space-y-1.5 font-mono text-[11px]">
                {recentLogs.map((log, idx) => (
                  <div
                    key={`${stepIndex}-${idx}`}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border ${
                      idx === 0
                        ? log.action === 'backtrack'
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                          : log.action === 'solved'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                        : 'bg-slate-900/60 border-slate-800/80 text-slate-400'
                    }`}
                  >
                    <span>
                      {log.action === 'solved'
                        ? '✓ Solution verified at leaf node'
                        : log.action === 'try'
                        ? `TRY   (R${log.r + 1}, C${log.c + 1}) ← ${log.val}`
                        : log.val === 0
                        ? `PRUNE (R${log.r + 1}, C${log.c + 1}) 0 candidates`
                        : `UNDO  (R${log.r + 1}, C${log.c + 1}) ≠ ${log.val}`}
                    </span>
                    <span className="text-[10px] opacity-75">d={log.depth}</span>
                  </div>
                ))}
              </div>
            )}

            {trace?.capped && (
              <div className="text-[11px] text-amber-400/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                Trace playback capped at {MAX_TRACE_STEPS.toLocaleString()} steps. Try switching to{' '}
                <strong>MRV Heuristic</strong> to see dramatically fewer branches!
              </div>
            )}
          </div>

          {/* Algorithm Explanation Card */}
          <div className="bg-slate-900/40 border border-slate-800/80 rounded-xl p-3 text-xs text-slate-400 space-y-1.5">
            <div className="text-slate-200 font-semibold">How Branch-and-Prune Works</div>
            <p className="leading-relaxed">
              <strong className="text-cyan-300">MRV Heuristic</strong> picks the empty cell with the fewest valid
              candidates (<em>Minimum Remaining Values</em>), collapsing the search tree compared to naive{' '}
              <strong className="text-amber-300">Row-Major</strong> scanning.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
