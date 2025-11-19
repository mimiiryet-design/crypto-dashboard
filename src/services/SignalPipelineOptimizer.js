export class SignalPipelineOptimizer {
  constructor() {
    this.coordinated = true;
    this.masterInterval = null;
    this.masterIntervalMs = 1000;
    this.tasks = new Map();
    this.taskLastRun = new Map();
  }

  registerTask(id, intervalMs, fn) {
    this.tasks.set(id, { intervalMs, fn, enabled: true });
    this.taskLastRun.set(id, 0);
  }

  unregisterTask(id) {
    this.tasks.delete(id);
    this.taskLastRun.delete(id);
  }

  start() {
    if (this.masterInterval) return;

    this.masterInterval = setInterval(() => {
      const now = Date.now();

      for (const [id, task] of this.tasks) {
        if (!task.enabled) continue;

        const lastRun = this.taskLastRun.get(id) || 0;
        const elapsed = now - lastRun;

        if (elapsed >= task.intervalMs) {
          try {
            task.fn();
          } catch (error) {
            console.error(`[SignalPipelineOptimizer] Task ${id} error:`, error);
          }
          this.taskLastRun.set(id, now);
        }
      }
    }, this.masterIntervalMs);
  }

  stop() {
    if (this.masterInterval) {
      clearInterval(this.masterInterval);
      this.masterInterval = null;
    }
  }

  enableTask(id) {
    const task = this.tasks.get(id);
    if (task) task.enabled = true;
  }

  disableTask(id) {
    const task = this.tasks.get(id);
    if (task) task.enabled = false;
  }

  getStatus() {
    const status = {};
    for (const [id, task] of this.tasks) {
      status[id] = {
        enabled: task.enabled,
        intervalMs: task.intervalMs,
        lastRun: this.taskLastRun.get(id),
        nextRun: (this.taskLastRun.get(id) || 0) + task.intervalMs
      };
    }
    return status;
  }
}

export const globalPipelineOptimizer = new SignalPipelineOptimizer();
