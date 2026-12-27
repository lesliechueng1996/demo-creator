'use client';

import { ChevronRightIcon, FolderIcon, LibraryIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import {
  childFolders,
  folderAncestors,
  folderHref,
} from '@/domain/folders/tree';
import type { FolderDto } from '@/domain/folders/types';
import { cn } from '@/lib/utils';

type FolderTreeProps = {
  folders: FolderDto[];
  currentFolderId: string | null;
};

export function FolderTree({ folders, currentFolderId }: FolderTreeProps) {
  const roots = childFolders(folders, null);
  const ancestorIds = new Set(
    folderAncestors(folders, currentFolderId).map((folder) => folder.id),
  );

  return (
    <SidebarGroup>
      <SidebarGroupLabel>资料库</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/" />}
              isActive={currentFolderId === null}
            >
              <LibraryIcon />
              <span>资料库</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          {roots.map((folder) => (
            <FolderTreeNode
              key={folder.id}
              folder={folder}
              folders={folders}
              currentFolderId={currentFolderId}
              ancestorIds={ancestorIds}
            />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

function FolderTreeNode({
  folder,
  folders,
  currentFolderId,
  ancestorIds,
}: {
  folder: FolderDto;
  folders: FolderDto[];
  currentFolderId: string | null;
  ancestorIds: Set<string>;
}) {
  const children = childFolders(folders, folder.id);
  const isActive = currentFolderId === folder.id;
  const shouldExpand = ancestorIds.has(folder.id);
  const [open, setOpen] = useState(shouldExpand);

  useEffect(() => {
    if (shouldExpand) {
      setOpen(true);
    }
  }, [shouldExpand]);

  if (children.length === 0) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          render={<Link href={folderHref(folder.id)} />}
          isActive={isActive}
        >
          <FolderIcon />
          <span>{folder.name}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group/collapsible"
    >
      <SidebarMenuItem>
        <SidebarMenuButton
          render={<Link href={folderHref(folder.id)} />}
          isActive={isActive}
        >
          <FolderIcon />
          <span>{folder.name}</span>
        </SidebarMenuButton>
        <CollapsibleTrigger
          className="absolute top-1.5 right-1 flex size-5 items-center justify-center rounded-md text-sidebar-foreground"
          aria-label={open ? '折叠文件夹' : '展开文件夹'}
        >
          <ChevronRightIcon className="transition-transform group-data-open/collapsible:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {children.map((child) => (
              <FolderTreeSubNode
                key={child.id}
                folder={child}
                folders={folders}
                currentFolderId={currentFolderId}
                ancestorIds={ancestorIds}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

function FolderTreeSubNode({
  folder,
  folders,
  currentFolderId,
  ancestorIds,
}: {
  folder: FolderDto;
  folders: FolderDto[];
  currentFolderId: string | null;
  ancestorIds: Set<string>;
}) {
  const children = childFolders(folders, folder.id);
  const isActive = currentFolderId === folder.id;
  const shouldExpand = ancestorIds.has(folder.id);
  const [open, setOpen] = useState(shouldExpand);

  useEffect(() => {
    if (shouldExpand) {
      setOpen(true);
    }
  }, [shouldExpand]);

  if (children.length === 0) {
    return (
      <SidebarMenuSubItem>
        <SidebarMenuSubButton
          render={<Link href={folderHref(folder.id)} />}
          isActive={isActive}
        >
          <FolderIcon />
          <span>{folder.name}</span>
        </SidebarMenuSubButton>
      </SidebarMenuSubItem>
    );
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="group/collapsible"
    >
      <SidebarMenuSubItem>
        <div className="flex items-center gap-1">
          <SidebarMenuSubButton
            render={<Link href={folderHref(folder.id)} />}
            isActive={isActive}
            className="flex-1"
          >
            <FolderIcon />
            <span>{folder.name}</span>
          </SidebarMenuSubButton>
          <CollapsibleTrigger
            className="flex size-5 shrink-0 items-center justify-center rounded-md"
            aria-label="展开或折叠文件夹"
          >
            <ChevronRightIcon
              className={cn(
                'transition-transform group-data-open/collapsible:rotate-90',
              )}
            />
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <SidebarMenuSub>
            {children.map((child) => (
              <FolderTreeSubNode
                key={child.id}
                folder={child}
                folders={folders}
                currentFolderId={currentFolderId}
                ancestorIds={ancestorIds}
              />
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuSubItem>
    </Collapsible>
  );
}
