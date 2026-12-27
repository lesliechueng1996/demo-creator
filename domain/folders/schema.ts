import 'server-only';

import { z } from 'zod';
import { BadRequestException } from '@/lib/http/errors';

const FOLDER_NAME_MAX_LENGTH = 80;
const INVALID_INPUT_MESSAGE = '请求内容无效。';
const INVALID_PARENT_MESSAGE = '目标文件夹无效。';

export const folderNameSchema = z
  .string({ error: '请输入文件夹名称。' })
  .trim()
  .min(1, '请输入文件夹名称。')
  .max(
    FOLDER_NAME_MAX_LENGTH,
    `文件夹名称不能超过 ${FOLDER_NAME_MAX_LENGTH} 个字符。`,
  );

export const folderIdSchema = z
  .string({ error: '找不到这个文件夹。' })
  .min(1, '找不到这个文件夹。');

const parentIdValueSchema = z
  .union([z.string({ error: INVALID_PARENT_MESSAGE }), z.null()], {
    error: INVALID_PARENT_MESSAGE,
  })
  .transform((value) => (value ? value : null));

export const createFolderInputSchema = z.object(
  {
    name: folderNameSchema,
    parentId: parentIdValueSchema
      .optional()
      .transform((value) => value ?? null),
  },
  { error: INVALID_INPUT_MESSAGE },
);

export const updateFolderInputSchema = z
  .object(
    {
      name: folderNameSchema.optional(),
      parentId: parentIdValueSchema.optional(),
    },
    { error: INVALID_INPUT_MESSAGE },
  )
  .refine(
    (value) => value.name !== undefined || value.parentId !== undefined,
    '请提供要更新的文件夹信息。',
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
