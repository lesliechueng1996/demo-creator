import { Skeleton } from '@/components/ui/skeleton';

export function EditorSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="flex min-h-0 flex-1">
        <Skeleton className="m-3 h-auto w-14 rounded-2xl md:w-44" />
        <Skeleton className="my-3 h-auto w-24 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-3">
          <Skeleton className="aspect-video w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Skeleton className="m-3 hidden h-auto w-72 rounded-2xl md:block" />
      </div>
    </div>
  );
}
