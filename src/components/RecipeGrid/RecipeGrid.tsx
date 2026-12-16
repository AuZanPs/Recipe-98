import { memo } from 'react';
import type { MealPartial } from '../../types/recipe';
import { RecipeCard } from '../RecipeCard/RecipeCard';

interface Props {
  meals: MealPartial[];
  getHref: (id: string) => string;
  onSelect: (meal: MealPartial) => void;
}

export const RecipeGrid = memo(({ meals, getHref, onSelect }: Props) => (
  <div className="meals-grid">
    {meals.map((meal) => (
      <RecipeCard
        key={meal.idMeal}
        meal={meal}
        href={getHref(meal.idMeal)}
        onSelect={onSelect}
      />
    ))}
  </div>
));

RecipeGrid.displayName = 'RecipeGrid';
