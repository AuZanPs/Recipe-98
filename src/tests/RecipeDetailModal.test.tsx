import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecipeDetailModal } from '../components/RecipeDetailModal/RecipeDetailModal';
import type { MealPartial } from '../types/recipe';

const fullMeal: MealPartial = {
  idMeal: '1',
  strMeal: 'Test Meal',
  strMealThumb: 'http://example.com/img.jpg',
  strCategory: 'Cat',
  strArea: 'Area',
  strInstructions: 'Line 1\nLine 2',
  strIngredient1: 'Sugar',
  strMeasure1: '1 tsp',
  strIngredient2: 'Flour',
  strMeasure2: '2 cups',
};

// jsdom has no showModal(); stand in for the two calls the window relies on.
const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
});

const wrapper = ({ children }: { children: ReactNode }) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

const renderModal = (onClose: () => void, meal = fullMeal) =>
  render(<RecipeDetailModal meal={meal} onClose={onClose} />, { wrapper });

describe('RecipeDetailModal', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  });

  afterEach(() => {
    showModal.mockClear();
    close.mockClear();
    vi.unstubAllGlobals();
  });

  it('opens as a native modal named after the recipe', () => {
    renderModal(vi.fn());

    expect(showModal).toHaveBeenCalledOnce();
    expect(screen.getByRole('dialog', { name: 'Test Meal' })).toBeInTheDocument();
    expect(document.body).toHaveClass('recipe-print-open');
  });

  it('hands every native close back to its owner', () => {
    const onClose = vi.fn();
    renderModal(onClose);

    // Escape and the form-method="dialog" close button both end here.
    fireEvent(screen.getByRole('dialog'), new Event('close'));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes on a press on the backdrop but not inside the window', () => {
    const onClose = vi.fn();
    renderModal(onClose);

    fireEvent.mouseDown(screen.getByText('Sugar'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(close).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('returns focus to the opener when Back removes it', () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();

    const { unmount } = renderModal(vi.fn());
    unmount();

    expect(opener).toHaveFocus();
    expect(document.body).not.toHaveClass('recipe-print-open');
    opener.remove();
  });

  it('lists ingredients as a checklist and instructions as numbered steps', async () => {
    const user = userEvent.setup();
    renderModal(vi.fn());

    const sugar = screen.getByRole('checkbox', { name: 'Sugar 1 tsp' });
    expect(screen.getByRole('checkbox', { name: 'Flour 2 cups' })).not.toBeChecked();
    await user.click(screen.getByText('Sugar'));
    expect(sugar).toBeChecked();

    const steps = document.querySelectorAll('ol.instruction-steps > li');
    expect([...steps].map((step) => step.textContent)).toEqual(['Line 1', 'Line 2']);
  });

  it('loads the rest of a recipe that a link names only by id', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(JSON.stringify({ meals: [fullMeal] }))),
    ));

    renderModal(vi.fn(), { idMeal: '1', strMeal: '', strMealThumb: '' });

    expect(await screen.findByRole('dialog', { name: 'Test Meal' })).toBeInTheDocument();
    expect(await screen.findByText('Sugar')).toBeInTheDocument();
    expect(document.title).toBe('Test Meal - Recipe Discovery 98');
  });

  it('offers a retry when the recipe cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => Promise.reject(new TypeError('Failed to fetch'))));

    renderModal(vi.fn(), { idMeal: '1', strMeal: '', strMealThumb: '' });

    // useRecipeDetail retries once, about a second later, before it gives up.
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent('Check your connection');
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
  });

  it('closes from the not-found window when a link names a missing recipe', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(JSON.stringify({ meals: null }))),
    ));

    renderModal(onClose, { idMeal: '1', strMeal: '', strMealThumb: '' });
    await user.click(await screen.findByRole('button', { name: 'OK' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('persists a saved recipe', async () => {
    const user = userEvent.setup();
    renderModal(vi.fn());
    window.localStorage.clear();

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const stored: unknown = JSON.parse(
      window.localStorage.getItem('recipe98:favorites:v1') ?? '[]',
    );
    expect(Array.isArray(stored)).toBe(true);
    expect(stored).toEqual([
      expect.objectContaining({ idMeal: '1', strMeal: 'Test Meal' }),
    ]);
  });
});
