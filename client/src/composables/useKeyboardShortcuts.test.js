import { createApp } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useKeyboardShortcuts } from './useKeyboardShortcuts.js';

const toggleShortcuts = vi.hoisted(() => vi.fn());

vi.mock('./usePlayer.js', () => ({
  usePlayer: () => ({ state: {}, toggleShortcuts }),
}));

let app;

beforeEach(() => {
  app = createApp({
    setup() {
      useKeyboardShortcuts();
      return () => null;
    },
  });
  app.mount(document.createElement('div'));
});

afterEach(() => {
  app.unmount();
  toggleShortcuts.mockClear();
});

test.each([
  ['Shift and the physical slash key', { code: 'Slash', key: 'Ю', shiftKey: true }],
  ['a question mark on another key', { code: 'Minus', key: '?', shiftKey: true }],
])('opens the shortcuts panel with %s', (_description, keys) => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { ...keys, bubbles: true }));

  expect(toggleShortcuts).toHaveBeenCalledOnce();
});
