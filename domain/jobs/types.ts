import type { JobStatus, JobType } from '@/lib/db/schema';

export type { JobStatus, JobType };

export const JOB_TYPES = [
  'research',
  'outline',
  'generate_deck',
  'generate_slide',
  'inpaint',
  'export',
] as const satisfies readonly JobType[];

export const JOB_STATUSES = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled',
] as const satisfies readonly JobStatus[];

export const CONTENT_MUTATING_JOB_TYPES = [
  'outline',
  'generate_deck',
  'generate_slide',
  'inpaint',
] as const satisfies readonly JobType[];

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  research: '检索',
  outline: '大纲',
  generate_deck: '生成',
  generate_slide: '生成幻灯片',
  inpaint: '局部重绘',
  export: '导出',
};

export const JOB_MUTEX_MESSAGE =
  '当前演示文稿已有生成任务在进行，请等待完成或取消后再试。';

export const JOB_INTERRUPTED_MESSAGE = '任务中断，请重试。';
export const JOB_UNIMPLEMENTED_MESSAGE = '该任务类型尚未实现。';
export const JOB_STUB_FAILED_MESSAGE = '试运行失败。';

export const STUB_JOB_STEPS = 10;
export const STUB_JOB_STEP_MS = 800;

export type JobDto = {
  id: string;
  deckId: string;
  type: JobType;
  status: JobStatus;
  progressCurrent: number;
  progressTotal: number;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StartDeckJobInput = {
  type: JobType;
  stub?: boolean;
  failAt?: number;
};

export function isContentMutatingJobType(type: JobType) {
  return (CONTENT_MUTATING_JOB_TYPES as readonly string[]).includes(type);
}

export function isActiveJobStatus(status: JobStatus) {
  return status === 'queued' || status === 'running';
}

export function formatJobProgress(job: JobDto) {
  const label = JOB_TYPE_LABEL[job.type];

  if (job.status === 'queued') {
    return `${label}排队中`;
  }

  if (job.status === 'running') {
    if (job.progressTotal > 0) {
      return `正在${label} ${job.progressCurrent}/${job.progressTotal}`;
    }

    return `正在${label}`;
  }

  if (job.status === 'failed') {
    return job.error ?? `${label}失败`;
  }

  return label;
}
