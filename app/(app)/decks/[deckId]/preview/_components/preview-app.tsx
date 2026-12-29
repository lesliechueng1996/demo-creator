'use client';

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FileImageIcon,
  XIcon,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { deckHref, previewHref } from '@/domain/decks/keys';
import type { DeckDto, EditorSlideDto } from '@/domain/decks/types';

type PreviewAppProps = {
  deck: DeckDto;
  slides: EditorSlideDto[];
  selectedSlideId: string | null;
  returnSlideId: string | null;
};

export function PreviewApp({
  deck,
  slides,
  selectedSlideId,
  returnSlideId,
}: PreviewAppProps) {
  const router = useRouter();
  const exitingRef = useRef(false);
  const wasFullscreenRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const currentIndex = slides.findIndex(
    (slide) => slide.id === selectedSlideId,
  );
  const currentSlide = currentIndex >= 0 ? slides[currentIndex] : null;
  const canGoPrevious = currentIndex > 0;
  const canGoNext = currentIndex >= 0 && currentIndex < slides.length - 1;

  const exitPreview = useCallback(() => {
    if (exitingRef.current) {
      return;
    }

    exitingRef.current = true;

    if (document.fullscreenElement) {
      void document.exitFullscreen();
    }

    router.push(
      deckHref(deck.id, {
        slideId: currentSlide?.id ?? returnSlideId,
      }),
    );
  }, [currentSlide?.id, deck.id, returnSlideId, router]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const nextSlide = slides[nextIndex];
      if (!nextSlide) {
        return;
      }

      router.replace(previewHref(deck.id, nextSlide.id));
    },
    [deck.id, router, slides],
  );

  const goPrevious = useCallback(() => {
    if (!canGoPrevious) {
      return;
    }

    goToIndex(currentIndex - 1);
  }, [canGoPrevious, currentIndex, goToIndex]);

  const goNext = useCallback(() => {
    if (!canGoNext) {
      return;
    }

    goToIndex(currentIndex + 1);
  }, [canGoNext, currentIndex, goToIndex]);

  const enterFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      return;
    }

    void document.documentElement.requestFullscreen().catch(() => undefined);
  }, []);

  useEffect(() => {
    function syncFullscreen() {
      const fullscreen = Boolean(document.fullscreenElement);
      setIsFullscreen(fullscreen);

      if (fullscreen) {
        wasFullscreenRef.current = true;
        return;
      }

      if (wasFullscreenRef.current) {
        exitPreview();
      }
    }

    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
    };
  }, [exitPreview]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        exitPreview();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrevious();
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exitPreview, goNext, goPrevious]);

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      {isFullscreen ? null : (
        <div className="flex shrink-0 justify-center p-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={enterFullscreen}
          >
            点击进入全屏
          </Button>
        </div>
      )}

      {currentSlide ? (
        <button
          type="button"
          className="flex min-h-0 flex-1 cursor-pointer items-center justify-center p-6"
          onClick={goNext}
          aria-label="下一页"
        >
          <div
            className="flex w-full max-w-6xl items-center justify-center overflow-hidden bg-muted"
            style={{
              aspectRatio: `${deck.canvasWidth} / ${deck.canvasHeight}`,
            }}
          >
            {currentSlide.imageAssetId ? (
              <Image
                src={`/api/assets/${currentSlide.imageAssetId}`}
                alt={`第 ${currentSlide.order} 页`}
                width={deck.canvasWidth}
                height={deck.canvasHeight}
                unoptimized
                className="size-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <FileImageIcon className="size-10" />
                <p className="text-sm">这一页还没有图片</p>
              </div>
            )}
          </div>
        </button>
      ) : (
        <Empty className="text-white">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileImageIcon />
            </EmptyMedia>
            <EmptyTitle>没有可预览的幻灯片</EmptyTitle>
            <EmptyDescription className="text-white/70">
              当前演示文稿的幻灯片都已隐藏。
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="secondary" onClick={exitPreview}>
              返回编辑器
            </Button>
          </EmptyContent>
        </Empty>
      )}

      {currentSlide ? (
        <div className="flex shrink-0 items-center justify-center gap-2 p-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!canGoPrevious}
            onClick={goPrevious}
          >
            <ChevronLeftIcon data-icon="inline-start" />
            上一页
          </Button>
          <p className="min-w-16 text-center text-sm text-white/70">
            {currentIndex + 1} / {slides.length}
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!canGoNext}
            onClick={goNext}
          >
            下一页
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={exitPreview}
          >
            <XIcon data-icon="inline-start" />
            退出
          </Button>
        </div>
      ) : null}
    </div>
  );
}
