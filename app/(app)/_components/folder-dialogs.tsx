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
import { childFolders, descendantFolderIds } from '@/domain/folders/tree';
import type { FolderDto } from '@/domain/folders/types';
import { cn } from '@/lib/utils';

type FolderNameDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  initialName?: string;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void;
};

export function FolderNameDialog({
  open,
  title,
  description,
  confirmLabel,
  initialName = '',
  pending,
  error,
  onOpenChange,
  onSubmit,
}: FolderNameDialogProps) {
  const [name, setName] = useState(initialName);
  const trimmed = name.trim();
  const invalid = trimmed.length === 0;

  useEffect(() => {
    if (open) {
      setName(initialName);
    }
  }, [initialName, open]);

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
            <Field data-invalid={invalid && name.length > 0 ? true : undefined}>
              <FieldLabel htmlFor="folder-name">名称</FieldLabel>
              <Input
                id="folder-name"
                value={name}
                autoFocus
                aria-invalid={invalid && name.length > 0 ? true : undefined}
                onChange={(event) => setName(event.target.value)}
              />
              {invalid && name.length > 0 ? (
                <FieldError>请输入文件夹名称。</FieldError>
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

type FolderMoveDialogProps = {
  open: boolean;
  folder: FolderDto | null;
  folders: FolderDto[];
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (parentId: string | null) => void;
};

export function FolderMoveDialog({
  open,
  folder,
  folders,
  pending,
  error,
  onOpenChange,
  onSubmit,
}: FolderMoveDialogProps) {
  const [parentId, setParentId] = useState<string | null>(null);
  const [shownFolder, setShownFolder] = useState(folder);
  const currentFolder = folder ?? shownFolder;
  const blockedIds = currentFolder
    ? new Set([
        currentFolder.id,
        ...descendantFolderIds(folders, currentFolder.id),
      ])
    : new Set<string>();

  useEffect(() => {
    if (folder) {
      setShownFolder(folder);
    }
  }, [folder]);

  useEffect(() => {
    if (open && currentFolder) {
      setParentId(currentFolder.parentId);
    }
  }, [currentFolder, open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>移动文件夹</DialogTitle>
          <DialogDescription>
            选择要把「{currentFolder?.name ?? ''}」移动到的位置。
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-64 rounded-2xl border">
          <div className="flex flex-col gap-1 p-2">
            <MoveTargetButton
              label="资料库"
              selected={parentId === null}
              onSelect={() => setParentId(null)}
            />
            <MoveTargetTree
              folders={folders}
              parentId={null}
              blockedIds={blockedIds}
              selectedId={parentId}
              depth={0}
              onSelect={setParentId}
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
            disabled={pending || parentId === currentFolder?.parentId}
            onClick={() => onSubmit(parentId)}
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
  blockedIds,
  selectedId,
  depth,
  onSelect,
}: {
  folders: FolderDto[];
  parentId: string | null;
  blockedIds: Set<string>;
  selectedId: string | null;
  depth: number;
  onSelect: (folderId: string) => void;
}) {
  return childFolders(folders, parentId).map((folder) => {
    const blocked = blockedIds.has(folder.id);

    return (
      <div key={folder.id} className="flex flex-col gap-1">
        <MoveTargetButton
          label={folder.name}
          selected={selectedId === folder.id}
          disabled={blocked}
          depth={depth + 1}
          onSelect={() => onSelect(folder.id)}
        />
        {blocked ? null : (
          <MoveTargetTree
            folders={folders}
            parentId={folder.id}
            blockedIds={blockedIds}
            selectedId={selectedId}
            depth={depth + 1}
            onSelect={onSelect}
          />
        )}
      </div>
    );
  });
}

function MoveTargetButton({
  label,
  selected,
  disabled,
  depth = 0,
  onSelect,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  depth?: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex h-8 items-center rounded-xl px-2 text-left text-sm',
        selected ? 'bg-muted text-foreground' : 'hover:bg-muted/70',
        disabled ? 'cursor-not-allowed opacity-50' : null,
      )}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      <span className="truncate">{label}</span>
    </button>
  );
}

type FolderDeleteDialogProps = {
  open: boolean;
  folder: FolderDto | null;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function FolderDeleteDialog({
  open,
  folder,
  pending,
  error,
  onOpenChange,
  onConfirm,
}: FolderDeleteDialogProps) {
  const [shownFolder, setShownFolder] = useState(folder);
  const currentFolder = folder ?? shownFolder;

  useEffect(() => {
    if (folder) {
      setShownFolder(folder);
    }
  }, [folder]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>删除文件夹</AlertDialogTitle>
          <AlertDialogDescription>
            确定删除「{currentFolder?.name ?? ''}」吗？此操作不能撤销。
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
