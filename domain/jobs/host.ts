import 'server-only';

import { join } from 'node:path';
import { createLogger } from '@/lib/logger';

const log = createLogger('jobs');

type JobWorkerState = {
  worker: Worker;
};

const globalState = globalThis as typeof globalThis & {
  __demoCreatorJobWorker?: JobWorkerState;
};

function workerPath() {
  return join(process.cwd(), 'domain/jobs/worker.ts');
}

export function startJobWorker() {
  if (globalState.__demoCreatorJobWorker) {
    return;
  }

  const worker = new Worker(workerPath(), {
    name: 'demo-creator-jobs',
  });

  worker.addEventListener('error', (event) => {
    log.error({ message: event.message }, 'job worker error');
  });

  worker.addEventListener('close', () => {
    if (globalState.__demoCreatorJobWorker?.worker === worker) {
      globalState.__demoCreatorJobWorker = undefined;
    }
  });

  globalState.__demoCreatorJobWorker = { worker };
  log.info('job worker started');
}

export function wakeJobWorker() {
  startJobWorker();
  globalState.__demoCreatorJobWorker?.worker.postMessage({ type: 'wake' });
}
