'use client';

import { useEffect, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { DeckListItemDto } from '@/domain/decks/types';
import { childFolders } from '@/domain/folders/tree';
import type { FolderDto } from '@/domain/folders/types';
import { cn } from '@/lib/utils';

type DeckTitleDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  initialTitle?: string;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (title: string) => void;
};

export function DeckTitleDialog({
  open,
  title,
  description,
  confirmLabel,
  initialTitle = '',
  pending,
  error,
  onOpenChange,
  onSubmit,
}: DeckTitleDialogProps) {
  const [value, setValue] = useState(initialTitle);
  const trimmed = value.trim();
  const invalid = trimmed.length === 0;

  useEffect(() => {
    if (open) {
      setValue(initialTitle);
    }
  }, [initialTitle, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          className="flex flex-col gap-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!invalid && !pending) {
              onSubmit(trimmed);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field
              data-invalid={invalid && value.length > 0 ? true : undefined}
            >
              <FieldLabel htmlFor="deck-title">标题</FieldLabel>
              <Input
                id="deck-title"
                value={value}
                autoFocus
                aria-invalid={invalid && value.length > 0 ? true : undefined}
                onChange={(event) => setValue(event.target.value)}
              />
              {invalid && value.length > 0 ? (
                <FieldError>请输入演示文稿标题。</FieldError>
              ) : null}
            </Field>
          </FieldGroup>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
            <Button type="submit" disabled={invalid || pending}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type DeckMoveDialogProps = {
  open: boolean;
  deck: DeckListItemDto | null;
  folders: FolderDto[];
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (folderId: string | null) => void;
};

export function DeckMoveDialog({
  open,
  deck,
  folders,
  pending,
  error,
  onOpenChange,
  onSubmit,
}: DeckMoveDialogProps) {
  const [folderId, setFolderId] = useState<string | null>(null);
  const [shownDeck, setShownDeck] = useState(deck);
  const currentDeck = deck ?? shownDeck;

  useEffect(() => {
    if (deck) {
      setShownDeck(deck);
    }
  }, [deck]);

  useEffect(() => {
    if (open && currentDeck) {
      setFolderId(currentDeck.folderId);
    }
  }, [currentDeck, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>移动演示文稿</DialogTitle>
          <DialogDescription>
            选择要把「{currentDeck?.title ?? ''}」移动到的位置。
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-64 rounded-2xl border">
          <div className="flex flex-col gap-1 p-2">
            <MoveTargetButton
              label="资料库"
              selected={folderId === null}
              onSelect={() => setFolderId(null)}
            />
            <MoveTargetTree
              folders={folders}
              parentId={null}
              selectedId={folderId}
              depth={0}
              onSelect={setFolderId}
            />
          </div>
        </ScrollArea>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button
            type="button"
            disabled={pending || folderId === currentDeck?.folderId}
            onClick={() => onSubmit(folderId)}
          >
            移动
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MoveTargetTree({
  folders,
  parentId,
  selectedId,
  depth,
  onSelect,
}: {
  folders: FolderDto[];
  parentId: string | null;
  selectedId: string | null;
  depth: number;
  onSelect: (folderId: string) => void;
}) {
  return childFolders(folders, parentId).map((folder) => (
    <div key={folder.id} className="flex flex-col gap-1">
      <MoveTargetButton
        label={folder.name}
        selected={selectedId === folder.id}
        depth={depth + 1}
        onSelect={() => onSelect(folder.id)}
      />
      <MoveTargetTree
        folders={folders}
        parentId={folder.id}
        selectedId={selectedId}
        depth={depth + 1}
        onSelect={onSelect}
      />
    </div>
  ));
}

function MoveTargetButton({
  label,
  selected,
  depth = 0,
  onSelect,
}: {
  label: string;
  selected: boolean;
  depth?: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex h-8 items-center rounded-xl px-2 text-left text-sm',
        selected ? 'bg-muted text-foreground' : 'hover:bg-muted/70',
      )}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      <span className="truncate">{label}</span>
    </button>
  );
}

type DeckDeleteDialogProps = {
  open: boolean;
  deck: DeckListItemDto | null;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeckDeleteDialog({
  open,
  deck,
  pending,
  error,
  onOpenChange,
  onConfirm,
}: DeckDeleteDialogProps) {
  const [shownDeck, setShownDeck] = useState(deck);
  const currentDeck = deck ?? shownDeck;

  useEffect(() => {
    if (deck) {
      setShownDeck(deck);
    }
  }, [deck]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除演示文稿</AlertDialogTitle>
          <AlertDialogDescription>
            确定删除「{currentDeck?.title ?? ''}
            」吗？相关幻灯片也会一起删除，此操作不能撤销。
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            删除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
