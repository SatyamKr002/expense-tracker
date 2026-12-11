import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

class IntersectionObserverStub {
  static instances = [];

  constructor(callback, options) {
    this.callback = callback;
    this.options = options;
    this.elements = [];
    IntersectionObserverStub.instances.push(this);
  }

  observe(el) {
    this.elements.push(el);
  }

  disconnect() {
    this.elements = [];
    IntersectionObserverStub.instances = IntersectionObserverStub.instances.filter((o) => o !== this);
  }

  unobserve() {}

  trigger(isIntersecting = true) {
    this.callback(this.elements.map((target) => ({ target, isIntersecting })));
  }
}

globalThis.IntersectionObserver = IntersectionObserverStub;
