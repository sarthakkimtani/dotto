// Every packet written to ff02 costs one credit. Credits and the packet size arrive on ff03;
// writing without a credit overflows the printer's buffer.
import { DEFAULT_PACKET_SIZE, parseFlow } from "@shared/protocol";

import { PrinterError } from "./errors";

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
}

export class CreditGate {
  #credits = 0;
  #packetSize = DEFAULT_PACKET_SIZE;
  #granted = false;
  #failure: Error | null = null;
  #waiters: Waiter[] = [];
  #grantWaiters: Waiter[] = [];

  get packetSize(): number {
    return this.#packetSize;
  }

  get credits(): number {
    return this.#credits;
  }

  handle(data: ArrayLike<number>): void {
    for (const event of parseFlow(data)) {
      if ("credits" in event) {
        this.#credits += event.credits;
        this.#granted = true;
      } else if (event.packetSize > 0) {
        this.#packetSize = event.packetSize;
      }
    }
    if (this.#granted) this.#settle(this.#grantWaiters.splice(0));
    while (this.#credits > 0 && this.#waiters.length > 0) {
      this.#credits--;
      this.#waiters.shift()?.resolve();
    }
  }

  whenGranted(timeoutMs: number): Promise<void> {
    if (this.#failure) return Promise.reject(this.#failure);
    if (this.#granted) return Promise.resolve();
    return this.#wait(
      this.#grantWaiters,
      timeoutMs,
      "The printer didn't respond after connecting.",
    );
  }

  acquire(timeoutMs: number): Promise<void> {
    if (this.#failure) return Promise.reject(this.#failure);
    if (this.#credits > 0 && this.#waiters.length === 0) {
      this.#credits--;
      return Promise.resolve();
    }
    return this.#wait(this.#waiters, timeoutMs, "The printer stopped accepting data.");
  }

  fail(error: Error): void {
    this.#failure = error;
    for (const waiter of [...this.#waiters.splice(0), ...this.#grantWaiters.splice(0)]) {
      waiter.reject(error);
    }
  }

  #wait(queue: Waiter[], timeoutMs: number, timeoutMessage: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      const timer = setTimeout(() => {
        const index = queue.indexOf(waiter);
        if (index !== -1) queue.splice(index, 1);
        reject(new PrinterError("timeout", timeoutMessage));
      }, timeoutMs);
      queue.push(waiter);
    });
  }

  #settle(waiters: Waiter[]): void {
    for (const waiter of waiters) waiter.resolve();
  }
}
