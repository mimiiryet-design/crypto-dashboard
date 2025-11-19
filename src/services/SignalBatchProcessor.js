export class SignalBatchProcessor {
  constructor(options = {}) {
    this.batchSize = options.batchSize || 10;
    this.batchIntervalMs = options.batchIntervalMs || 500;
    this.processingFn = options.processingFn || ((batch) => batch);
    
    this.batch = [];
    this.batchTimer = null;
    this.isProcessing = false;
  }

  add(signal) {
    this.batch.push(signal);
    
    if (this.batch.length >= this.batchSize) {
      this.flush();
    } else if (!this.batchTimer) {
      this.batchTimer = setTimeout(() => this.flush(), this.batchIntervalMs);
    }
  }

  async flush() {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    if (this.batch.length === 0) return;

    const currentBatch = [...this.batch];
    this.batch = [];

    this.isProcessing = true;
    try {
      await this.processingFn(currentBatch);
    } catch (error) {
      console.error('[SignalBatchProcessor] Error processing batch:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  getBatchSize() {
    return this.batch.length;
  }

  clear() {
    this.batch = [];
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
  }
}
