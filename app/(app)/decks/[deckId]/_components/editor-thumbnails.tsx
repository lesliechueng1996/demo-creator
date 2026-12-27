'use client';

import { FileImageIcon } from 'lucide-react';
import Image from 'next/image';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { EditorSlideDto } from '@/domain/decks/types';
import { cn } from '@/lib/utils';

type EditorThumbnailsProps = {
  slides: EditorSlideDto[];
  selectedSlideId: string | null;
  onSelectSlide: (slideId: string) => void;
};

export function EditorThumbnails({
  slides,
  selectedSlideId,
  onSelectSlide,
}: EditorThumbnailsProps) {
  return (
    <aside className="flex shrink-0 border-b lg:w-36 lg:flex-col lg:border-r lg:border-b-0">
      <p className="hidden px-3 py-2 text-xs text-muted-foreground lg:block">
        幻灯片
      </p>
      <ScrollArea className="min-h-0 w-full lg:flex-1">
        <div className="flex gap-2 px-2 py-2 lg:flex-col lg:pb-3">
          {slides.map((slide) => {
            const selected = slide.id === selectedSlideId;
            return (
              <button
                key={slide.id}
                type="button"
                aria-current={selected ? 'page' : undefined}
                aria-label={`第 ${slide.order} 页`}
                className={cn(
                  'relative w-24 shrink-0 overflow-hidden rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30 lg:w-full',
                  selected
                    ? 'ring-2 ring-foreground/30'
                    : 'ring-1 ring-border hover:ring-foreground/20',
                )}
                onClick={() => onSelectSlide(slide.id)}
              >
                {slide.thumbnailAssetId ? (
                  <Image
                    src={`/api/assets/${slide.thumbnailAssetId}`}
                    alt=""
                    width={160}
                    height={90}
                    unoptimized
                    className="aspect-video w-full object-cover"
                  />
                ) : (
                  <span className="flex aspect-video w-full items-center justify-center bg-muted">
                    <FileImageIcon className="size-6 text-muted-foreground" />
                  </span>
                )}
                <Badge
                  variant={selected ? 'default' : 'secondary'}
                  className="absolute bottom-1 left-1"
                >
                  {slide.order}
                </Badge>
              </button>
            );
          })}
        </div>
      </ScrollArea>
    </aside>
  );
}
