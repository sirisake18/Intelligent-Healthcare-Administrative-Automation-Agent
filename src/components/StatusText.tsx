import { CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react';

interface StatusTextProps {
  status: string;
}

export function StatusText({ status }: StatusTextProps) {
  const normalized = status.toLowerCase();

  if (
    normalized === 'completed' ||
    normalized === 'verified' ||
    normalized === 'paid' ||
    normalized === 'acknowledged'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  if (
    normalized === 'cancelled' ||
    normalized === 'rejected' ||
    normalized === 'expired'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  if (normalized === 'partially paid' || normalized === 'sent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B63CE] whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        {status}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" />
      {status}
    </span>
  );
}
