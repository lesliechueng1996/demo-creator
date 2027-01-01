import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/** 演示文稿状态：drafting 草稿中，ready 已就绪 */
export type DeckStatus = 'drafting' | 'ready';

/** 幻灯片版本来源：generate 生成，inpaint 局部重绘，restore 恢复，placeholder 占位 */
export type SlideVersionSource =
  | 'generate'
  | 'inpaint'
  | 'restore'
  | 'placeholder';

/** 单页内容大纲，不是渲染后的图片 */
export type SlideOutline = {
  /** 预期幻灯片标题，会写入生图提示词 */
  title: string;
  /** 本页要点 */
  bullets: string[];
  /** 给生图模型的版式或视觉提示，不作为正文印出 */
  suggestedVisual: string;
  /** 本页引用的来源 */
  citations: Array<{
    /** 来源标题，展示在大纲和聊天中 */
    title: string;
    /** 来源链接，允许为空 */
    url: string | null;
    /** 检索摘录 */
    snippet: string;
    /** 后续 research_source 行的可选 id */
    sourceId?: string;
  }>;
};

/** 后台任务类型 */
export type JobType =
  | 'research'
  | 'outline'
  | 'generate_deck'
  | 'generate_slide'
  | 'inpaint'
  | 'export';

/** 后台任务状态 */
export type JobStatus =
  | 'queued'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'cancelled';

/** 后台任务载荷；本 story 只使用试运行字段，后续可扩展 */
export type JobPayload = {
  stub?: boolean;
  failAt?: number;
  slideId?: string;
};

/** 撤销命令类型 */
export type CommandType =
  | 'slide.add'
  | 'slide.delete'
  | 'slide.reorder'
  | 'slide.lock'
  | 'slide.hide'
  | 'slide.outline'
  | 'deck.system_prompt'
  | 'deck.template'
  | 'slide.regenerate'
  | 'slide.inpaint';

/** 局部重绘的选区矩形 */
export type SlideSelectionRect = {
  /** 选区左上角 x */
  x: number;
  /** 选区左上角 y */
  y: number;
  /** 选区宽度 */
  width: number;
  /** 选区高度 */
  height: number;
};

/** 命令正向操作载荷 */
export type CommandPayload =
  | {
      /** 新增幻灯片 id */
      slideId: string;
      /** 插入位置，从 1 开始 */
      order: number;
      /** 初始大纲 */
      outline: SlideOutline;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
    }
  | {
      /** 重排后的幻灯片 id 顺序 */
      slideIds: string[];
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 锁定状态 */
      locked: boolean;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 隐藏状态 */
      hidden: boolean;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 新大纲 */
      outline: SlideOutline;
    }
  | {
      /** 新的整稿系统提示词 */
      systemPrompt: string;
    }
  | {
      /** 新模板 id，空表示未选模板 */
      templateId: string | null;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 操作前的当前版本 id */
      fromVersionId: string;
      /** 操作后的当前版本 id */
      toVersionId: string;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 操作前的当前版本 id */
      fromVersionId: string;
      /** 操作后的当前版本 id */
      toVersionId: string;
      /** 局部重绘选区 */
      selection: SlideSelectionRect;
    };

/** 命令撤销操作载荷 */
export type CommandInversePayload =
  | {
      /** 要移除的幻灯片 id */
      slideId: string;
    }
  | {
      /** 删除前的顺序 */
      order: number;
      /** 删除前是否锁定 */
      locked: boolean;
      /** 删除前是否隐藏 */
      hidden: boolean;
      /** 删除前的大纲 */
      outline: SlideOutline;
      /** 删除前的当前版本 id */
      currentVersionId: string | null;
    }
  | {
      /** 重排前的幻灯片 id 顺序 */
      slideIds: string[];
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 撤销后的锁定状态 */
      locked: boolean;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 撤销后的隐藏状态 */
      hidden: boolean;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 撤销后恢复的大纲 */
      outline: SlideOutline;
    }
  | {
      /** 撤销后恢复的系统提示词 */
      systemPrompt: string;
    }
  | {
      /** 撤销后恢复的模板 id */
      templateId: string | null;
    }
  | {
      /** 目标幻灯片 id */
      slideId: string;
      /** 撤销后指回的当前版本 id */
      currentVersionId: string;
    };

