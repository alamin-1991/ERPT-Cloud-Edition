let activeJob = null;
let pendingJob = null;

export class PreviewRequestSupersededError extends Error {
  constructor() {
    super('Permintaan pratonton diganti dengan RPT yang dipilih lebih baharu.');
    this.name = 'PreviewRequestSupersededError';
  }
}

function run(job) {
  activeJob = job;
  Promise.resolve().then(job.request).then(value => {
    activeJob = null;
    const next = pendingJob;
    pendingJob = null;
    if (next) run(next);
    job.resolve(value);
  }, error => {
    activeJob = null;
    const next = pendingJob;
    pendingJob = null;
    if (next) run(next);
    job.reject(error);
  });
}

/** Keep one preview request active and only the newest selection waiting. */
export function enqueuePreviewRequest(request) {
  return new Promise((resolve, reject) => {
    const job = { request, resolve, reject };
    if (!activeJob) {
      run(job);
      return;
    }
    if (pendingJob) pendingJob.reject(new PreviewRequestSupersededError());
    pendingJob = job;
  });
}

export function getPreviewRequestQueueState() {
  return { active:Boolean(activeJob), pending:Boolean(pendingJob) };
}
