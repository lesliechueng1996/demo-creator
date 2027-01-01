'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { renameDeckAction } from '@/app/(app)/_actions/decks';
import { deckHref } from '@/domain/decks/keys';
import type {
  DeckDto,
  EditorMenuState,
  EditorPanelState,
  EditorSlideDto,
} from '@/domain/decks/types';
import { isActiveJobStatus, type JobDto } from '@/domain/jobs/types';
import {
  cancelDeckJobAction,
  retryDeckJobAction,
  startDeckJobAction,
} from '../_actions/jobs';
import {
  addSlideAction,
  deleteSlideAction,
  reorderSlidesAction,
  setSlideHiddenAction,
  setSlideLockedAction,
} from '../_actions/slides';
import { saveDeckSystemPromptAction } from '../_actions/system-prompt';
import { EditorHeader, type EditorSaveState } from './editor-header';
import { EditorMenu } from './editor-menu';
import { EditorSidePanel } from './editor-side-panel';
import { EditorStage } from './editor-stage';
import { EditorThumbnails } from './editor-thumbnails';
import { SlideDeleteDialog } from './slide-delete-dialog';

type EditorAppProps = {
  deck: DeckDto;
  slides: EditorSlideDto[];
  email: string;
  selectedSlideId: string | null;
  menu: EditorMenuState;
  panel: EditorPanelState;
  initialJob: JobDto | null;
};

