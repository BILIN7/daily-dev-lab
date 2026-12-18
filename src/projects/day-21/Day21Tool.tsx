import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  GripVertical,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Kanban,
} from 'lucide-react';

type ColumnId = 'todo' | 'inProgress' | 'done';
type Priority = 'Low' | 'Medium' | 'High';

interface KanbanTask {
  id: string;
  title: string;
  priority: Priority;
  column: ColumnId;
}

const STORAGE_KEY = 'dailydevlab_day21_kanban';

const INITIAL_TASKS: KanbanTask[] = [
  { id: 't1', title: 'Design REST API schema for Day 22', priority: 'High', column: 'todo' },
  { id: 't2', title: 'Write unit tests for auth middleware', priority: 'Medium', column: 'todo' },
  { id: 't3', title: 'Implement HTML5 Drag & Drop Kanban', priority: 'High', column: 'inProgress' },
  { id: 't4', title: 'Configure GitHub Pages CI/CD pipeline', priority: 'Low', column: 'done' },
];

const COLUMNS: { id: ColumnId; label: string; accent: string; dot: string }[] = [
  { id: 'todo', label: 'To Do', accent: 'border-slate-700', dot: 'bg-slate-400' },
  { id: 'inProgress', label: 'In Progress', accent: 'border-cyan-500/40', dot: 'bg-cyan-400' },
  { id: 'done', label: 'Done', accent: 'border-emerald-500/40', dot: 'bg-emerald-400' },
];

const PRIORITY_BADGE: Record<Priority, string> = {
  Low: 'bg-slate-800 text-slate-300 border-slate-700',
  Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  High: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export const Day21Tool: React.FC = () => {
  const [tasks, setTasks] = useState<KanbanTask[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as KanbanTask[];
    } catch {
      // ignore storage errors
    }
    return INITIAL_TASKS;
  });

  const [newTitle, setNewTitle] = useState<string>('');
  const [newPriority, setNewPriority] = useState<Priority>('Medium');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnId | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // ignore storage errors
    }
  }, [tasks]);

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    const next: KanbanTask = {
      id: `task_${Date.now()}`,
      title: trimmed,
      priority: newPriority,
      column: 'todo',
    };
    setTasks((prev) => [next, ...prev]);
    setNewTitle('');
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const moveTask = (id: string, targetCol: ColumnId) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, column: targetCol } : t))
    );
  };

  const shiftColumn = (id: string, currentCol: ColumnId, dir: -1 | 1) => {
    const order: ColumnId[] = ['todo', 'inProgress', 'done'];
    const nextIdx = order.indexOf(currentCol) + dir;
    if (nextIdx >= 0 && nextIdx < order.length) {
      moveTask(id, order[nextIdx]);
    }
  };

  const resetBoard = () => {
    setTasks(INITIAL_TASKS);
  };

  return (
    <div className="space-y-5">
      {/* Add Task Bar */}
      <form
        onSubmit={addTask}
        className="flex flex-wrap items-center gap-2 bg-slate-900/90 border border-slate-800 p-3.5 rounded-2xl"
      >
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Kanban className="w-4 h-4 text-emerald-400 shrink-0" />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Add a new task to To Do..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-emerald-500"
          />
        </div>

        <select
          value={newPriority}
          onChange={(e) => setNewPriority(e.target.value as Priority)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-emerald-500"
        >
          <option value="Low">Low Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="High">High Priority</option>
        </select>

        <button
          type="submit"
          className="flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Add Task
        </button>

        <button
          type="button"
          onClick={resetBoard}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
          title="Reset to sample tasks"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </form>

      {/* 3-Column Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.column === col.id);
          const isDropTarget = dragOverCol === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => {
                e.preventDefault();
                if (draggedTaskId) {
                  moveTask(draggedTaskId, col.id);
                }
                setDraggedTaskId(null);
                setDragOverCol(null);
              }}
              className={`rounded-2xl border p-3.5 min-h-[300px] flex flex-col gap-3 transition-all ${
                isDropTarget
                  ? 'bg-emerald-950/20 border-emerald-500/60 shadow-lg shadow-emerald-950/20'
                  : `bg-slate-950/70 ${col.accent}`
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    {col.label}
                  </h4>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-slate-800">
                  {colTasks.length}
                </span>
              </div>

              {/* Tasks */}
              <div className="space-y-2.5 flex-1">
                {colTasks.length === 0 ? (
                  <p className="text-[11px] text-slate-600 italic text-center py-8">
                    Drop tasks here
                  </p>
                ) : (
                  colTasks.map((task) => (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(task.id)}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDragOverCol(null);
                      }}
                      className={`bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-3 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                        draggedTaskId === task.id ? 'opacity-40 scale-95' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-1.5">
                          <GripVertical className="w-3.5 h-3.5 text-slate-600 shrink-0 mt-0.5" />
                          <p className="text-xs font-medium text-slate-100 leading-snug">
                            {task.title}
                          </p>
                        </div>
                        <button
                          onClick={() => deleteTask(task.id)}
                          className="text-slate-500 hover:text-rose-400 transition-colors shrink-0"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                            PRIORITY_BADGE[task.priority]
                          }`}
                        >
                          {task.priority}
                        </span>

                        <div className="flex items-center gap-1">
                          {col.id !== 'todo' && (
                            <button
                              onClick={() => shiftColumn(task.id, col.id, -1)}
                              className="p-1 rounded bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800"
                              title="Move Left"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                          {col.id !== 'done' && (
                            <button
                              onClick={() => shiftColumn(task.id, col.id, 1)}
                              className="p-1 rounded bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800"
                              title="Move Right"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
