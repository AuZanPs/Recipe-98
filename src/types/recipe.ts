// Core TheMealDB types, limited to the fields the app actually uses.
export interface MealPartial {
  idMeal: string;
  strMeal: string;
  strMealThumb: string;
  strCategory?: string | null;
  strArea?: string | null;
  strCountry?: string | null;
  strInstructions?: string | null;
  strTags?: string | null;
  strYoutube?: string | null;
  strSource?: string | null;
  [key: string]: string | null | undefined;
}

export interface Category {
  idCategory: string;
  strCategory: string;
  strCategoryThumb: string;
  strCategoryDescription: string;
}

export interface ProcessedMeal {
  id: string;
  name: string;
  category: string;
  area: string;
  steps: string[];
  thumbnail: string;
  tags: string[];
  youtube: string | null;
  source: string | null;
  ingredients: Array<{ name: string; measure: string }>;
}

/** Where a dish is from. Some records leave strArea empty and fill strCountry instead. */
export const mealArea = (meal: MealPartial): string =>
  meal.strArea?.trim() || meal.strCountry?.trim() || '';

/**
 * Instructions arrive as free text: some numbered, some under "STEP 1"
 * headings, some as one paragraph. Returns one entry per step, without the
 * headings, numbering, bullets or number-only lines.
 */
export const splitSteps = (instructions: string): string[] =>
  instructions
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        // "1." and "1)" need a space after them, so "1.5 cups" keeps its number.
        .replace(/^(?:step\s*\d+\s*[-–:.)]?|\d+[.)](?=\s|$)|[-•▢])\s*/i, '')
        .trim(),
    )
    .filter((line) => line.length > 0 && !/^(?:step\s*)?\d+$/i.test(line));

export const processMeal = (meal: MealPartial): ProcessedMeal => {
  const ingredients: Array<{ name: string; measure: string }> = [];

  for (let index = 1; index <= 20; index += 1) {
    const name = meal[`strIngredient${index}`]?.trim();
    if (!name) continue;
    ingredients.push({
      name,
      measure: meal[`strMeasure${index}`]?.trim() || '',
    });
  }

  return {
    id: meal.idMeal,
    name: meal.strMeal,
    category: meal.strCategory?.trim() || '',
    area: mealArea(meal),
    steps: splitSteps(meal.strInstructions ?? ''),
    thumbnail: meal.strMealThumb,
    tags: meal.strTags
      ? meal.strTags.split(',').map((tag) => tag.trim()).filter(Boolean)
      : [],
    youtube: meal.strYoutube || null,
    source: meal.strSource || null,
    ingredients,
  };
};
