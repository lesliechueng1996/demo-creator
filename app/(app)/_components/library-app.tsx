'use client';

import { FolderIcon, MoreHorizontalIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState } from 'react';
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
import {
  childFolders,
  findFolder,
  folderAncestors,
  folderHref,
} from '@/domain/folders/tree';
import type { FolderDto } from '@/domain/folders/types';
import { folderRequest } from './folder-api';
import {
  FolderDeleteDialog,
  FolderMoveDialog,
  FolderNameDialog,
} from './folder-dialogs';
import { FolderTree } from './folder-tree';

type LibraryAppProps = {
  folders: FolderDto[];
  currentFolderId: string | null;
};

type DialogState =
  | { type: 'create' }
  | { type: 'rename'; folder: FolderDto }
  | { type: 'move'; folder: FolderDto }
  | { type: 'delete'; folder: FolderDto }
  | null;

export function LibraryApp({ folders, currentFolderId }: LibraryAppProps) {
  const router = useRouter();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentFolder = findFolder(folders, currentFolderId);
  const children = childFolders(folders, currentFolderId);
  const ancestors = folderAncestors(folders, currentFolderId);
  const isRootEmpty = currentFolderId === null && folders.length === 0;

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

  async function runAction(action: () => Promise<void>) {
    setPending(true);
    setError(null);

    try {
      await action();
      closeDialog();
      router.refresh();
    } catch (caught) {
      setPending(false);
      setError(
        caught instanceof Error ? caught.message : '操作失败，请稍后重试。',
      );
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
            <Button
              type="button"
              onClick={() => {
                setError(null);
                setDialog({ type: 'create' });
              }}
            >
              <PlusIcon data-icon="inline-start" />
              新建文件夹
            </Button>
          </div>

          {children.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FolderIcon />
                </EmptyMedia>
                <EmptyTitle>
                  {isRootEmpty ? '还没有文件夹' : '这个文件夹是空的'}
                </EmptyTitle>
                <EmptyDescription>
                  {isRootEmpty
                    ? '新建一个文件夹，用来整理演示文稿。'
                    : '可以在这里继续新建子文件夹。'}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setDialog({ type: 'create' });
                  }}
                >
                  <PlusIcon data-icon="inline-start" />
                  新建文件夹
                </Button>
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
                              onClick={() => {
                                setError(null);
                                setDialog({ type: 'rename', folder });
                              }}
                            >
                              重命名
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setError(null);
                                setDialog({ type: 'move', folder });
                              }}
                            >
                              移动
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => {
                                setError(null);
                                setDialog({ type: 'delete', folder });
                              }}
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
            </div>
          )}
        </div>
      </SidebarInset>

      <FolderNameDialog
        open={dialog?.type === 'create'}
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
          void runAction(async () => {
            await folderRequest('/api/folders', {
              method: 'POST',
              body: JSON.stringify({
                name,
                parentId: currentFolderId,
              }),
            });
          });
        }}
      />

      <FolderNameDialog
        open={dialog?.type === 'rename'}
        title="重命名文件夹"
        description="输入新的文件夹名称。"
        confirmLabel="保存"
        initialName={dialog?.type === 'rename' ? dialog.folder.name : ''}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(name) => {
          if (dialog?.type !== 'rename') {
            return;
          }

          const folderId = dialog.folder.id;
          void runAction(async () => {
            await folderRequest(`/api/folders/${folderId}`, {
              method: 'PATCH',
              body: JSON.stringify({ name }),
            });
          });
        }}
      />

      <FolderMoveDialog
        open={dialog?.type === 'move'}
        folder={dialog?.type === 'move' ? dialog.folder : null}
        folders={folders}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onSubmit={(parentId) => {
          if (dialog?.type !== 'move') {
            return;
          }

          const folderId = dialog.folder.id;
          void runAction(async () => {
            await folderRequest(`/api/folders/${folderId}`, {
              method: 'PATCH',
              body: JSON.stringify({ parentId }),
            });
          });
        }}
      />

      <FolderDeleteDialog
        open={dialog?.type === 'delete'}
        folder={dialog?.type === 'delete' ? dialog.folder : null}
        pending={pending}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            closeDialog();
          }
        }}
        onConfirm={() => {
          if (dialog?.type !== 'delete') {
            return;
          }

          const folder = dialog.folder;
          void runAction(async () => {
            await folderRequest(`/api/folders/${folder.id}`, {
              method: 'DELETE',
            });

            if (currentFolderId === folder.id) {
              router.push(folderHref(folder.parentId));
            }
          });
        }}
      />
    </SidebarProvider>
  );
}