export function EditorApp({
  deck,
  slides,
  email,
  selectedSlideId,
  menu,
  panel,
  initialJob,
}: EditorAppProps) {
  const router = useRouter();
  const [saveState, setSaveState] = useState<EditorSaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [job, setJob] = useState<JobDto | null>(initialJob);
  const [jobError, setJobError] = useState<string | null>(null);
  const [jobPending, setJobPending] = useState(false);

  const selectedSlide =
    slides.find((slide) => slide.id === selectedSlideId) ?? slides[0] ?? null;
  const shouldPollJob = Boolean(job && isActiveJobStatus(job.status));

  useEffect(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    setJob(initialJob);
  }, [initialJob]);

  useEffect(() => {
    if (!shouldPollJob) {
      return;
    }

    let cancelled = false;

    async function pollCurrentJob() {
      try {
        const response = await fetch(`/api/decks/${deck.id}/jobs/current`, {
          cache: 'no-store',
        });
        if (!response.ok || cancelled) {
          return;
        }

        const payload = (await response.json()) as { job: JobDto | null };
        if (cancelled) {
          return;
        }

        setJob(payload.job);
        if (!payload.job || !isActiveJobStatus(payload.job.status)) {
          router.refresh();
        }
      } catch {
        // Keep the last known job state if a poll fails.
      }
    }

    const timer = window.setInterval(() => {
      void pollCurrentJob();
    }, 1000);
    void pollCurrentJob();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [deck.id, router, shouldPollJob]);

  function replaceEditorState(next: {
    slideId?: string | null;
    menu?: EditorMenuState;
    panel?: EditorPanelState;
  }) {
    router.replace(
      deckHref(deck.id, {
        slideId: next.slideId ?? selectedSlide?.id ?? null,
        menu: next.menu ?? menu,
        panel: next.panel ?? panel,
      }),
    );
  }

  async function runSave(
    action: () => Promise<{ ok: boolean; error?: string }>,
  ) {
    setSaveState('saving');
    setSaveError(null);

    try {
      const result = await action();
      if (!result.ok) {
        setSaveState('error');
        setSaveError(result.error ?? '保存失败');
        return false;
      }

      setSaveState('saved');
      return true;
    } catch {
      setSaveState('error');
      setSaveError('保存失败');
      return false;
    }
  }

  async function runSlideAction(
    action: () => Promise<{ ok: boolean; error?: string }>,
  ) {
    setPending(true);
    const saved = await runSave(action);
    setPending(false);
    return saved;
  }

  async function runJobAction(
    action: () => Promise<
      { ok: true; data: JobDto } | { ok: false; error: string }
    >,
  ) {
    setJobPending(true);
    setJobError(null);

    try {
      const result = await action();
      if (!result.ok) {
        setJobError(result.error);
        return;
      }

      setJob(result.data);
    } catch {
      setJobError('操作失败，请稍后重试。');
    } finally {
      setJobPending(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EditorHeader
        deckId={deck.id}
        folderId={deck.folderId}
        title={deck.title}
        email={email}
        selectedSlideId={selectedSlide?.id ?? null}
        saveState={saveState}
        saveError={saveError}
        job={job}
        jobError={jobError}
        jobPending={jobPending}
        onStartStubJob={(failAt) =>
          runJobAction(() =>
            startDeckJobAction(deck.id, {
              type: 'generate_deck',
              stub: true,
              failAt,
            }),
          )
        }
        onCancelJob={() => {
          if (!job) {
            return Promise.resolve();
          }

          return runJobAction(() => cancelDeckJobAction(deck.id, job.id));
        }}
        onRetryJob={() => {
          if (!job) {
            return Promise.resolve();
          }

          return runJobAction(() => retryDeckJobAction(deck.id, job.id));
        }}
        onSaveTitle={(title) =>
          runSave(async () => {
            const result = await renameDeckAction(deck.id, title);
            return result.ok
              ? { ok: true }
              : { ok: false, error: result.error };
          })
        }
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-auto lg:flex-row lg:overflow-hidden">
        <EditorMenu
          folderId={deck.folderId}
          menu={menu}
          slide={selectedSlide}
          slideCount={slides.length}
          pending={pending}
          onToggleMenu={() =>
            replaceEditorState({
              menu: menu === 'collapsed' ? 'expanded' : 'collapsed',
            })
          }
          onAddSlide={() => {
            if (!selectedSlide) {
              return;
            }

            void runSlideAction(async () => {
              const result = await addSlideAction(deck.id, selectedSlide.id);
              if (result.ok) {
                replaceEditorState({ slideId: result.data.slideId });
                return { ok: true };
              }

              return { ok: false, error: result.error };
            });
          }}
          onDeleteSlide={() => {
            setDeleteError(null);
            setDeleteOpen(true);
          }}
          onToggleLock={() => {
            if (!selectedSlide) {
              return;
            }

            void runSlideAction(async () => {
              const result = await setSlideLockedAction(
                deck.id,
                selectedSlide.id,
                !selectedSlide.locked,
              );
              return result.ok
                ? { ok: true }
                : { ok: false, error: result.error };
            });
          }}
          onToggleHide={() => {
            if (!selectedSlide) {
              return;
            }

            void runSlideAction(async () => {
              const result = await setSlideHiddenAction(
                deck.id,
                selectedSlide.id,
                !selectedSlide.hidden,
              );
              return result.ok
                ? { ok: true }
                : { ok: false, error: result.error };
            });
          }}
        />
        <EditorThumbnails
          slides={slides}
          selectedSlideId={selectedSlide?.id ?? null}
          onSelectSlide={(slideId) => replaceEditorState({ slideId })}
          onReorderSlides={(slideIds) =>
            runSlideAction(async () => {
              const result = await reorderSlidesAction(deck.id, slideIds);
              return result.ok
                ? { ok: true }
                : { ok: false, error: result.error };
            })
          }
        />
        <EditorStage
          slide={selectedSlide}
          canvasWidth={deck.canvasWidth}
          canvasHeight={deck.canvasHeight}
          systemPrompt={deck.systemPrompt}
          onSaveSystemPrompt={(systemPrompt) =>
            runSave(async () => {
              const result = await saveDeckSystemPromptAction(
                deck.id,
                systemPrompt,
              );
              return result.ok
                ? { ok: true }
                : { ok: false, error: result.error };
            })
          }
        />
        <EditorSidePanel
          panel={panel}
          onPanelChange={(nextPanel) =>
            replaceEditorState({ panel: nextPanel })
          }
        />
      </div>
      <SlideDeleteDialog
        open={deleteOpen}
        slideOrder={selectedSlide?.order ?? null}
        pending={pending}
        error={deleteError}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) {
            setDeleteError(null);
          }
        }}
        onConfirm={() => {
          if (!selectedSlide) {
            return;
          }

          void (async () => {
            setPending(true);
            setSaveState('saving');
            setSaveError(null);
            setDeleteError(null);

            try {
              const result = await deleteSlideAction(deck.id, selectedSlide.id);
              if (!result.ok) {
                setPending(false);
                setSaveState('error');
                setSaveError(result.error);
                setDeleteError(result.error);
                return;
              }

              setDeleteOpen(false);
              setSaveState('saved');
              setPending(false);
              replaceEditorState({ slideId: result.data.nextSlideId });
            } catch {
              setPending(false);
              setSaveState('error');
              setSaveError('保存失败');
              setDeleteError('保存失败');
            }
          })();
        }}
      />
    </div>
  );
}
