'use client';

import { FileImageIcon } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import type { EditorSlideDto } from '@/domain/decks/types';

type EditorStageProps = {
  slide: EditorSlideDto | null;
  canvasWidth: number;
  canvasHeight: number;
  systemPrompt: string;
  onSaveSystemPrompt: (systemPrompt: string) => Promise<boolean>;
};

export function EditorStage({
  slide,
  canvasWidth,
  canvasHeight,
  systemPrompt,
  onSaveSystemPrompt,
}: EditorStageProps) {
  const [draftPrompt, setDraftPrompt] = useState(systemPrompt);
  const onSaveSystemPromptRef = useRef(onSaveSystemPrompt);
  onSaveSystemPromptRef.current = onSaveSystemPrompt;

  useEffect(() => {
    setDraftPrompt(systemPrompt);
  }, [systemPrompt]);

  async function commitPrompt(nextValue = draftPrompt) {
    if (nextValue.trim() === systemPrompt) {
      setDraftPrompt(systemPrompt);
      return;
    }

    const saved = await onSaveSystemPromptRef.current(nextValue);
    if (!saved) {
      setDraftPrompt(systemPrompt);
    }
  }

  useEffect(() => {
    if (draftPrompt.trim() === systemPrompt) {
      return;
    }

    const timer = window.setTimeout(() => {
      void onSaveSystemPromptRef.current(draftPrompt).then((saved) => {
        if (!saved) {
          setDraftPrompt(systemPrompt);
        }
      });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [draftPrompt, systemPrompt]);

  return (
    <section className="flex min-h-112 min-w-0 flex-1 flex-col lg:min-h-0">
      <div className="flex min-h-0 flex-1 items-center justify-center p-3">
        <div className="flex aspect-video w-full max-w-5xl items-center justify-center overflow-hidden rounded-2xl bg-muted">
          {slide?.imageAssetId ? (
            <Image
              src={`/api/assets/${slide.imageAssetId}`}
              alt={slide ? `第 ${slide.order} 页` : '当前幻灯片'}
              width={canvasWidth}
              height={canvasHeight}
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
      </div>
      <Separator />
      <FieldGroup className="gap-2 p-3">
        <Field>
          <FieldLabel htmlFor="deck-system-prompt">系统提示词</FieldLabel>
          <Textarea
            id="deck-system-prompt"
            value={draftPrompt}
            placeholder="描述整份演示文稿的风格和约束"
            className="min-h-24"
            onChange={(event) => setDraftPrompt(event.target.value)}
            onBlur={(event) => {
              void commitPrompt(event.currentTarget.value);
            }}
          />
          <FieldDescription>
            保存后会用于后续生成。本页不会因为修改提示词而重绘。
          </FieldDescription>
        </Field>
      </FieldGroup>
    </section>
  );
}
