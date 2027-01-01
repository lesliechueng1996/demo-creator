type JobWorkerScope = {
  onmessage: ((event: MessageEvent<{ type?: string }>) => void) | null;
};

const workerScope = globalThis as unknown as JobWorkerScope;

let processing = Promise.resolve();

function enqueueWork(work: () => Promise<void>) {
  processing = processing.then(work, work);
  return processing;
}

workerScope.onmessage = (event) => {
  if (event.data?.type === 'wake') {
    void enqueueWork(async () => {
      const { processQueuedJobs } = await import('./runtime');
      await processQueuedJobs();
    });
  }
};

void enqueueWork(async () => {
  const { failInterruptedJobs, processQueuedJobs } = await import('./runtime');
  await failInterruptedJobs();
  await processQueuedJobs();

  for (;;) {
    await Bun.sleep(500);
    await processQueuedJobs();
  }
});
