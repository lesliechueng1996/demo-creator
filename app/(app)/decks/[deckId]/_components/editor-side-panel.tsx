'use client';

import { ListIcon, MessageSquareIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { EditorPanelState } from '@/domain/decks/types';

type EditorSidePanelProps = {
  panel: EditorPanelState;
  onPanelChange: (panel: EditorPanelState) => void;
};

export function EditorSidePanel({
  panel,
  onPanelChange,
}: EditorSidePanelProps) {
  return (
    <aside className="flex min-h-72 w-full shrink-0 flex-col border-t lg:min-h-0 lg:w-72 lg:border-t-0 lg:border-l">
      <Tabs
        value={panel}
        onValueChange={(value) => {
          if (value === 'chat' || value === 'outline') {
            onPanelChange(value);
          }
        }}
        className="flex min-h-0 flex-1 gap-0"
      >
        <div className="border-b p-2">
          <TabsList className="w-full">
            <TabsTrigger value="chat">聊天</TabsTrigger>
            <TabsTrigger value="outline">大纲</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="chat" className="flex min-h-0 flex-1 p-3">
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageSquareIcon />
              </EmptyMedia>
              <EmptyTitle>还没有对话</EmptyTitle>
              <EmptyDescription>
                聊天会在后续步骤接入，现在可以先查看布局。
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </TabsContent>
        <TabsContent value="outline" className="flex min-h-0 flex-1 p-3">
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ListIcon />
              </EmptyMedia>
              <EmptyTitle>还没有大纲</EmptyTitle>
              <EmptyDescription>当前页大纲会在后续步骤接入。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </TabsContent>
      </Tabs>
    </aside>
  );
}
