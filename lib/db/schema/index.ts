import { defineRelations } from 'drizzle-orm';
import { account, session, user, verification } from './auth-schema';
import {
  asset,
  command,
  deck,
  folder,
  job,
  slide,
  slideVersion,
  storageCleanup,
} from './workspace-schema';

export * from './auth-schema';
export * from './workspace-schema';

export const relations = defineRelations(
  {
    user,
    session,
    account,
    verification,
    folder,
    deck,
    slide,
    slideVersion,
    asset,
    command,
    job,
    storageCleanup,
  },
  (r) => ({
    user: {
      sessions: r.many.session({
        from: r.user.id,
        to: r.session.userId,
      }),
      accounts: r.many.account({
        from: r.user.id,
        to: r.account.userId,
      }),
      folders: r.many.folder({
        from: r.user.id,
        to: r.folder.userId,
      }),
      decks: r.many.deck({
        from: r.user.id,
        to: r.deck.userId,
      }),
      assets: r.many.asset({
        from: r.user.id,
        to: r.asset.userId,
      }),
      storageCleanups: r.many.storageCleanup({
        from: r.user.id,
        to: r.storageCleanup.userId,
      }),
    },
    session: {
      user: r.one.user({
        from: r.session.userId,
        to: r.user.id,
      }),
    },
    account: {
      user: r.one.user({
        from: r.account.userId,
        to: r.user.id,
      }),
    },
    folder: {
      user: r.one.user({
        from: r.folder.userId,
        to: r.user.id,
      }),
      parent: r.one.folder({
        from: r.folder.parentId,
        to: r.folder.id,
        alias: 'folder_parent',
      }),
      children: r.many.folder({
        from: r.folder.id,
        to: r.folder.parentId,
        alias: 'folder_parent',
      }),
      decks: r.many.deck({
        from: r.folder.id,
        to: r.deck.folderId,
      }),
    },
    deck: {
      user: r.one.user({
        from: r.deck.userId,
        to: r.user.id,
      }),
      folder: r.one.folder({
        from: r.deck.folderId,
        to: r.folder.id,
      }),
      slides: r.many.slide({
        from: r.deck.id,
        to: r.slide.deckId,
      }),
      assets: r.many.asset({
        from: r.deck.id,
        to: r.asset.deckId,
      }),
      commands: r.many.command({
        from: r.deck.id,
        to: r.command.deckId,
      }),
      jobs: r.many.job({
        from: r.deck.id,
        to: r.job.deckId,
      }),
    },
    slide: {
      deck: r.one.deck({
        from: r.slide.deckId,
        to: r.deck.id,
      }),
      versions: r.many.slideVersion({
        from: r.slide.id,
        to: r.slideVersion.slideId,
        alias: 'slide_versions',
      }),
      currentVersion: r.one.slideVersion({
        from: r.slide.currentVersionId,
        to: r.slideVersion.id,
        alias: 'slide_current_version',
      }),
    },
    slideVersion: {
      slide: r.one.slide({
        from: r.slideVersion.slideId,
        to: r.slide.id,
        alias: 'slide_versions',
      }),
      currentOf: r.one.slide({
        from: r.slideVersion.id,
        to: r.slide.currentVersionId,
        alias: 'slide_current_version',
      }),
      assets: r.many.asset({
        from: r.slideVersion.id,
        to: r.asset.slideVersionId,
      }),
    },
    asset: {
      user: r.one.user({
        from: r.asset.userId,
        to: r.user.id,
      }),
      deck: r.one.deck({
        from: r.asset.deckId,
        to: r.deck.id,
      }),
      slideVersion: r.one.slideVersion({
        from: r.asset.slideVersionId,
        to: r.slideVersion.id,
      }),
    },
    command: {
      deck: r.one.deck({
        from: r.command.deckId,
        to: r.deck.id,
      }),
    },
    job: {
      deck: r.one.deck({
        from: r.job.deckId,
        to: r.deck.id,
      }),
    },
    storageCleanup: {
      user: r.one.user({
        from: r.storageCleanup.userId,
        to: r.user.id,
      }),
    },
  }),
);
