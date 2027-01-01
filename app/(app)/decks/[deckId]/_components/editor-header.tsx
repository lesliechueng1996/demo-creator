'use client';

import { DownloadIcon, PlayIcon, Redo2Icon, Undo2Icon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { SignOutButton } from '@/app/(app)/_components/sign-out-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { previewHref } from '@/domain/decks/keys';
import { folderHref } from '@/domain/folders/tree';
import {
  formatJobProgress,
  isActiveJobStatus,
  type JobDto,
} from '@/domain/jobs/types';

export type EditorSaveState = 'saved' | 'saving' | 'error';

const SAVE_STATE_LABEL: Record<EditorSaveState, string> = {
  saved: '已保存',
  saving: '保存中',
  error: '保存失败',
};

type EditorHeaderProps = {
  deckId: string;
  folderId: string | null;
  title: string;
  email: string;
  selectedSlideId: string | null;
  saveState: EditorSaveState;
  saveError: string | null;
  job: JobDto | null;
  jobError: string | null;
  jobPending: boolean;
  onSaveTitle: (title: string) => Promise<boolean>;
  onStartStubJob: (failAt?: number) => Promise<void>;
  onCancelJob: () => Promise<void>;
  onRetryJob: () => Promise<void>;
};

export function EditorHeader({
  deckId,
  folderId,
  title,
  email,
  selectedSlideId,
  saveState,
  saveError,
  job,
  jobError,
  jobPending,
  onSaveTitle,
  onStartStubJob,
  onCancelJob,
  onRetryJob,
}: EditorHeaderProps) {
  const router = useRouter();
  const [draftTitle, setDraftTitle] = useState(title);
  const onSaveTitleRef = useRef(onSaveTitle);
  onSaveTitleRef.current = onSaveTitle;
  const jobActive = job ? isActiveJobStatus(job.status) : false;

  function startPreview() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }

    router.push(previewHref(deckId, selectedSlideId));
  }

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  async function commitTitle(nextValue = draftTitle) {
    const nextTitle = nextValue.trim();
    if (nextTitle === title) {
      setDraftTitle(title);
      return;
    }

    const saved = await onSaveTitleRef.current(nextTitle);
    if (!saved) {
      setDraftTitle(title);
    }
  }

  useEffect(() => {
    const nextTitle = draftTitle.trim();
    if (nextTitle === title) {
      return;
    }

    const timer = window.setTimeout(() => {
      void onSaveTitleRef.current(nextTitle).then((saved) => {
        if (!saved) {
          setDraftTitle(title);
        }
      });
    }, 600);

    return () => window.clearTimeout(timer);
  }, [draftTitle, title]);

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-3 py-2 md:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href={folderHref(folderId)} />}
        >
          返回资料库
        </Button>
        <Field className="min-w-0 max-w-md flex-1 gap-0">
          <FieldLabel htmlFor="deck-title" className="sr-only">
            演示文稿标题
          </FieldLabel>
          <Input
            id="deck-title"
            value={draftTitle}
            aria-invalid={saveState === 'error' && Boolean(saveError)}
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={(event) => {
              void commitTitle(event.currentTarget.value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
          />
        </Field>
        <p className="shrink-0 text-sm text-muted-foreground">
          {saveError ?? SAVE_STATE_LABEL[saveState]}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {job ? (
            <Badge
              variant={job.status === 'failed' ? 'destructive' : 'secondary'}
            >
              {formatJobProgress(job)}
            </Badge>
          ) : null}
          {jobError ? (
            <p className="max-w-xs truncate text-sm text-destructive">
              {jobError}
            </p>
          ) : null}
          {jobActive ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={jobPending}
              onClick={() => {
                void onCancelJob();
              }}
            >
              取消
            </Button>
          ) : null}
          {job?.status === 'failed' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={jobPending}
              onClick={() => {
                void onRetryJob();
              }}
            >
              重试
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={jobPending}
            onClick={() => {
              void onStartStubJob();
            }}
          >
            试运行
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={jobPending}
            onClick={() => {
              void onStartStubJob(5);
            }}
          >
            模拟失败
          </Button>
        </div>
        <Button type="button" variant="outline" size="sm" disabled>
          <Undo2Icon data-icon="inline-start" />
          撤销
        </Button>
        <Button type="button" variant="outline" size="sm" disabled>
          <Redo2Icon data-icon="inline-start" />
          重做
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={startPreview}
        >
          <PlayIcon data-icon="inline-start" />
          预览
        </Button>
        <Button type="button" variant="outline" size="sm" disabled>
          <DownloadIcon data-icon="inline-start" />
          导出
        </Button>
        <p className="hidden truncate text-sm text-muted-foreground lg:block">
          {email}
        </p>
        <SignOutButton />
      </div>
    </header>
  );
}
