'use client';

import { PointerActivationConstraints } from '@dnd-kit/dom';
import { move } from '@dnd-kit/helpers';
import { DragDropProvider, PointerSensor } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { EyeOffIcon, FileImageIcon, LockIcon } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { EditorSlideDto } from '@/domain/decks/types';
import { cn } from '@/lib/utils';

type EditorThumbnailsProps = {
  slides: EditorSlideDto[];
  selectedSlideId: string | null;
  onSelectSlide: (slideId: string) => void;
  onReorderSlides: (slideIds: string[]) => Promise<boolean>;
};

const MOUSE_SENSORS = [
  PointerSensor.configure({
    preventActivation: (event) => event.pointerType !== 'mouse',
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: 8 }),
    ],
  }),
];

function withDisplayOrder(slides: EditorSlideDto[]) {
  return slides.map((slide, index) => ({ ...slide, order: index + 1 }));
}

function slideIdsOf(slides: EditorSlideDto[]) {
  return slides.map((slide) => slide.id);
}

function sameSlideIds(left: EditorSlideDto[], right: EditorSlideDto[]) {
  return (
    left.length === right.length &&
    left.every((slide, index) => slide.id === right[index]?.id)
  );
}

type SortableThumbnailProps = {
  slide: EditorSlideDto;
  index: number;
  selected: boolean;
  onSelectSlide: (slideId: string) => void;
};

function SortableThumbnail({
  slide,
  index,
  selected,
  onSelectSlide,
}: SortableThumbnailProps) {
  const { ref, isDragging } = useSortable({
    id: slide.id,
    index,
  });

  return (
    <button
      ref={ref}
      type="button"
      aria-current={selected ? 'page' : undefined}
      aria-label={`第 ${slide.order} 页`}
      className={cn(
        'relative w-24 shrink-0 cursor-grab overflow-hidden rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30 lg:w-full',
        selected
          ? 'ring-2 ring-foreground/30'
          : 'ring-1 ring-border hover:ring-foreground/20',
        slide.hidden ? 'opacity-50' : undefined,
        isDragging ? 'cursor-grabbing opacity-70' : undefined,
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
      {slide.locked || slide.hidden ? (
        <span className="absolute top-1 right-1 flex gap-1">
          {slide.locked ? (
            <Badge variant="secondary" aria-label="已锁定">
              <LockIcon />
            </Badge>
          ) : null}
          {slide.hidden ? (
            <Badge variant="secondary" aria-label="已隐藏">
              <EyeOffIcon />
            </Badge>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}

export function EditorThumbnails({
  slides,
  selectedSlideId,
  onSelectSlide,
  onReorderSlides,
}: EditorThumbnailsProps) {
  const [orderedSlides, setOrderedSlides] = useState(() =>
    withDisplayOrder(slides),
  );
  const orderedSlidesRef = useRef(orderedSlides);
  const draggingRef = useRef(false);
  const snapshotRef = useRef(orderedSlides);
  orderedSlidesRef.current = orderedSlides;

  useEffect(() => {
    if (!draggingRef.current) {
      setOrderedSlides(withDisplayOrder(slides));
    }
  }, [slides]);

  return (
    <aside className="flex shrink-0 border-b lg:w-36 lg:flex-col lg:border-r lg:border-b-0">
      <p className="hidden px-3 py-2 text-xs text-muted-foreground lg:block">
        幻灯片
      </p>
      <ScrollArea className="min-h-0 w-full lg:flex-1">
        <DragDropProvider
          sensors={MOUSE_SENSORS}
          onDragStart={() => {
            draggingRef.current = true;
            snapshotRef.current = orderedSlidesRef.current;
          }}
          onDragOver={(event) => {
            setOrderedSlides((current) => {
              const nextSlides = withDisplayOrder(move(current, event));
              orderedSlidesRef.current = nextSlides;
              return nextSlides;
            });
          }}
          onDragEnd={(event) => {
            draggingRef.current = false;

            if (event.canceled) {
              setOrderedSlides(snapshotRef.current);
              orderedSlidesRef.current = snapshotRef.current;
              return;
            }

            const nextSlides = orderedSlidesRef.current;

            if (sameSlideIds(nextSlides, snapshotRef.current)) {
              return;
            }

            void onReorderSlides(slideIdsOf(nextSlides)).then((saved) => {
              if (!saved) {
                setOrderedSlides(withDisplayOrder(slides));
              }
            });
          }}
        >
          <div className="flex gap-2 px-2 py-2 lg:flex-col lg:pb-3">
            {orderedSlides.map((slide, index) => (
              <SortableThumbnail
                key={slide.id}
                slide={slide}
                index={index}
                selected={slide.id === selectedSlideId}
                onSelectSlide={onSelectSlide}
              />
            ))}
          </div>
        </DragDropProvider>
      </ScrollArea>
    </aside>
  );
}
