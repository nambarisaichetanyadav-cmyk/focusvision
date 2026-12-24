import { useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Link2,
  Minus,
  PenLine,
  Play,
  Target,
  Trash2,
  Zap,
} from 'lucide-react';
import { PriorityItem, PriorityLevel, TaskCategory } from '../types';
import { formatTime12h } from '../utils/timeline';
import { TaskCheckbox } from './TaskCheckbox';

interface PriorityCardProps {
  item: PriorityItem;
  index: number;
  totalCount: number;
  onToggleComplete: (id: string) => void;
  onChangePriority: (id: string, priority: PriorityLevel) => void;
  onStartFocus: (id: string) => void;
  onEdit: (item: PriorityItem) => void;
  onMoveToTomorrow: (item: PriorityItem) => void;
  onRequestDelete: (item: PriorityItem) => void;
  onMoveOrder: (index: number, direction: -1 | 1) => void;
}

const PRIORITY_META: Record<
  PriorityLevel,
  { textClass: string; surfaceTint: string; dotClass: string; Icon: typeof AlertCircle }
> = {
  High: {
    textClass: 'text-rose-300',
    surfaceTint: 'rgba(244, 63, 94, 0.08)',
    dotClass: 'bg-rose-400',
    Icon: AlertCircle,
  },
  Medium: {
    textClass: 'text-amber-300',
    surfaceTint: 'rgba(245, 158, 11, 0.08)',
    dotClass: 'bg-amber-400',
    Icon: ArrowUpRight,
  },
  Low: {
    textClass: 'text-sky-300',
    surfaceTint: 'rgba(56, 189, 248, 0.08)',
    dotClass: 'bg-sky-400',
    Icon: Minus,
  },
};

const CATEGORY_COLOR: Record<TaskCategory, string> = {
  'Must Do': 'text-rose-200',
  'Quick Win': 'text-emerald-300',
  'Can Wait': 'text-slate-400',
};

