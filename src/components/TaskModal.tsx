import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { PriorityItem, PriorityLevel, TaskCategory } from '../types';
import { getDateKey, getTomorrowKey } from '../utils/timeline';

interface TaskModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit';
  initialTask?: PriorityItem | null;
  onSave: (draft: {
    title: string;
    reason: string;
    priority: PriorityLevel;
    category: TaskCategory;
    estimated_minutes: number;
    first_step: string;
    scheduledDate: string;
  }) => void;
  onClose: () => void;
}

const CATEGORIES: TaskCategory[] = ['Must Do', 'Quick Win', 'Can Wait'];
const PRIORITIES: PriorityLevel[] = ['High', 'Medium', 'Low'];

export function TaskModal({ isOpen, mode, initialTask, onSave, onClose }: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [category, setCategory] = useState<TaskCategory>('Must Do');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [firstStep, setFirstStep] = useState('');
  const [scheduledDate, setScheduledDate] = useState(getDateKey());
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'edit' && initialTask) {
      setTitle(initialTask.title);
      setReason(initialTask.reason);
      setPriority(initialTask.priority);
      setCategory(initialTask.category);
      setEstimatedMinutes(initialTask.estimated_minutes || 30);
      setFirstStep(initialTask.first_step);
      setScheduledDate(initialTask.scheduledDate || getDateKey());
    } else {
      setTitle('');
      setReason('');
      setPriority('Medium');
      setCategory('Must Do');
      setEstimatedMinutes(30);
      setFirstStep('');
      setScheduledDate(getDateKey());
    }
    setErrorText(null);
  }, [isOpen, mode, initialTask]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setErrorText('Please enter a short task title.');
      return;
    }
    onSave({
      title: title.trim(),
      reason: reason.trim() || 'Added manually to keep your day focused.',
      priority,
      category,
      estimated_minutes: Math.max(5, Math.min(480, Number(estimatedMinutes) || 30)),
      first_step:
        firstStep.trim() || `Open "${title.trim()}" and work on the very first small step for 5 minutes.`,
      scheduledDate: scheduledDate || getDateKey(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fv-glass-panel animate-fv-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h2 id="task-modal-title" className="text-lg font-semibold text-white">
            {mode === 'edit' ? 'Edit task' : 'Add custom task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="task-title" className="block text-xs font-medium text-slate-300">
              Task title
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorText(null);
              }}
              placeholder="e.g., Rehearse 2-minute hackathon pitch"
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-category" className="block text-xs font-medium text-slate-300">
                Smart category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3 text-sm text-white focus:border-[#6D7CFF]/60 focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-slate-300">
                Priority level
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3 text-sm text-white focus:border-[#6D7CFF]/60 focus:outline-none"
              >
                {PRIORITIES.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-duration" className="block text-xs font-medium text-slate-300">
                Estimated minutes
              </label>
              <input
                id="task-duration"
                type="number"
                min={5}
                max={480}
                step={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 font-mono text-sm text-white tabular-nums focus:border-[#6D7CFF]/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="task-date" className="block text-xs font-medium text-slate-300">
                Scheduled day
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="task-date"
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3 font-mono text-xs text-white focus:border-[#6D7CFF]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setScheduledDate(getTomorrowKey())}
                  className="h-10 shrink-0 rounded-xl bg-white/[0.06] px-2.5 text-xs text-slate-300 hover:bg-white/[0.1] hover:text-white"
                  title="Schedule for tomorrow"
                >
                  Tmrw
                </button>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="task-reason" className="block text-xs font-medium text-slate-300">
              Why it matters
            </label>
            <textarea
              id="task-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Short note on urgency, impact, or dependency."
              className="mt-1.5 w-full resize-none rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="task-first-step" className="block text-xs font-medium text-slate-300">
              First 5-minute action
            </label>
            <input
              id="task-first-step"
              type="text"
              value={firstStep}
              onChange={(e) => setFirstStep(e.target.value)}
              placeholder="One tiny action to start right away."
              className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none"
            />
          </div>

          {errorText && (
            <p className="text-xs font-medium text-rose-300" role="alert">
              {errorText}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-white/[0.1] px-4 text-sm font-medium text-slate-300 hover:bg-white/[0.05] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-10 rounded-xl bg-gradient-to-r from-[#5B6CFA] to-[#7C5CFC] px-5 text-sm font-semibold text-white hover:brightness-110"
            >
              {mode === 'edit' ? 'Save changes' : 'Add task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