/** 资料库文件夹，可嵌套；parent_id 为空表示位于根目录 */
export const folder = pgTable(
  'folder',
  {
    /** 文件夹主键 */
    id: text('id').primaryKey(),
    /** 所属用户 id，由应用层校验，数据库不加外键 */
    userId: text('user_id').notNull(),
    /** 父文件夹 id，空表示资料库根目录，由应用层校验 */
    parentId: text('parent_id'),
    /** 文件夹名称 */
    name: text('name').notNull(),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
    /** 最近更新时间 */
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index('folder_userId_idx').on(table.userId),
    index('folder_userId_parentId_idx').on(table.userId, table.parentId),
  ],
);

/** 演示文稿；folder_id 为空表示位于资料库根目录 */
export const deck = pgTable(
  'deck',
  {
    /** 演示文稿主键 */
    id: text('id').primaryKey(),
    /** 所属用户 id，由应用层校验，数据库不加外键 */
    userId: text('user_id').notNull(),
    /** 所在文件夹 id，空表示资料库根目录，由应用层校验 */
    folderId: text('folder_id'),
    /** 资料库和编辑器中显示的标题 */
    title: text('title').notNull(),
    /** 模板 id，模板表尚未落地，允许为空，由应用层校验 */
    templateId: text('template_id'),
    /** 画布宽度，默认 1920 */
    canvasWidth: integer('canvas_width').default(1920).notNull(),
    /** 画布高度，默认 1080 */
    canvasHeight: integer('canvas_height').default(1080).notNull(),
    /** 整稿生图系统提示词 */
    systemPrompt: text('system_prompt').default('').notNull(),
    /** 状态：drafting 草稿中，ready 已就绪 */
    status: text('status').$type<DeckStatus>().default('drafting').notNull(),
    /** 起草大纲时的原始模糊需求，可为空 */
    brief: text('brief'),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
    /** 最近更新时间，资料库列表按此排序 */
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index('deck_userId_updatedAt_idx').on(table.userId, table.updatedAt),
    index('deck_folderId_idx').on(table.folderId),
  ],
);

/** 幻灯片页槽；当前展示内容由 current_version_id 指向的版本决定 */
export const slide = pgTable(
  'slide',
  {
    /** 幻灯片主键 */
    id: text('id').primaryKey(),
    /** 所属演示文稿 id，由应用层校验，数据库不加外键 */
    deckId: text('deck_id').notNull(),
    /** 页序，从 1 开始；暂不对 deck_id + order 做唯一约束，便于后续重排 */
    order: integer('order').notNull(),
    /** 是否锁定；锁定后大纲只读，生成和局部重绘不可覆盖 */
    locked: boolean('locked').default(false).notNull(),
    /** 是否隐藏；隐藏页仍留在编辑器中，预览和导出时跳过 */
    hidden: boolean('hidden').default(false).notNull(),
    /** 本页内容大纲 JSON，编辑大纲不会改写 slide_version */
    outline: jsonb('outline').$type<SlideOutline>().notNull(),
    /** 当前展示的版本 id，可为空，由应用层校验必须属于本页 */
    currentVersionId: text('current_version_id'),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
    /** 最近更新时间 */
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index('slide_deckId_order_idx').on(table.deckId, table.order)],
);

/** 幻灯片版本快照；重新生成和局部重绘会插入新行，旧行留给撤销 */
export const slideVersion = pgTable(
  'slide_version',
  {
    /** 版本主键 */
    id: text('id').primaryKey(),
    /** 所属幻灯片 id，由应用层校验，数据库不加外键 */
    slideId: text('slide_id').notNull(),
    /** 该页内的版本号，从 1 开始 */
    version: integer('version').notNull(),
    /** 内容图对象键，合成模板装饰之前；占位版本可为空 */
    contentKey: text('content_key'),
    /** 合成装饰后的成图对象键，供编辑器、预览和导出使用；占位版本可为空 */
    composedKey: text('composed_key'),
    /** 缩略图对象键；占位版本可为空 */
    thumbnailKey: text('thumbnail_key'),
    /** 实际发给生图模型的提示词；占位版本可为空 */
    prompt: text('prompt'),
    /** 版本来源：generate / inpaint / restore / placeholder */
    source: text('source').$type<SlideVersionSource>().notNull(),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    unique('slide_version_slideId_version_uidx').on(
      table.slideId,
      table.version,
    ),
  ],
);

