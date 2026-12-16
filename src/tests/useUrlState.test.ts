import { act, renderHook, waitFor } from '@testing-library/react';
import type { MouseEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hrefFor,
  isModalEntry,
  isPlainClick,
  navigate,
  parseUrlState,
  useUrlState,
} from '../hooks/useUrlState';

describe('parseUrlState', () => {
  it('reads q, c and meal', () => {
    expect(parseUrlState('?q=chicken%20curry&c=Seafood&meal=52772')).toEqual({
      q: 'chicken curry',
      c: 'Seafood',
      meal: '52772',
    });
  });

  it('defaults to empty values and ignores unknown keys', () => {
    expect(parseUrlState('?utm_source=x')).toEqual({ q: '', c: '', meal: '' });
  });

  it('drops a meal id that is not numeric and caps long values', () => {
    const long = 'a'.repeat(300);
    expect(parseUrlState(`?meal=1%3Bdrop&q=${long}`)).toEqual({ q: 'a'.repeat(100), c: '', meal: '' });
  });
});

describe('hrefFor', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('builds finder URLs and leaves out empty keys', () => {
    expect(hrefFor({ q: '', c: '', meal: '' })).toBe('/app/');
    expect(hrefFor({ q: 'mac & cheese', c: '', meal: '' })).toBe('/app/?q=mac+%26+cheese');
    expect(hrefFor({ q: '', c: 'Beef', meal: '52772' })).toBe('/app/?c=Beef&meal=52772');
  });

  it('round-trips through parseUrlState', () => {
    const state = { q: 'pad thai', c: 'Side', meal: '1' };
    expect(parseUrlState(new URL(hrefFor(state), 'http://x').search)).toEqual(state);
  });

  it('stays under the GitHub Pages base path', async () => {
    vi.stubEnv('BASE_URL', '/Recipe-98/');
    vi.resetModules();
    const fresh = await import('../hooks/useUrlState');
    expect(fresh.hrefFor({ q: '', c: '', meal: '52772' })).toBe('/Recipe-98/app/?meal=52772');
    expect(fresh.hrefFor({ q: '', c: '', meal: '' })).toBe('/Recipe-98/app/');
  });
});

describe('navigate and useUrlState', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/app/');
  });

  it('pushes a new entry and re-renders subscribers', () => {
    const { result } = renderHook(() => useUrlState());
    const before = window.history.length;

    act(() => navigate({ c: 'Seafood' }));

    expect(result.current).toEqual({ q: '', c: 'Seafood', meal: '' });
    expect(window.location.search).toBe('?c=Seafood');
    expect(window.history.length).toBe(before + 1);
  });

  it('replaces the entry when asked and keeps its history state', () => {
    window.history.replaceState({ modal: true }, '', '/app/?meal=1');
    const before = window.history.length;

    act(() => navigate({ q: 'soup' }, { replace: true }));

    expect(window.location.search).toBe('?q=soup&meal=1');
    expect(window.history.length).toBe(before);
    expect(isModalEntry()).toBe(true);
  });

  it('marks recipe entries so closing can step back', () => {
    act(() => navigate({ meal: '52772' }, { modal: true }));
    expect(isModalEntry()).toBe(true);

    act(() => navigate({ meal: '' }, { replace: true }));
    act(() => navigate({ c: 'Beef' }));
    expect(isModalEntry()).toBe(false);
  });

  it('does nothing when the URL would not change', () => {
    window.history.replaceState(null, '', '/app/?c=Beef');
    const before = window.history.length;

    act(() => navigate({ c: 'Beef' }));

    expect(window.history.length).toBe(before);
  });

  it('follows Back and Forward', async () => {
    const { result } = renderHook(() => useUrlState());
    act(() => navigate({ meal: '52772' }, { modal: true }));
    expect(result.current.meal).toBe('52772');

    act(() => window.history.back());

    await waitFor(() => expect(result.current.meal).toBe(''));
  });
});

describe('isPlainClick', () => {
  const click = (init: Partial<MouseEvent>) =>
    ({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...init }) as MouseEvent;

  it('lets modified and middle clicks through to the browser', () => {
    expect(isPlainClick(click({}))).toBe(true);
    expect(isPlainClick(click({ ctrlKey: true }))).toBe(false);
    expect(isPlainClick(click({ metaKey: true }))).toBe(false);
    expect(isPlainClick(click({ shiftKey: true }))).toBe(false);
    expect(isPlainClick(click({ button: 1 }))).toBe(false);
  });
});
