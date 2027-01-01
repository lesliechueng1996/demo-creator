import 'server-only';

import { z } from 'zod';
import { BadRequestException } from '@/lib/http/errors';
import { JOB_TYPES, STUB_JOB_STEPS } from './types';

const INVALID_INPUT_MESSAGE = '请求内容无效。';

export const jobIdSchema = z
  .string({ error: '找不到这个任务。' })
  .min(1, '找不到这个任务。');

export const jobTypeSchema = z.enum(JOB_TYPES, { error: '任务类型无效。' });

export const startDeckJobInputSchema = z
  .object(
    {
      type: jobTypeSchema,
      stub: z.boolean({ error: '试运行参数无效。' }).optional(),
      failAt: z
        .number({ error: '失败步骤无效。' })
        .int('失败步骤无效。')
        .min(1, '失败步骤无效。')
        .max(STUB_JOB_STEPS, '失败步骤无效。')
        .optional(),
    },
    { error: INVALID_INPUT_MESSAGE },
  )
  .refine((value) => value.stub === true || value.failAt === undefined, {
    message: '只有试运行可以模拟失败。',
  });

export function parseWithSchema<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? INVALID_INPUT_MESSAGE,
    );
  }

  return result.data;
}
