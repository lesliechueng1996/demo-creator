import 'server-only';

import { z } from 'zod';
import { BadRequestException } from '@/lib/http/errors';

const DECK_TITLE_MAX_LENGTH = 80;
const DECK_SYSTEM_PROMPT_MAX_LENGTH = 4000;
const INVALID_INPUT_MESSAGE = '请求内容无效。';
const INVALID_FOLDER_MESSAGE = '目标文件夹无效。';

export const deckTitleSchema = z
  .string({ error: '请输入演示文稿标题。' })
  .trim()
  .min(1, '请输入演示文稿标题。')
  .max(
    DECK_TITLE_MAX_LENGTH,
    `演示文稿标题不能超过 ${DECK_TITLE_MAX_LENGTH} 个字符。`,
  );

export const deckIdSchema = z
  .string({ error: '找不到这个演示文稿。' })
  .min(1, '找不到这个演示文稿。');

export const slideIdSchema = z
  .string({ error: '找不到这张幻灯片。' })
  .min(1, '找不到这张幻灯片。');

export const slideLockedSchema = z.boolean({ error: '锁定状态无效。' });

export const slideHiddenSchema = z.boolean({ error: '隐藏状态无效。' });

export const reorderSlideIdsSchema = z
  .array(slideIdSchema, { error: '幻灯片顺序无效。' })
  .min(1, '幻灯片顺序无效。');

export const deckSystemPromptSchema = z
  .string({ error: '系统提示词无效。' })
  .trim()
  .max(
    DECK_SYSTEM_PROMPT_MAX_LENGTH,
    `系统提示词不能超过 ${DECK_SYSTEM_PROMPT_MAX_LENGTH} 个字符。`,
  );

const folderIdValueSchema = z
  .union([z.string({ error: INVALID_FOLDER_MESSAGE }), z.null()], {
    error: INVALID_FOLDER_MESSAGE,
  })
  .transform((value) => (value ? value : null));

export const createDeckInputSchema = z.object(
  {
    title: deckTitleSchema,
    folderId: folderIdValueSchema
      .optional()
      .transform((value) => value ?? null),
  },
  { error: INVALID_INPUT_MESSAGE },
);

export const updateDeckInputSchema = z
  .object(
    {
      title: deckTitleSchema.optional(),
      folderId: folderIdValueSchema.optional(),
    },
    { error: INVALID_INPUT_MESSAGE },
  )
  .refine(
    (value) => value.title !== undefined || value.folderId !== undefined,
    '请提供要更新的演示文稿信息。',
  );

export function parseWithSchema<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? INVALID_INPUT_MESSAGE,
    );
  }

  return result.data;
}
