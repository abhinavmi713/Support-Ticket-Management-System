import { EventEmitter } from 'node:events';
import { logger } from '../utils/logger.js';

/**
 * In-process publish/subscribe bus. Handlers run asynchronously after the
 * publishing request has moved on, and a failing handler never affects the
 * request or the other handlers.
 */
class EventBus {
  #emitter = new EventEmitter();
  #pending = new Set();

  constructor() {
    this.#emitter.setMaxListeners(50);
  }

  subscribe(event, handler) {
    this.#emitter.on(event, (payload) => {
      const task = Promise.resolve()
        .then(() => handler(payload))
        .catch((error) => logger.error(`Handler for "${event}" failed: ${error.message}`))
        .finally(() => this.#pending.delete(task));
      this.#pending.add(task);
    });
  }

  publish(event, payload) {
    this.#emitter.emit(event, { ...payload, event, occurredAt: new Date() });
  }

  async flush() {
    while (this.#pending.size > 0) {
      await Promise.allSettled([...this.#pending]);
    }
  }

  reset() {
    this.#emitter.removeAllListeners();
  }
}

export const eventBus = new EventBus();
