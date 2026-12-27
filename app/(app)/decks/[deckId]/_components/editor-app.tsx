'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { renameDeckAction } from '@/app/(app)/_actions/decks';
import { deckHref } from '@/domain/decks/keys';
import type {
  DeckDto,
  EditorMenuState,
  EditorPanelState,
  EditorSlideDto,
} from '@/domain/decks/types';
import { saveDeckSystemPromptAction } from '../_actions/system-prompt';
import { EditorHeader, type EditorSaveState } from './editor-header';
import { EditorMenu } from './editor-menu';
import { EditorSidePanel } from './editor-side-panel';
import { EditorStage } from './editor-stage';
import { EditorThumbnails } from './editor-thumbnails';

type EditorAppProps = {
  deck: DeckDto;
  slides: EditorSlideDto[];
  email: string;
  selectedSlideId: string | null;
  menu: EditorMenuState;
  panel: EditorPanelState;
};

export function EditorApp({
  deck,
  slides,
  email,
  selectedSlideId,
  menu,
  panel,
}: EditorAppProps) {
  const router = useRouter();
  const [saveState, setSaveState] = useState<EditorSaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);

  const selectedSlide =
    slides.find((slide) => slide.id === selectedSlideId) ?? slides[0] ?? null;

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

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EditorHeader
        folderId={deck.folderId}
        title={deck.title}
        email={email}
        saveState={saveState}
        saveError={saveError}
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
          onToggleMenu={() =>
            replaceEditorState({
              menu: menu === 'collapsed' ? 'expanded' : 'collapsed',
            })
          }
        />
        <EditorThumbnails
          slides={slides}
          selectedSlideId={selectedSlide?.id ?? null}
          onSelectSlide={(slideId) => replaceEditorState({ slideId })}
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
    </div>
  );
}
