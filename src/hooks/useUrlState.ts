import { useMemo, useSyncExternalStore } from 'react';
import type { MouseEvent } from 'react';
import { getAppUrl } from '../routing';

// Everything a visitor can link to lives in the finder's query string:
// ?q=curry, ?c=Seafood, ?meal=52772.
export interface UrlState {
  q: string;
  c: string;
  meal: string;
}

interface NavigateOptions {
  replace?: boolean;
  // Marks the entry so closing the recipe can step back instead of stacking history.
  modal?: boolean;
}

const KEYS = ['q', 'c', 'meal'] as const;
// Same cap as the search box, so a pasted link cannot hold more than a user can type.
const MAX_LENGTH = 100;

export const parseUrlState = (search: string): UrlState => {
  const params = new URLSearchParams(search);
  const read = (key: keyof UrlState) => (params.get(key) ?? '').trim().slice(0, MAX_LENGTH);
  const meal = read('meal');
  // TheMealDB ids are numeric; anything else is a broken link, not a lookup.
  return { q: read('q'), c: read('c'), meal: /^\d+$/.test(meal) ? meal : '' };
};

/** Finder URL for a state, under the deployment base (`/Recipe-98/` on Pages). */
export const hrefFor = (state: UrlState): string => {
  const params = new URLSearchParams();
  for (const key of KEYS) if (state[key]) params.set(key, state[key]);
  const search = params.toString();
  return search ? `${getAppUrl()}?${search}` : getAppUrl();
};

// Modified clicks (new tab, new window) fall through to the browser.
export const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export const isModalEntry = (): boolean =>
  (window.history.state as { modal?: unknown } | null)?.modal === true;

// pushState and replaceState fire no event, so navigate() notifies subscribers itself.
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
};

const getSnapshot = () => window.location.search;
// Prerendered HTML has no query string: hydrate the empty state, then React
// re-renders with the real one. Nothing reads window during the server render.
const getServerSnapshot = () => '';

export const navigate = (
  next: Partial<UrlState>,
  { replace = false, modal = false }: NavigateOptions = {},
): void => {
  const current = parseUrlState(window.location.search);
  const url = hrefFor({ ...current, ...next });
  if (url === hrefFor(current)) return;
  if (replace) window.history.replaceState(window.history.state, '', url);
  else window.history.pushState(modal ? { modal: true } : null, '', url);
  listeners.forEach((listener) => listener());
};

export function useUrlState(): UrlState {
  const search = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return useMemo(() => parseUrlState(search), [search]);
}
