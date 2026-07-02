'use client';

import { cn } from '@/lib/utils';

interface EmailSkeletonItemProps {
  index: number;
}

function EmailSkeletonItem({ index }: EmailSkeletonItemProps) {
  return (
    <div
      className="flex gap-3 border-b border-border/50 px-4 py-3.5 animate-pulse"
      style={{ animationDelay: `${index * 100}ms` }}
    >
      {/* Avatar skeleton */}
      <div className="h-9 w-9 shrink-0 rounded-full bg-muted" />

      {/* Content skeleton */}
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-4">
          <div
            className="h-3.5 rounded bg-muted"
            style={{ width: `${60 + (index * 17) % 30}%` }}
          />
          <div className="h-3 w-12 shrink-0 rounded bg-muted" />
        </div>
        <div
          className="h-3.5 rounded bg-muted/80"
          style={{ width: `${70 + (index * 13) % 25}%` }}
        />
        <div
          className="h-3 rounded bg-muted/60"
          style={{ width: `${50 + (index * 11) % 40}%` }}
        />
      </div>
    </div>
  );
}

interface EmailListSkeletonProps {
  count?: number;
}

export function EmailListSkeleton({ count = 6 }: EmailListSkeletonProps) {
  return (
    <div className="flex-1 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <EmailSkeletonItem key={i} index={i} />
      ))}
    </div>
  );
}
