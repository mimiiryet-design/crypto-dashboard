export class CircularBuffer {
  constructor(maxSize = 500) {
    this.maxSize = maxSize;
    this.buffer = [];
    this.writeIndex = 0;
    this.size = 0;
  }

  push(item) {
    if (this.buffer.length < this.maxSize) {
      this.buffer.push(item);
      this.size++;
    } else {
      this.buffer[this.writeIndex] = item;
    }
    this.writeIndex = (this.writeIndex + 1) % this.maxSize;
  }

  get(index) {
    if (index < 0 || index >= this.size) return null;
    const actualIndex = (this.writeIndex - this.size + index + this.maxSize * 100) % this.maxSize;
    return this.buffer[actualIndex];
  }

  getLast() {
    return this.size > 0 ? this.buffer[(this.writeIndex - 1 + this.maxSize) % this.maxSize] : null;
  }

  getAll() {
    if (this.buffer.length < this.maxSize) {
      return [...this.buffer];
    }
    const result = [];
    for (let i = 0; i < this.size; i++) {
      result.push(this.get(i));
    }
    return result;
  }

  clear() {
    this.buffer = [];
    this.writeIndex = 0;
    this.size = 0;
  }

  isFull() {
    return this.size === this.maxSize;
  }

  getSize() {
    return this.size;
  }
}
