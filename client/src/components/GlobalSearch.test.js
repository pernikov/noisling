import { createApp, h, nextTick } from 'vue';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useKeyboardShortcuts } from '../composables/useKeyboardShortcuts.js';
import GlobalSearch from './GlobalSearch.vue';

const api = vi.hoisted(() => ({
  globalSearch: vi.fn(),
  coverUrl: vi.fn(() => ''),
}));
const player = vi.hoisted(() => ({
  state: { showVisualizer: false },
  playAlbum: vi.fn(),
  playNext: vi.fn(),
  addToQueue: vi.fn(),
  toggleVisualizer: vi.fn(),
}));

vi.mock('../composables/useApi.js', () => ({ useApi: () => api }));
vi.mock('../composables/usePlayer.js', () => ({ usePlayer: () => player }));
vi.mock('../composables/useToast.js', () => ({ useToast: () => ({ show: vi.fn() }) }));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));

let app;

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

async function enterSearch(value) {
  const input = document.querySelector('input');
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

beforeEach(() => {
  vi.useFakeTimers();
  player.state.showVisualizer = false;
  document.body.innerHTML = '<div id="app"></div>';
  app = createApp({
    setup() {
      useKeyboardShortcuts();
      return () => h(GlobalSearch);
    },
  });
  app.mount('#app');
});

afterEach(() => {
  app.unmount();
  delete document.fullscreenElement;
  delete document.exitFullscreen;
  vi.useRealTimers();
  vi.clearAllMocks();
});

test('opens search with the physical F key when it produces a Cyrillic letter', async () => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', {
    code: 'KeyF', key: 'ф', bubbles: true,
  }));
  await nextTick();

  expect(document.activeElement).toBe(document.querySelector('input'));
});

test('closes search before a separate Escape press exits visualizer fullscreen', async () => {
  player.state.showVisualizer = true;
  document.fullscreenElement = document.documentElement;
  document.exitFullscreen = vi.fn(async () => { document.fullscreenElement = null; });
  document.body.dispatchEvent(new KeyboardEvent('keydown', {
    code: 'KeyF', key: 'f', bubbles: true,
  }));
  await nextTick();

  const escape = { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true };
  const firstPress = new KeyboardEvent('keydown', escape);
  document.querySelector('input').dispatchEvent(firstPress);
  await nextTick();
  await vi.runAllTimersAsync();

  expect(firstPress.defaultPrevented).toBe(true);
  expect(document.querySelector('input')).toBeNull();
  expect(document.exitFullscreen).not.toHaveBeenCalled();

  document.body.dispatchEvent(new KeyboardEvent('keydown', { ...escape, repeat: true }));
  expect(document.exitFullscreen).not.toHaveBeenCalled();

  document.body.dispatchEvent(new KeyboardEvent('keydown', escape));
  expect(document.exitFullscreen).toHaveBeenCalledOnce();
  expect(player.toggleVisualizer).not.toHaveBeenCalled();
});

test('keeps the newest results when an older search finishes last', async () => {
  document.querySelector('[aria-label="Search"]').click();
  await nextTick();
  const oldSearch = deferred();
  const newSearch = deferred();
  api.globalSearch.mockImplementation((query) => query === 'old' ? oldSearch.promise : newSearch.promise);

  await enterSearch('old');
  vi.advanceTimersByTime(300);
  await enterSearch('new');
  vi.advanceTimersByTime(300);

  newSearch.resolve({ tracks: [{ _id: 'new', title: 'New result', artists: [] }], artists: [], albums: [] });
  await nextTick();
  oldSearch.resolve({ tracks: [{ _id: 'old', title: 'Old result', artists: [] }], artists: [], albums: [] });
  await nextTick();

  expect(document.body.textContent).toContain('New result');
  expect(document.body.textContent).not.toContain('Old result');
});

test('does not restore results after search is closed', async () => {
  document.querySelector('[aria-label="Search"]').click();
  await nextTick();
  const pendingSearch = deferred();
  api.globalSearch.mockReturnValue(pendingSearch.promise);

  await enterSearch('pending');
  vi.advanceTimersByTime(300);
  document.querySelector('[aria-label="Close search"]').click();
  await nextTick();
  pendingSearch.resolve({ tracks: [{ _id: 'late', title: 'Late result', artists: [] }], artists: [], albums: [] });
  await nextTick();

  expect(document.body.textContent).not.toContain('Late result');
});
