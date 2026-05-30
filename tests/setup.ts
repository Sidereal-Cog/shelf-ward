import { vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const mockStorage: Record<string, unknown> = {};

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      sync: {
        get: vi.fn((defaults: Record<string, unknown>) => {
          const result: Record<string, unknown> = { ...defaults };
          Object.keys(defaults).forEach((key) => {
            if (key in mockStorage) result[key] = mockStorage[key];
          });
          return Promise.resolve(result);
        }),
        set: vi.fn((items: Record<string, unknown>) => {
          Object.assign(mockStorage, items);
          return Promise.resolve();
        }),
      },
      onChanged: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
    runtime: {
      openOptionsPage: vi.fn().mockResolvedValue(undefined),
    },
    action: {
      onClicked: {
        addListener: vi.fn(),
      },
    },
  },
}));

export function setMockStorage(data: Record<string, unknown>): void {
  Object.assign(mockStorage, data);
}

export function clearMockStorage(): void {
  Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
}

export function getMockStorage(): Record<string, unknown> {
  return { ...mockStorage };
}