/** 对象存储文件元数据；二进制内容保存在 RustFS，不进 Postgres */
export const asset = pgTable(
  'asset',
  {
    /** 资源主键 */
    id: text('id').primaryKey(),
    /** 所属用户 id，由应用层校验，数据库不加外键 */
    userId: text('user_id').notNull(),
    /** 所属演示文稿 id，可为空，由应用层校验 */
    deckId: text('deck_id'),
    /** 所属幻灯片版本 id，可为空，由应用层校验 */
    slideVersionId: text('slide_version_id'),
    /** 对象存储键，全局唯一 */
    objectKey: text('object_key').notNull().unique(),
    /** MIME 类型 */
    mimeType: text('mime_type').notNull(),
    /** 图片宽度，非图片资源可为空 */
    width: integer('width'),
    /** 图片高度，非图片资源可为空 */
    height: integer('height'),
    /** 文件字节大小 */
    byteSize: integer('byte_size').notNull(),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('asset_userId_idx').on(table.userId),
    index('asset_deckId_idx').on(table.deckId),
    index('asset_slideVersionId_idx').on(table.slideVersionId),
  ],
);

/** 演示文稿撤销命令；行结构现在冻结，供后续撤销重做使用 */
export const command = pgTable(
  'command',
  {
    /** 命令主键 */
    id: text('id').primaryKey(),
    /** 所属演示文稿 id，由应用层校验，数据库不加外键 */
    deckId: text('deck_id').notNull(),
    /** 该演示文稿内递增的命令序号 */
    seq: integer('seq').notNull(),
    /** 命令类型 */
    type: text('type').$type<CommandType>().notNull(),
    /** 正向操作载荷 */
    payload: jsonb('payload').$type<CommandPayload>().notNull(),
    /** 撤销操作载荷 */
    inversePayload: jsonb('inverse_payload')
      .$type<CommandInversePayload>()
      .notNull(),
    /** 受影响的版本 id 列表，默认空数组 */
    affectedVersionIds: jsonb('affected_version_ids')
      .$type<string[]>()
      .default([])
      .notNull(),
    /** 撤销时间，空表示尚未撤销 */
    undoneAt: timestamp('undone_at'),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    unique('command_deckId_seq_uidx').on(table.deckId, table.seq),
    index('command_deckId_seq_idx').on(table.deckId, table.seq),
  ],
);

/** 演示文稿后台任务；进度用 progress_current / progress_total 表示 */
export const job = pgTable(
  'job',
  {
    /** 任务主键 */
    id: text('id').primaryKey(),
    /** 所属演示文稿 id，由应用层校验，数据库不加外键 */
    deckId: text('deck_id').notNull(),
    /** 任务类型 */
    type: text('type').$type<JobType>().notNull(),
    /** 任务状态 */
    status: text('status').$type<JobStatus>().notNull(),
    /** 已完成步数 */
    progressCurrent: integer('progress_current').default(0).notNull(),
    /** 总步数；为 0 时顶栏可不显示分数 */
    progressTotal: integer('progress_total').default(0).notNull(),
    /** 失败时的错误信息 */
    error: text('error'),
    /** 任务载荷 */
    payload: jsonb('payload').$type<JobPayload>().default({}).notNull(),
    /** 创建时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
    /** 最近更新时间 */
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    /** 开始执行时间 */
    startedAt: timestamp('started_at'),
    /** 结束时间 */
    finishedAt: timestamp('finished_at'),
  },
  (table) => [
    index('job_deckId_createdAt_idx').on(table.deckId, table.createdAt),
    index('job_status_createdAt_idx').on(table.status, table.createdAt),
    uniqueIndex('job_deck_mutating_inflight_uidx')
      .on(table.deckId)
      .where(
        sql`${table.status} in ('queued', 'running') and ${table.type} in ('outline', 'generate_deck', 'generate_slide', 'inpaint')`,
      ),
  ],
);

/** RustFS 删除失败后留下的对象键，供后续清理任务重试 */
export const storageCleanup = pgTable(
  'storage_cleanup',
  {
    /** 清理记录主键 */
    id: text('id').primaryKey(),
    /** 所属用户 id，由应用层校验，数据库不加外键 */
    userId: text('user_id').notNull(),
    /** 未能从对象存储删除的对象键 */
    objectKey: text('object_key').notNull(),
    /** 记录时间 */
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    unique('storage_cleanup_objectKey_uidx').on(table.objectKey),
    index('storage_cleanup_userId_idx').on(table.userId),
  ],
);
