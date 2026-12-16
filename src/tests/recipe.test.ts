import { describe, expect, it } from 'vitest';
import { mealArea, processMeal, splitSteps } from '../types/recipe';
import type { MealPartial } from '../types/recipe';

describe('splitSteps', () => {
  it('drops STEP headings, numbering, and blank lines', () => {
    const text = 'STEP 1\r\nBoil the water.\r\n\r\nSTEP 2 - Add the pasta.\r\n3. Drain.\r\n4) Serve';
    expect(splitSteps(text)).toEqual(['Boil the water.', 'Add the pasta.', 'Drain.', 'Serve']);
  });

  it('keeps a single paragraph as one step', () => {
    expect(splitSteps('Mix everything and bake for 20 minutes.')).toEqual([
      'Mix everything and bake for 20 minutes.',
    ]);
  });

  it('drops number-only lines and bullets', () => {
    expect(splitSteps('1\r\nChop the onion.\r\n2\r\n- Fry it.\r\n• Season.')).toEqual([
      'Chop the onion.',
      'Fry it.',
      'Season.',
    ]);
  });

  it('keeps a quantity that starts a line', () => {
    expect(splitSteps('1.5 cups of stock go in.\r\n2 eggs, beaten.')).toEqual([
      '1.5 cups of stock go in.',
      '2 eggs, beaten.',
    ]);
  });

  it('returns nothing for empty instructions', () => {
    expect(splitSteps('  \r\n ')).toEqual([]);
  });
});

describe('processMeal', () => {
  const raw: MealPartial = {
    idMeal: '1',
    strMeal: 'Pa Amb Tomàquet',
    strMealThumb: 'https://example.com/a.jpg',
    strCategory: 'Vegetarian',
    strArea: null,
    strCountry: 'Andorra',
    strInstructions: 'Toast.\r\nRub.',
    strTags: 'Bread, Quick,',
    strIngredient1: 'Bread',
    strMeasure1: '2 sliced ',
    strIngredient2: '',
    strMeasure2: '',
    strIngredient3: 'Garlic',
    strMeasure3: null,
  };

  it('falls back to strCountry when strArea is empty', () => {
    expect(processMeal(raw).area).toBe('Andorra');
    expect(mealArea({ ...raw, strArea: 'Spanish' })).toBe('Spanish');
    expect(mealArea({ ...raw, strCountry: undefined })).toBe('');
  });

  it('splits steps and skips empty ingredient slots', () => {
    const meal = processMeal(raw);
    expect(meal.steps).toEqual(['Toast.', 'Rub.']);
    expect(meal.tags).toEqual(['Bread', 'Quick']);
    expect(meal.ingredients).toEqual([
      { name: 'Bread', measure: '2 sliced' },
      { name: 'Garlic', measure: '' },
    ]);
  });
});
