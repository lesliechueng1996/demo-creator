'use client';

import {
  FileImageIcon,
  FolderIcon,
  MoreHorizontalIcon,
  PlusIcon,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState } from 'react';
import {
  createDeckAction,
  deleteDeckAction,
  moveDeckAction,
  renameDeckAction,
} from '@/app/(app)/_actions/decks';
import {
  createFolderAction,
  deleteFolderAction,
  moveFolderAction,
  renameFolderAction,
} from '@/app/(app)/_actions/folders';
import type { ActionResult } from '@/app/(app)/_actions/result';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Sidebar,
  SidebarContent,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { deckHref } from '@/domain/decks/keys';
import type { DeckListItemDto } from '@/domain/decks/types';
import {
  childFolders,
  findFolder,
  folderAncestors,
  folderHref,
} from '@/domain/folders/tree';
import type { FolderDto } from '@/domain/folders/types';
import {
  DeckDeleteDialog,
  DeckMoveDialog,
  DeckTitleDialog,
} from './deck-dialogs';
import {
  FolderDeleteDialog,
  FolderMoveDialog,
  FolderNameDialog,
} from './folder-dialogs';
import { FolderTree } from './folder-tree';

type LibraryAppProps = {
  folders: FolderDto[];
  decks: DeckListItemDto[];
  currentFolderId: string | null;
};

type DialogState =
  | { type: 'create-folder' }
  | { type: 'rename-folder'; folder: FolderDto }
  | { type: 'move-folder'; folder: FolderDto }
  | { type: 'delete-folder'; folder: FolderDto }
  | { type: 'create-deck' }
  | { type: 'rename-deck'; deck: DeckListItemDto }
  | { type: 'move-deck'; deck: DeckListItemDto }
  | { type: 'delete-deck'; deck: DeckListItemDto }
  | null;

