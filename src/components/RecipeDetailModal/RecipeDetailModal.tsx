import { useEffect, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '../../api';
import { useFavorites } from '../../hooks/useFavorites';
import { useRecipeDetail } from '../../hooks/useRecipeDetail';
import { processMeal } from '../../types/recipe';
import type { MealPartial, ProcessedMeal } from '../../types/recipe';
import { Bookmark, ExternalLink, Play, Printer } from 'pixelarticons/react';
import { handleRecipeImageError, mealImageUrl } from '../../utils/recipeImage';
import { EmptyState } from '../States/EmptyState';
import { ErrorDialog } from '../States/ErrorDialog';
import { Loading } from '../States/Loading';

interface Props {
  meal: MealPartial;
  onClose: () => void;
}

export const RecipeDetailModal = ({ meal, onClose }: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const needsDetail = !meal.strInstructions;
  const detailQuery = useRecipeDetail(meal.idMeal, needsDetail);
  const { isFavorite, toggle } = useFavorites();
  const saved = isFavorite(meal.idMeal);

  const source = needsDetail ? detailQuery.data : meal;
  const processed = useMemo(() => (source ? processMeal(source) : null), [source]);
  // A shared link opens with only the id, so the name may arrive with the detail.
  const title = processed?.name || meal.strMeal || 'Recipe';

  useEffect(() => {
    if (!processed) return;
    const previousTitle = document.title;
    document.title = `${processed.name} - Recipe Discovery 98`;
    return () => {
      document.title = previousTitle;
    };
  }, [processed]);

  // A native modal, like the other dialogs: showModal() brings the focus trap,
  // Escape and the inert background. Every way out (Escape, the close button,
  // the backdrop) ends in the dialog's close event, which hands back to the URL.
  useEffect(() => {
    const dialog = dialogRef.current;
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.classList.add('recipe-print-open');

    return () => {
      document.body.classList.remove('recipe-print-open');
      // Back removes the dialog while it is still open, which skips the
      // browser's own focus return. This runs after the removal, so the page
      // is no longer inert and the opener can take focus.
      opener?.focus();
    };
  }, []);

  // The client's own errors are written for people; a bare network failure is not.
  const detailError =
    detailQuery.error instanceof ApiError
      ? detailQuery.error.message
      : 'The recipe could not be loaded. Check your connection, then try again.';

  return createPortal(
    <dialog
      ref={dialogRef}
      className="recipe-detail-dialog"
      aria-labelledby={titleId}
      onMouseDown={(event) => {
        // The window fills the dialog box, so a press on the dialog itself is
        // on the backdrop. Press, not click: a text selection dragged out of
        // the window must not close it.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      onClose={onClose}
    >
      <div className="window recipe-detail">
        <div className="title-bar">
          <div className="title-bar-text" id={titleId} title={title} dir="auto">
            {title}
          </div>
          <div className="title-bar-controls">
            <form method="dialog">
              <button type="submit" aria-label="Close" />
            </form>
          </div>
        </div>
        <div className="window-body recipe-content">
          {processed ? (
            <RecipeDetails
              meal={processed}
              saved={saved}
              onToggleSaved={() => toggle(source ?? meal)}
            />
          ) : detailQuery.isError ? (
            <ErrorDialog message={detailError} onRetry={() => void detailQuery.refetch()} />
          ) : detailQuery.isLoading ? (
            <Loading message="Loading recipe details…" />
          ) : (
            // A shared link can name a recipe TheMealDB no longer has.
            <EmptyState
              title="Recipe Not Found"
              message="TheMealDB has no recipe at this link. It may have been removed."
              actionLabel="OK"
              onAction={() => dialogRef.current?.close()}
            />
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  );
};

const RecipeDetails = ({
  meal,
  saved,
  onToggleSaved,
}: {
  meal: ProcessedMeal;
  saved: boolean;
  onToggleSaved: () => void;
}) => {
  const checklistId = useId();
  const videoUrl = isWebUrl(meal.youtube) ? meal.youtube : null;
  const sourceUrl = isWebUrl(meal.source) ? meal.source : null;

  return (
    <>
      <h2 className="print-recipe-title">{meal.name}</h2>
      <div className="recipe-header">
        <img
          src={mealImageUrl(meal.thumbnail, 'medium')}
          alt={meal.name}
          className="recipe-image"
          width={200}
          height={200}
          onError={handleRecipeImageError}
        />
        <div className="recipe-meta">
          <div className="field-row">
            <span className="meta-label">Category:</span>
            <span>{meal.category || 'Uncategorized'}</span>
          </div>
          <div className="field-row">
            <span className="meta-label">Area:</span>
            <span>{meal.area || 'Global'}</span>
          </div>
          {meal.tags.length > 0 && (
            <div className="field-row">
              <span className="meta-label">Tags:</span>
              <span>{meal.tags.join(', ')}</span>
            </div>
          )}
          <div className="button-row">
            <button
              type="button"
              className={`with-icon${saved ? ' saved' : ''}`}
              aria-pressed={saved}
              onClick={onToggleSaved}
            >
              <Bookmark width={16} height={16} aria-hidden="true" />
              {saved ? 'Saved' : 'Save'}
            </button>
            <button type="button" className="with-icon" onClick={() => window.print()}>
              <Printer width={16} height={16} aria-hidden="true" />
              Print
            </button>
            {videoUrl && (
              <button
                type="button"
                className="with-icon"
                onClick={() => window.open(videoUrl, '_blank', 'noopener,noreferrer')}
              >
                <Play width={16} height={16} aria-hidden="true" />
                Video
              </button>
            )}
            {sourceUrl && (
              <button
                type="button"
                className="with-icon"
                onClick={() => window.open(sourceUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink width={16} height={16} aria-hidden="true" />
                Source
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="recipe-sections">
        <section>
          <h3>Ingredients</h3>
          <div className="sunken-panel ingredients-list">
            {meal.ingredients.length > 0 ? (
              // A tick-off list, laid out like the Windows Setup component list.
              <ul className="ingredient-checklist">
                {meal.ingredients.map((ingredient, index) => {
                  const id = `${checklistId}-${index}`;
                  return (
                    <li className="ingredient-item" key={`${ingredient.name}-${index}`}>
                      <input type="checkbox" id={id} />
                      <label htmlFor={id}>
                        <span className="ingredient-name" dir="auto">{ingredient.name}</span>
                        {/* Keeps "Sugar 1 tsp" apart in the checkbox's name; flex drops it visually. */}
                        {' '}
                        {ingredient.measure && (
                          <span className="ingredient-measure" dir="auto">{ingredient.measure}</span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p>No ingredients were provided.</p>
            )}
          </div>
        </section>

        <section>
          <h3>Instructions</h3>
          <div className="sunken-panel instructions-text" dir="auto">
            {meal.steps.length > 0 ? (
              <ol className="instruction-steps">
                {meal.steps.map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ol>
            ) : (
              <p>No cooking instructions were provided.</p>
            )}
          </div>
        </section>
      </div>
      <p className="print-footer">
        Recipe Discovery 98 · TheMealDB · {new Date().toLocaleDateString()}
      </p>
    </>
  );
};

function isWebUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
