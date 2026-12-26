type Job = () => void

/**
 * Runs one job per task, so drawing many thumbnails never blocks scrolling or clicks for long.
 * `add` returns a function that drops the job if it has not run yet.
 */
export function createDrawQueue(schedule: (run: Job) => void = run => setTimeout(run, 0)) {
  let waiting: Job[] = []
  let scheduled = false

  function pump() {
    if (!scheduled && waiting.length > 0) {
      scheduled = true
      schedule(runNext)
    }
  }

  function runNext() {
    scheduled = false
    const [job, ...rest] = waiting
    waiting = rest
    try {
      job?.()
    } finally {
      pump()
    }
  }

  return {
    add(job: Job): () => void {
      waiting = [...waiting, job]
      pump()
      return () => {
        waiting = waiting.filter(other => other !== job)
      }
    },
  }
}