export function PriorityCard({
  item,
  index,
  totalCount,
  onToggleComplete,
  onChangePriority,
  onStartFocus,
  onEdit,
  onMoveToTomorrow,
  onRequestDelete,
  onMoveOrder,
}: PriorityCardProps) {
  const [stepExpanded, setStepExpanded] = useState(true);
  const meta = PRIORITY_META[item.priority];
  const PriorityIcon = meta.Icon;
  const orderNumber = String(index + 1).padStart(2, '0');

  return (
    <article
      className={`animate-fv-fade-up group flex h-full flex-col justify-between rounded-2xl border p-6 transition-all duration-200 ${
        item.completed
          ? 'border-emerald-400/20 bg-gradient-to-b from-[#0E1818]/90 to-[#0B1116]/95'
          : 'fv-glass-panel hover:-translate-y-0.5 hover:border-sky-300/25 hover:shadow-[0_24px_56px_-28px_rgba(56,189,248,0.22)]'
      }`}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div>
        {/* Quiet unboxed metadata + enhanced animated checkbox */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="font-mono text-sky-300/90 tabular-nums">{orderNumber}</span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span
              className={`inline-flex items-center gap-1 ${
                item.completed ? 'text-emerald-300' : CATEGORY_COLOR[item.category]
              }`}
            >
              {item.completed ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Completed</span>
                </>
              ) : item.category === 'Quick Win' ? (
                <>
                  <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Quick Win</span>
                </>
              ) : (
                <>
                  <PriorityIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{item.category}</span>
                </>
              )}
            </span>
          </div>

          <TaskCheckbox
            checked={item.completed}
            onChange={() => onToggleComplete(item.id)}
            ariaLabel={
              item.completed
                ? `Mark "${item.title}" as incomplete`
                : `Mark "${item.title}" as completed`
            }
          />
        </div>

        {/* Title with smooth left-to-right animated strike-through */}
        <h3 className="mt-4 text-[17px] leading-snug font-semibold tracking-tight text-white">
          <span className={`fv-strike-title ${item.completed ? 'fv-strike-title-done' : ''}`}>
            {item.title}
          </span>
        </h3>

        <p
          className={`mt-2.5 text-sm leading-relaxed transition-opacity duration-200 ${
            item.completed ? 'text-slate-500 opacity-80' : 'text-slate-300/90'
          }`}
        >
          {item.reason}
        </p>

        {item.dependency_note && !item.completed && (
          <p className="mt-2.5 flex items-start gap-1.5 text-xs text-slate-400">
            <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8D9AFF]" aria-hidden="true" />
            <span>{item.dependency_note}</span>
          </p>
        )}

        {/* Duration, Scheduled Time & Inline Priority Selector */}
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="font-mono tabular-nums">{item.estimated_minutes} min</span>
          </span>

          {item.scheduledStart && (
            <span className="inline-flex items-center gap-1 font-mono text-slate-400 tabular-nums">
              <CalendarClock className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>
                {formatTime12h(item.scheduledStart)}
                {item.scheduledEnd ? ` – ${formatTime12h(item.scheduledEnd)}` : ''}
              </span>
            </span>
          )}

          <label className="inline-flex items-center gap-1">
            <span className="sr-only">Change priority for {item.title}</span>
            <select
              value={item.priority}
              onChange={(e) => onChangePriority(item.id, e.target.value as PriorityLevel)}
              className={`h-6 cursor-pointer rounded bg-white/[0.04] px-1.5 text-xs font-medium focus:outline-none ${
                item.completed ? 'text-slate-500' : meta.textClass
              }`}
              aria-label={`Priority for ${item.title}`}
            >
              <option value="High" className="bg-[#111622] text-rose-300">
                High
              </option>
              <option value="Medium" className="bg-[#111622] text-amber-300">
                Medium
              </option>
              <option value="Low" className="bg-[#111622] text-sky-300">
                Low
              </option>
            </select>
          </label>
        </div>
      </div>

      {/* Bottom section: First 5 minutes + Smart task actions */}
      <div className="mt-6 space-y-3">
        <div
          className="rounded-xl p-4"
          style={{
            backgroundColor: item.completed ? 'rgba(255, 255, 255, 0.03)' : meta.surfaceTint,
          }}
        >
          <button
            type="button"
            onClick={() => setStepExpanded((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 text-left"
            aria-expanded={stepExpanded}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Play className="h-3 w-3 shrink-0 fill-current text-[#8D9AFF]" aria-hidden="true" />
              <span>Your first 5 minutes</span>
            </span>
            {stepExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
          </button>

          {stepExpanded && (
            <p
              className={`mt-2 text-sm leading-relaxed ${
                item.completed ? 'text-slate-500' : 'text-slate-200'
              }`}
            >
              {item.first_step}
            </p>
          )}
        </div>

        {/* Action row */}
        <div className="flex items-center justify-between gap-2 pt-1">
          {!item.completed ? (
            <button
              type="button"
              onClick={() => onStartFocus(item.id)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#5B6CFA]/15 px-3 text-xs font-medium text-[#B0BAFF] whitespace-nowrap transition-colors hover:bg-[#5B6CFA]/25"
            >
              <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Start Focus</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleComplete(item.id)}
              className="text-xs font-medium text-emerald-300/90 hover:text-emerald-200"
            >
              Undo done
            </button>
          )}

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMoveOrder(index, -1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-25"
              title="Move priority up"
              aria-label="Move priority up"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === totalCount - 1}
              onClick={() => onMoveOrder(index, 1)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-25"
              title="Move priority down"
              aria-label="Move priority down"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              title="Edit task"
              aria-label={`Edit "${item.title}"`}
            >
              <PenLine className="h-3.5 w-3.5" />
            </button>
            {!item.completed && (
              <button
                type="button"
                onClick={() => onMoveToTomorrow(item)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-amber-200"
                title="Move to tomorrow"
                aria-label={`Move "${item.title}" to tomorrow`}
              >
                <CalendarPlus className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onRequestDelete(item)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
              title="Delete task"
              aria-label={`Delete "${item.title}"`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
