import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  RotateCcw,
  Sparkles,
  MapPin,
  Target,
  Pause,
  Grid,
} from 'lucide-react';

const ROWS = 14;
const COLS = 26;

interface Cell {
  r: number;
  c: number;
  isWall: boolean;
  isVisited: boolean;
  isPath: boolean;
  isStart: boolean;
  isTarget: boolean;
}

export const Day13Tool: React.FC = () => {
  const [grid, setGrid] = useState<Cell[][]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [algorithm, setAlgorithm] = useState<'BFS' | 'Dijkstra'>('BFS');
  const [mouseIsDown, setMouseIsDown] = useState<boolean>(false);
  const [stats, setStats] = useState<{ visited: number; pathLength: number; status: string }>({
    visited: 0,
    pathLength: 0,
    status: 'Ready. Draw walls or click Start Search.',
  });

  const startPos = useRef<{ r: number; c: number }>({ r: 6, c: 4 });
  const targetPos = useRef<{ r: number; c: number }>({ r: 6, c: 21 });
  const stopSignal = useRef<boolean>(false);

  // Initialize clean grid
  const initializeGrid = (clearWalls = true) => {
    stopSignal.current = true;
    setIsRunning(false);

    const initial: Cell[][] = [];
    for (let r = 0; r < ROWS; r++) {
      const row: Cell[] = [];
      for (let c = 0; c < COLS; c++) {
        const isStart = r === startPos.current.r && c === startPos.current.c;
        const isTarget = r === targetPos.current.r && c === targetPos.current.c;
        const prevWall = !clearWalls && grid[r]?.[c]?.isWall;

        row.push({
          r,
          c,
          isWall: prevWall || false,
          isVisited: false,
          isPath: false,
          isStart,
          isTarget,
        });
      }
      initial.push(row);
    }
    setGrid(initial);
    setStats({
      visited: 0,
      pathLength: 0,
      status: clearWalls ? 'Grid reset. Click/drag on cells to draw obstacle walls.' : 'Path cleared.',
    });
  };

  useEffect(() => {
    initializeGrid(true);
    return () => {
      stopSignal.current = true;
    };
  }, []);

  // Wall toggle on mouse down/drag
  const handleCellClick = (r: number, c: number) => {
    if (isRunning) return;
    if ((r === startPos.current.r && c === startPos.current.c) || (r === targetPos.current.r && c === targetPos.current.c))
      return;

    setGrid((prev) => {
      const newGrid = prev.map((row) => row.map((cell) => ({ ...cell })));
      newGrid[r][c].isWall = !newGrid[r][c].isWall;
      return newGrid;
    });
  };

  const handleMouseEnter = (r: number, c: number) => {
    if (!mouseIsDown || isRunning) return;
    if ((r === startPos.current.r && c === startPos.current.c) || (r === targetPos.current.r && c === targetPos.current.c))
      return;

    setGrid((prev) => {
      const newGrid = prev.map((row) => row.map((cell) => ({ ...cell })));
      newGrid[r][c].isWall = true;
      return newGrid;
    });
  };

  // Generate Maze
  const generateMaze = () => {
    initializeGrid(true);
    setGrid((prev) => {
      const newGrid = prev.map((row) => row.map((cell) => ({ ...cell })));
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if ((r === startPos.current.r && c === startPos.current.c) || (r === targetPos.current.r && c === targetPos.current.c))
            continue;
          if (Math.random() < 0.28) {
            newGrid[r][c].isWall = true;
          }
        }
      }
      return newGrid;
    });
    setStats((prev) => ({ ...prev, status: 'Random obstacle terrain generated.' }));
  };

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // Breadth-First Search (BFS) / Dijkstra execution
  const runPathfinding = async () => {
    if (isRunning) {
      stopSignal.current = true;
      setIsRunning(false);
      return;
    }

    // Reset previous visited/path markers
    stopSignal.current = false;
    setIsRunning(true);
    setStats({ visited: 0, pathLength: 0, status: `Running ${algorithm}... Exploring graph nodes.` });

    const currentGrid = grid.map((row) =>
      row.map((cell) => ({
        ...cell,
        isVisited: false,
        isPath: false,
      }))
    );
    setGrid([...currentGrid]);

    const queue: [number, number][] = [[startPos.current.r, startPos.current.c]];
    const parentMap = new Map<string, string>();
    const visitedSet = new Set<string>();
    visitedSet.add(`${startPos.current.r},${startPos.current.c}`);

    let foundTarget = false;
    let visitedCount = 0;

    const directions = [
      [-1, 0], // Up
      [1, 0],  // Down
      [0, -1], // Left
      [0, 1],  // Right
    ];

    while (queue.length > 0) {
      if (stopSignal.current) {
        setIsRunning(false);
        return;
      }

      const [currR, currC] = queue.shift()!;
      visitedCount++;

      // Visited node animation update
      if (!(currR === startPos.current.r && currC === startPos.current.c) && !(currR === targetPos.current.r && currC === targetPos.current.c)) {
        currentGrid[currR][currC].isVisited = true;
        setGrid([...currentGrid]);
        await sleep(12);
      }

      if (currR === targetPos.current.r && currC === targetPos.current.c) {
        foundTarget = true;
        break;
      }

      // Check all 4 neighbors
      for (const [dr, dc] of directions) {
        const nr = currR + dr;
        const nc = currC + dc;
        const key = `${nr},${nc}`;

        if (
          nr >= 0 &&
          nr < ROWS &&
          nc >= 0 &&
          nc < COLS &&
          !currentGrid[nr][nc].isWall &&
          !visitedSet.has(key)
        ) {
          visitedSet.add(key);
          parentMap.set(key, `${currR},${currC}`);
          queue.push([nr, nc]);
        }
      }
    }

    // Backtrack Shortest Path
    if (foundTarget) {
      setStats({
        visited: visitedCount,
        pathLength: 0,
        status: 'Target node reached! Backtracking optimal shortest path...',
      });

      let currKey = `${targetPos.current.r},${targetPos.current.c}`;
      let pathCount = 0;

      while (parentMap.has(currKey)) {
        if (stopSignal.current) break;
        const pKey = parentMap.get(currKey)!;
        const [pr, pc] = pKey.split(',').map(Number);

        if (!(pr === startPos.current.r && pc === startPos.current.c)) {
          currentGrid[pr][pc].isPath = true;
          setGrid([...currentGrid]);
          pathCount++;
          await sleep(25);
        }
        currKey = pKey;
      }

      setStats({
        visited: visitedCount,
        pathLength: pathCount + 1,
        status: `Success! Optimal path found: ${pathCount + 1} steps (${visitedCount} cells explored).`,
      });
    } else {
      setStats({
        visited: visitedCount,
        pathLength: 0,
        status: 'No reachable path exists. Target is completely blocked by obstacle walls.',
      });
    }

    setIsRunning(false);
  };

  return (
    <div
      className="space-y-6 select-none"
      onMouseDown={() => setMouseIsDown(true)}
      onMouseUp={() => setMouseIsDown(false)}
    >
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl">
        {/* Algorithm Tabs */}
        <div className="flex items-center gap-2">
          {(['BFS', 'Dijkstra'] as const).map((algo) => (
            <button
              key={algo}
              disabled={isRunning}
              onClick={() => setAlgorithm(algo)}
              className={`text-xs px-3.5 py-1.5 rounded-lg font-bold transition-all ${
                algorithm === algo
                  ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              } disabled:opacity-50`}
            >
              {algo === 'BFS' ? 'BFS (Breadth-First)' : "Dijkstra's Algorithm"}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={generateMaze}
            disabled={isRunning}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Random Maze
          </button>
          <button
            onClick={() => initializeGrid(true)}
            disabled={isRunning}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-rose-400 text-xs transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear Walls
          </button>
          <button
            onClick={runPathfinding}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              isRunning
                ? 'bg-rose-500 hover:bg-rose-600 text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Stop Search' : 'Start Pathfinding'}
          </button>
        </div>
      </div>

      {/* Stats and Legend Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-900/70 border border-slate-800 p-3 rounded-xl flex items-center justify-between">
          <span className="text-slate-400">Nodes Explored</span>
          <span className="font-mono font-bold text-cyan-400 text-sm">{stats.visited}</span>
        </div>
        <div className="bg-slate-900/70 border border-slate-800 p-3 rounded-xl flex items-center justify-between">
          <span className="text-slate-400">Shortest Path</span>
          <span className="font-mono font-bold text-amber-400 text-sm">{stats.pathLength} steps</span>
        </div>
        <div className="bg-slate-900/70 border border-slate-800 p-3 rounded-xl flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-slate-300">Start (r:6, c:4)</span>
        </div>
        <div className="bg-slate-900/70 border border-slate-800 p-3 rounded-xl flex items-center gap-2">
          <Target className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="text-slate-300">Target (r:6, c:21)</span>
        </div>
      </div>

      {/* Interactive 2D Grid Canvas */}
      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 overflow-x-auto shadow-2xl flex flex-col items-center">
        <div
          className="grid gap-[2px] bg-slate-900/50 p-2 rounded-xl border border-slate-800/80"
          style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => {
              let cellBg = 'bg-slate-950 hover:bg-slate-800/60';

              if (cell.isStart) cellBg = 'bg-emerald-500 shadow-sm shadow-emerald-500/80';
              else if (cell.isTarget) cellBg = 'bg-rose-500 shadow-sm shadow-rose-500/80';
              else if (cell.isPath) cellBg = 'bg-amber-400 shadow-md shadow-amber-400/80 scale-[1.08] z-10';
              else if (cell.isVisited) cellBg = 'bg-cyan-950/80 border border-cyan-500/40';
              else if (cell.isWall) cellBg = 'bg-slate-700 shadow-inner scale-95';

              return (
                <div
                  key={`${r}-${c}`}
                  onMouseDown={() => handleCellClick(r, c)}
                  onMouseEnter={() => handleMouseEnter(r, c)}
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-sm cursor-pointer transition-all duration-75 flex items-center justify-center text-[10px] ${cellBg}`}
                >
                  {cell.isStart && <span className="font-bold text-slate-950 text-[10px]">S</span>}
                  {cell.isTarget && <span className="font-bold text-white text-[10px]">T</span>}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Legend & Instructions */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400 bg-slate-900/40 border border-slate-800/80 p-3 rounded-xl">
        <div className="flex items-center gap-1.5">
          <Grid className="w-3.5 h-3.5 text-slate-400" />
          <span>{stats.status}</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-slate-700" /> Wall
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-cyan-950 border border-cyan-500/40" /> Visited
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-400" /> Shortest Path
          </div>
        </div>
      </div>
    </div>
  );
};