function formatUpdatedAt(value: string) {
  return new Date(value).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LibraryApp({
  folders,
  decks,
  currentFolderId,
}: LibraryAppProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentFolder = findFolder(folders, currentFolderId);
  const children = childFolders(folders, currentFolderId);
  const ancestors = folderAncestors(folders, currentFolderId);
  const isEmpty = children.length === 0 && decks.length === 0;
  const isRootEmpty = currentFolderId === null && isEmpty;

  const breadcrumbItems = useMemo(
    () => [
      { id: null as string | null, name: '资料库' },
      ...ancestors.map((folder) => ({ id: folder.id, name: folder.name })),
    ],
    [ancestors],
  );

  function closeDialog() {
    setDialog(null);
    setError(null);
    setPending(false);
  }

  function openDialog(next: DialogState) {
    setError(null);
    setDialog(next);
  }

  async function runAction(action: () => Promise<ActionResult<unknown>>) {
    setPending(true);
    setError(null);

    try {
      const result = await action();
      if (!result.ok) {
        setPending(false);
        setError(result.error);
        return result;
      }

      closeDialog();
      return result;
    } catch {
      setPending(false);
      setError('操作失败，请稍后重试。');
      return { ok: false as const, error: '操作失败，请稍后重试。' };
    }
  }

  return (
    <SidebarProvider className="relative h-full min-h-0">
      <Sidebar className="absolute! inset-y-0! h-full!">
        <SidebarContent>
          <FolderTree folders={folders} currentFolderId={currentFolderId} />
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <SidebarTrigger />
              <Breadcrumb>
                <BreadcrumbList>
                  {breadcrumbItems.map((item, index) => {
                    const isLast = index === breadcrumbItems.length - 1;

                    return (
                      <Fragment key={item.id ?? 'root'}>
                        {index > 0 ? <BreadcrumbSeparator /> : null}
                        <BreadcrumbItem>
                          {isLast ? (
                            <BreadcrumbPage>{item.name}</BreadcrumbPage>
                          ) : (
                            <BreadcrumbLink
                              render={<Link href={folderHref(item.id)} />}
                            >
                              {item.name}
                            </BreadcrumbLink>
                          )}
                        </BreadcrumbItem>
                      </Fragment>
                    );
                  })}
                </BreadcrumbList>
              </Breadcrumb>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => openDialog({ type: 'create-folder' })}
              >
                <PlusIcon data-icon="inline-start" />
                新建文件夹
              </Button>
              <Button
                type="button"
                onClick={() => openDialog({ type: 'create-deck' })}
              >
                <PlusIcon data-icon="inline-start" />
                新建演示文稿
              </Button>
            </div>
          </div>

          {isEmpty ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderIcon />
                </EmptyMedia>
                <EmptyTitle>
                  {isRootEmpty ? '还没有内容' : '这个文件夹是空的'}
                </EmptyTitle>
                <EmptyDescription>
                  {isRootEmpty
                    ? '新建文件夹或演示文稿，开始整理资料库。'
                    : '可以在这里继续新建文件夹或演示文稿。'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openDialog({ type: 'create-folder' })}
                  >
                    <PlusIcon data-icon="inline-start" />
                    新建文件夹
                  </Button>
                  <Button
                    type="button"
                    onClick={() => openDialog({ type: 'create-deck' })}
                  >
                    <PlusIcon data-icon="inline-start" />
                    新建演示文稿
                  </Button>
                </div>
              </EmptyContent>
            </Empty>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {children.map((folder) => (
                <Card key={folder.id} size="sm" className="relative">
                  <CardHeader>
                    <CardAction>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`${folder.name} 的操作`}
                            />
                          }
                        >
                          <MoreHorizontalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              onClick={() =>
                                openDialog({ type: 'rename-folder', folder })
                              }
                            >
                              重命名
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                openDialog({ type: 'move-folder', folder })
                              }
                            >
                              移动
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() =>
                                openDialog({ type: 'delete-folder', folder })
                              }
                            >
                              删除
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </CardAction>
                  </CardHeader>
                  <Link
                    href={folderHref(folder.id)}
                    className="flex flex-1 flex-col"
                  >
                    <CardContent className="flex flex-1 items-center justify-center py-6">
                      <FolderIcon className="size-10 text-muted-foreground" />
                    </CardContent>
                    <CardFooter>
                      <CardTitle className="truncate">{folder.name}</CardTitle>
                    </CardFooter>
                  </Link>
                </Card>
              ))}
              {decks.map((deck) => (
                <Card key={deck.id} size="sm" className="relative">
                  <CardHeader>
                    <CardAction>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`${deck.title} 的操作`}
                            />
                          }
                        >
                          <MoreHorizontalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuGroup>
                            <DropdownMenuItem
                              onClick={() =>
                                openDialog({ type: 'rename-deck', deck })
                              }
                            >
                              重命名
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                openDialog({ type: 'move-deck', deck })
                              }
                            >
                              移动
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() =>
                                openDialog({ type: 'delete-deck', deck })
                              }
                            >
                              删除
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </CardAction>
                  </CardHeader>
                  <Link
                    href={deckHref(deck.id)}
                    className="flex flex-1 flex-col"
                  >
                    <CardContent className="flex flex-1 items-center justify-center overflow-hidden py-4">
                      {deck.coverAssetId ? (
                        <Image
                          src={`/api/assets/${deck.coverAssetId}`}
                          alt=""
                          width={320}
                          height={180}
                          unoptimized
                          className="aspect-video w-full rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted">
                          <FileImageIcon className="size-10 text-muted-foreground" />
                        </div>
                      )}
                    </CardContent>
                    <CardFooter className="flex-col items-start gap-1">
                      <CardTitle className="w-full truncate">
                        {deck.title}
                      </CardTitle>
                      <CardDescription>
                        {deck.slideCount} 页 · {formatUpdatedAt(deck.updatedAt)}
                      </CardDescription>
                    </CardFooter>
                  </Link>
                </Card>
              ))}
            </div>
          )}
        </div>
      </SidebarInset>

      <FolderNameDialog
        open={dialog?.type === 'create-folder'}
        title="新建文件夹"
        description={
          currentFolder
            ? `将在「${currentFolder.name}」中创建文件夹。`
            : '将在资料库根目录创建文件夹。'
        }
        confirmLabel="创建"
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(name) => {
          void runAction(() =>
            createFolderAction({
              name,
              parentId: currentFolderId,
            }),
          );
        }}
      />

      <FolderNameDialog
        open={dialog?.type === 'rename-folder'}
        title="重命名文件夹"
        description="输入新的文件夹名称。"
        confirmLabel="保存"
        initialName={dialog?.type === 'rename-folder' ? dialog.folder.name : ''}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(name) => {
          if (dialog?.type !== 'rename-folder') {
            return;
          }

          const folderId = dialog.folder.id;
          void runAction(() => renameFolderAction(folderId, name));
        }}
      />

      <FolderMoveDialog
        open={dialog?.type === 'move-folder'}
        folder={dialog?.type === 'move-folder' ? dialog.folder : null}
        folders={folders}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(parentId) => {
          if (dialog?.type !== 'move-folder') {
            return;
          }

          const folderId = dialog.folder.id;
          void runAction(() => moveFolderAction(folderId, parentId));
        }}
      />

      <FolderDeleteDialog
        open={dialog?.type === 'delete-folder'}
        folder={dialog?.type === 'delete-folder' ? dialog.folder : null}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onConfirm={() => {
          if (dialog?.type !== 'delete-folder') {
            return;
          }

          const folder = dialog.folder;
          void runAction(async () => {
            const result = await deleteFolderAction(folder.id);
            if (result.ok && currentFolderId === folder.id) {
              router.push(folderHref(folder.parentId));
            }
            return result;
          });
        }}
      />

      <DeckTitleDialog
        open={dialog?.type === 'create-deck'}
        title="新建演示文稿"
        description={
          currentFolder
            ? `将在「${currentFolder.name}」中创建演示文稿。`
            : '将在资料库根目录创建演示文稿。'
        }
        confirmLabel="创建"
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(title) => {
          void runAction(async () => {
            const result = await createDeckAction({
              title,
              folderId: currentFolderId,
            });
            if (result.ok) {
              router.push(deckHref(result.data.id));
            }
            return result;
          });
        }}
      />

      <DeckTitleDialog
        open={dialog?.type === 'rename-deck'}
        title="重命名演示文稿"
        description="输入新的演示文稿标题。"
        confirmLabel="保存"
        initialTitle={dialog?.type === 'rename-deck' ? dialog.deck.title : ''}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(title) => {
          if (dialog?.type !== 'rename-deck') {
            return;
          }

          const deckId = dialog.deck.id;
          void runAction(() => renameDeckAction(deckId, title));
        }}
      />

      <DeckMoveDialog
        open={dialog?.type === 'move-deck'}
        deck={dialog?.type === 'move-deck' ? dialog.deck : null}
        folders={folders}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(folderId) => {
          if (dialog?.type !== 'move-deck') {
            return;
          }

          const deckId = dialog.deck.id;
          void runAction(() => moveDeckAction(deckId, folderId));
        }}
      />

      <DeckDeleteDialog
        open={dialog?.type === 'delete-deck'}
        deck={dialog?.type === 'delete-deck' ? dialog.deck : null}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onConfirm={() => {
          if (dialog?.type !== 'delete-deck') {
            return;
          }

          const deckId = dialog.deck.id;
          void runAction(() => deleteDeckAction(deckId));
        }}
      />
    </SidebarProvider>
  );
}
