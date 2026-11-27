import {
  CheckCircle2,
  Eye,
  GitBranch,
  Lock,
  TrendingUp,
} from 'lucide-react';
import type { ClaimMode } from '../types';

interface ModeBadgeProps {
  mode: ClaimMode;
  size?: 'sm' | 'md';
  prefix?: string;
}

export const PLAIN_MODE_LABELS: Record<ClaimMode, string> = {
  Blocked: 'Locked',
  Observable: 'Starter',
  Likely: 'Good',
  Causal: 'Strong',
  Proven: 'Verified',
};

const MODE_STYLES: Record<
  ClaimMode,
  {
    bg: string;
    text: string;
    border: string;
    Icon: typeof CheckCircle2;
  }
> = {
  Blocked: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-400/30',
    Icon: Lock,
  },
  Observable: {
    bg: 'bg-slate-800/80',
    text: 'text-slate-200',
    border: 'border-white/15',
    Icon: Eye,
  },
  Likely: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-300',
    border: 'border-sky-400/30',
    Icon: TrendingUp,
  },
  Causal: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-400/30',
    Icon: GitBranch,
  },
  Proven: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-400/30',
    Icon: CheckCircle2,
  },
};

export function ModeBadge({ mode, size = 'sm', prefix }: ModeBadgeProps) {
  const { bg, text, border, Icon } = MODE_STYLES[mode];
  const pad = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]';
  const label = PLAIN_MODE_LABELS[mode];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium border rounded-md whitespace-nowrap shrink-0 ${bg} ${text} ${border} ${pad}`}
    >
      <Icon className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} aria-hidden="true" />
      <span>{prefix ? `${prefix}: ${label}` : label}</span>
    </span>
  );
}
