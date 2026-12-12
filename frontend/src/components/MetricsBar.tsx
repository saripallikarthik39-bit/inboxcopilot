import { Clock, Flame, Hourglass, Inbox } from 'lucide-react';
import type { TriagedEmail } from '../types/email';

interface MetricsBarProps {
  emails: TriagedEmail[];
}

export function MetricsBar({ emails }: MetricsBarProps) {
  const totalTriaged = emails.length;
  const criticalCount = emails.filter((email) => email.urgency_score === 'CRITICAL').length;
  const pendingCount = emails.filter((email) => email.status === 'pending_approval').length;
  const estTimeSavedMins = totalTriaged * 4;

  const cards = [
    {
      label: 'Total Triaged',
      value: totalTriaged.toString(),
      sublabel: 'AI-classified emails',
      icon: Inbox,
      iconBg: 'bg-indigo-50 text-indigo-600',
      valueColor: 'text-slate-900',
    },
    {
      label: 'Critical Fires Flagged',
      value: criticalCount.toString(),
      sublabel: 'Immediate executive attention',
      icon: Flame,
      iconBg: 'bg-red-50 text-red-600',
      valueColor: criticalCount > 0 ? 'text-red-600' : 'text-slate-900',
    },
    {
      label: 'Pending Human Approval',
      value: pendingCount.toString(),
      sublabel: 'Awaiting sign-off to execute',
      icon: Hourglass,
      iconBg: 'bg-amber-50 text-amber-600',
      valueColor: pendingCount > 0 ? 'text-amber-700' : 'text-slate-900',
    },
    {
      label: 'Est. Time Saved',
      value: `${estTimeSavedMins} mins`,
      sublabel: '4 mins saved per triaged email',
      icon: Clock,
      iconBg: 'bg-emerald-50 text-emerald-600',
      valueColor: 'text-emerald-700',
    },
  ];

  return (
    <section aria-label="Executive KPI Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex items-start justify-between gap-4"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {card.label}
              </p>
              <p className={`text-2xl font-bold mt-1.5 tracking-tight ${card.valueColor}`}>
                {card.value}
              </p>
              <p className="text-xs text-slate-400 mt-1">{card.sublabel}</p>
            </div>
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
              <Icon className="h-5 w-5" />
            </div>
          </div>
        );
      })}
    </section>
  );
}
