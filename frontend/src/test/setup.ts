import "@testing-library/jest-dom";

// Polyfill ResizeObserver for Recharts ResponsiveContainer inside jsdom
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock as any;
