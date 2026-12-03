/**
 * Global Vitest setup, run before every test file (see vitest.config.ts).
 *
 * Replaces `webextension-polyfill` with a mock backed by an in-memory object,
 * so code that reads and writes `browser.storage.sync` works in tests without
 * a real browser. Tests use the helpers at the bottom to seed and inspect it.
 */
import { vi } from 'vitest';
import '@testing-library/jest-dom/vitest';

// Tells React it's running in a test environment so act() works without warnings.
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

// Shared fake storage that the mocked sync.get / sync.set read and write.
const mockStorage: Record<string, unknown> = {};

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      sync: {
        // Like the real API: start from the defaults passed in, then override
        // with any keys that are actually stored.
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
      // Listeners are recorded as mock calls but never fired: set() above
      // doesn't emit change events.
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

/** Merges the given keys into the fake storage. */
export function setMockStorage(data: Record<string, unknown>): void {
  Object.assign(mockStorage, data);
}

/** Empties the fake storage; call between tests to avoid leaking state. */
export function clearMockStorage(): void {
  Object.keys(mockStorage).forEach((key) => delete mockStorage[key]);
}

/** Returns a copy of the fake storage for assertions. */
export function getMockStorage(): Record<string, unknown> {
  return { ...mockStorage };
}
