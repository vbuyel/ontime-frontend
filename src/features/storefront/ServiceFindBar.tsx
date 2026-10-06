import { useId, useState } from 'react'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  filterIsActive,
  formatDurationMax,
  formatPriceMax,
  maxFromSlider,
  serviceSortOptions,
  sliderValue,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import '@/features/storefront/storefront.css'

export type ServiceFindFilters = {
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
}

type ServiceFindBarProps = {
  query: string
  onQuery: (value: string) => void
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  /** Apply all filter values in one call so URL/`setSearchParams` updates are not lost. */
  onApply: (filters: ServiceFindFilters) => void
  className?: string
}

export function ServiceFindBar({
  query,
  onQuery,
  durationMax,
  priceMax,
  sort,
  onApply,
  className,
}: ServiceFindBarProps) {
  const [open, setOpen] = useState(false)
  const [draftDuration, setDraftDuration] = useState(durationMax)
  const [draftPrice, setDraftPrice] = useState(priceMax)
  const [draftSort, setDraftSort] = useState(sort)
  const searchId = useId()
  const durationId = useId()
  const priceId = useId()
  const sortId = useId()
  const active = filterIsActive(durationMax, priceMax, sort)

  function openFilters() {
    setDraftDuration(durationMax)
    setDraftPrice(priceMax)
    setDraftSort(sort)
    setOpen(true)
  }

  function applyFilters() {
    onApply({ durationMax: draftDuration, priceMax: draftPrice, sort: draftSort })
    setOpen(false)
  }

  function resetFilters() {
    setDraftDuration(null)
    setDraftPrice(null)
    setDraftSort('price')
  }

  return (
    <>
      <form
        className={className}
        role="search"
        aria-label="Поиск и фильтры услуг"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="field service-find__field">
          <label className="field__label" htmlFor={searchId}>
            Поиск по названию
          </label>
          <div className="service-find__row">
            <input
              id={searchId}
              className="field__control"
              type="search"
              value={query}
              autoComplete="off"
              maxLength={100}
              onChange={(event) => onQuery(event.target.value)}
            />
            <Button
              type="button"
              variant={active ? 'primary' : 'normal'}
              className="service-find__filter-btn"
              aria-expanded={open}
              aria-haspopup="dialog"
              onClick={openFilters}
            >
              Фильтр
            </Button>
          </div>
        </div>
      </form>
      {open ? (
        <Dialog title="Фильтр услуг" onClose={() => setOpen(false)}>
          <div className="service-find__panel">
            <div className="service-find__slider">
              <div className="service-find__slider-head">
                <label htmlFor={durationId}>Длительность</label>
                <span>{formatDurationMax(draftDuration)}</span>
              </div>
              <input
                id={durationId}
                type="range"
                min={DURATION_SLIDER_MIN}
                max={DURATION_SLIDER_MAX + DURATION_SLIDER_STEP}
                step={DURATION_SLIDER_STEP}
                value={sliderValue(draftDuration, DURATION_SLIDER_MAX, DURATION_SLIDER_STEP)}
                onChange={(event) =>
                  setDraftDuration(maxFromSlider(Number(event.target.value), DURATION_SLIDER_MAX))
                }
              />
              <div className="service-find__slider-ends" aria-hidden="true">
                <span>5 мин</span>
                <span>60+ мин</span>
              </div>
            </div>

            <div className="service-find__slider">
              <div className="service-find__slider-head">
                <label htmlFor={priceId}>Стоимость</label>
                <span>{formatPriceMax(draftPrice)}</span>
              </div>
              <input
                id={priceId}
                type="range"
                min={PRICE_SLIDER_MIN}
                max={PRICE_SLIDER_MAX + PRICE_SLIDER_STEP}
                step={PRICE_SLIDER_STEP}
                value={sliderValue(draftPrice, PRICE_SLIDER_MAX, PRICE_SLIDER_STEP)}
                onChange={(event) => setDraftPrice(maxFromSlider(Number(event.target.value), PRICE_SLIDER_MAX))}
              />
              <div className="service-find__slider-ends" aria-hidden="true">
                <span>10 BYN</span>
                <span>200+ BYN</span>
              </div>
            </div>

            <fieldset className="service-find__sort">
              <legend id={sortId}>Сортировка</legend>
              <div className="service-find__sort-options" role="radiogroup" aria-labelledby={sortId}>
                {serviceSortOptions.map((option) => (
                  <label key={option.value} className="service-find__sort-option">
                    <input
                      type="radio"
                      name="service-sort"
                      value={option.value}
                      checked={draftSort === option.value}
                      onChange={() => setDraftSort(option.value)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="service-find__actions">
              <Button type="button" variant="quiet" onClick={resetFilters}>
                Сбросить
              </Button>
              <Button type="button" variant="primary" onClick={applyFilters}>
                Применить
              </Button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
