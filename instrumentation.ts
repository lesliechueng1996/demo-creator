export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return;
  }

  const { ensureSeedUser } = await import('./lib/auth/ensure-user');
  const { startJobWorker } = await import('./domain/jobs/host');
  const { createLogger } = await import('./lib/logger');
  const log = createLogger('instrumentation');

  try {
    await ensureSeedUser();
  } catch (error) {
    log.error({ err: error }, 'failed to ensure seed user');
    throw error;
  }

  startJobWorker();
}
