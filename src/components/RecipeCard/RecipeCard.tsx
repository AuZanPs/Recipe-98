import { memo } from 'react';
import { mealImageUrl, handleRecipeImageError } from '../../utils/recipeImage';
import { isPlainClick } from '../../hooks/useUrlState';
import { mealArea } from '../../types/recipe';
import type { MealPartial } from '../../types/recipe';

interface Props {
  meal: MealPartial;
  href: string;
  onSelect: (meal: MealPartial) => void;
}

export const RecipeCard = memo(({ meal, href, onSelect }: Props) => {
  const category = meal.strCategory?.trim() || 'Uncategorized';
  const area = mealArea(meal) || 'Global';

  return (
    <article className="window meal-card">
      {/* A real link: it can be copied or opened in a new tab. */}
      <a
        className="meal-card-hitarea"
        href={href}
        aria-label={`View ${meal.strMeal} recipe`}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onSelect(meal);
        }}
      />
      <div className="title-bar">
        <div className="title-bar-text" title={meal.strMeal} dir="auto">
          {meal.strMeal}
        </div>
      </div>
      <div className="window-body meal-card-body">
        <img
          src={mealImageUrl(meal.strMealThumb, 'preview')}
          alt=""
          className="meal-thumb"
          width={88}
          height={88}
          loading="lazy"
          decoding="async"
          onError={handleRecipeImageError}
        />
        <div className="meal-text">
          <p className="meal-meta-line" dir="auto">{category} | {area}</p>
          <p className="meal-hint">Open for ingredients and instructions</p>
        </div>
      </div>
    </article>
  );
});

RecipeCard.displayName = 'RecipeCard';
