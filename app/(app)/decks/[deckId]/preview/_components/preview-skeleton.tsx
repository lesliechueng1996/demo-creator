import { Skeleton } from '@/components/ui/skeleton';

export function PreviewSkeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-black p-6">
      <Skeleton className="aspect-video w-full max-w-5xl" />
    </div>
  );
}
