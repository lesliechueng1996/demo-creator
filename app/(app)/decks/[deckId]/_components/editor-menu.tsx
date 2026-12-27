'use client';

import {
  EyeOffIcon,
  LibraryIcon,
  LockIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { EditorMenuState } from '@/domain/decks/types';
import { folderHref } from '@/domain/folders/tree';
import { cn } from '@/lib/utils';

type EditorMenuProps = {
  folderId: string | null;
  menu: EditorMenuState;
  onToggleMenu: () => void;
};

const SLIDE_ACTIONS = [
  { label: '添加幻灯片', icon: PlusIcon },
  { label: '删除幻灯片', icon: Trash2Icon },
  { label: '锁定幻灯片', icon: LockIcon },
  { label: '隐藏幻灯片', icon: EyeOffIcon },
] as const;

export function EditorMenu({ folderId, menu, onToggleMenu }: EditorMenuProps) {
  const collapsed = menu === 'collapsed';

  return (
    <aside
      className={cn(
        'flex shrink-0 gap-2 overflow-x-auto border-b p-2 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0',
        collapsed ? 'lg:w-14' : 'lg:w-44',
      )}
    >
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size={collapsed ? 'icon' : 'sm'}
              className={
                collapsed
                  ? undefined
                  : 'max-lg:size-8 max-lg:px-0 lg:justify-start'
              }
              aria-label={collapsed ? '展开菜单' : '收起菜单'}
              onClick={onToggleMenu}
            />
          }
        >
          {collapsed ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
          {collapsed ? null : (
            <span className="hidden lg:inline">收起菜单</span>
          )}
        </TooltipTrigger>
        <TooltipContent>{collapsed ? '展开菜单' : '收起菜单'}</TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size={collapsed ? 'icon' : 'sm'}
              className={
                collapsed
                  ? undefined
                  : 'max-lg:size-8 max-lg:px-0 lg:justify-start'
              }
              nativeButton={false}
              render={<Link href={folderHref(folderId)} />}
              aria-label="资料库"
            />
          }
        >
          <LibraryIcon data-icon={collapsed ? undefined : 'inline-start'} />
          {collapsed ? null : <span className="hidden lg:inline">资料库</span>}
        </TooltipTrigger>
        <TooltipContent>资料库</TooltipContent>
      </Tooltip>

      <div className="flex gap-1 lg:flex-col">
        {collapsed ? null : (
          <p className="hidden px-2 text-xs text-muted-foreground lg:block">
            幻灯片
          </p>
        )}
        {SLIDE_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Tooltip key={action.label}>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size={collapsed ? 'icon' : 'sm'}
                    className={
                      collapsed
                        ? undefined
                        : 'max-lg:size-8 max-lg:px-0 lg:justify-start'
                    }
                    disabled
                    aria-label={action.label}
                  />
                }
              >
                <Icon data-icon={collapsed ? undefined : 'inline-start'} />
                {collapsed ? null : (
                  <span className="hidden lg:inline">{action.label}</span>
                )}
              </TooltipTrigger>
              <TooltipContent>{action.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </aside>
  );
}
