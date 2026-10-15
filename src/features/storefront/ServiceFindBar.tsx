import { useId, useState } from 'react'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  distanceSortOption,
  emptyAddressFilter,
  filterIsActive,
  formatDurationMax,
  formatPriceMax,
  maxFromSlider,
  serviceSortOptions,
  sliderValue,
  type AddressFilter,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import '@/features/storefront/storefront.css'

export type ServiceFindFilters = {
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  city: string
  street: string
  building: string
}

type ServiceFindBarProps = {
  query: string
  onQuery: (value: string) => void
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  /** Apply all filter values in one call so URL/`setSearchParams` updates are not lost. */
  onApply: (filters: ServiceFindFilters) => void
  /** Show city / street / building fields (catalog). */
  addressFilters?: boolean
  /** Offer the “nearest” sort, which asks the browser for the user's location (catalog). */
  nearbySort?: boolean
  city?: string
  street?: string
  building?: string
  className?: string
}

export function ServiceFindBar({
  query,
  onQuery,
  durationMax,
  priceMax,
  sort,
  onApply,
  addressFilters = false,
  nearbySort = false,
  city = '',
  street = '',
  building = '',
  className,
}: ServiceFindBarProps) {
  const address: AddressFilter = { city, street, building }
  const [open, setOpen] = useState(false)
  const [draftDuration, setDraftDuration] = useState(durationMax)
  const [draftPrice, setDraftPrice] = useState(priceMax)
  const [draftSort, setDraftSort] = useState(sort)
  const [draftAddress, setDraftAddress] = useState(address)
  const searchId = useId()
  const durationId = useId()
  const priceId = useId()
  const sortId = useId()
  const cityId = useId()
  const streetId = useId()
  const buildingId = useId()
  const sortOptions = nearbySort ? [...serviceSortOptions, distanceSortOption] : serviceSortOptions
  const active = filterIsActive(durationMax, priceMax, sort, addressFilters ? address : emptyAddressFilter())

  function openFilters() {
    setDraftDuration(durationMax)
    setDraftPrice(priceMax)
    setDraftSort(sort)
    setDraftAddress({ city, street, building })
    setOpen(true)
  }

  function applyFilters() {
    onApply({
      durationMax: draftDuration,
      priceMax: draftPrice,
      sort: draftSort,
      city: addressFilters ? draftAddress.city.trim() : '',
      street: addressFilters ? draftAddress.street.trim() : '',
      building: addressFilters ? draftAddress.building.trim() : '',
    })
    setOpen(false)
  }

  function resetFilters() {
    setDraftDuration(null)
    setDraftPrice(null)
    setDraftSort('price')
    setDraftAddress(emptyAddressFilter())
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
            {addressFilters ? (
              <div className="service-find__address">
                <div className="field">
                  <label className="field__label" htmlFor={cityId}>
                    Город
                  </label>
                  <input
                    id={cityId}
                    className="field__control"
                    type="text"
                    value={draftAddress.city}
                    autoComplete="address-level2"
                    maxLength={120}
                    onChange={(event) => setDraftAddress((current) => ({ ...current, city: event.target.value }))}
                  />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor={streetId}>
                    Улица / Проспект
                  </label>
                  <input
                    id={streetId}
                    className="field__control"
                    type="text"
                    value={draftAddress.street}
                    autoComplete="street-address"
                    maxLength={200}
                    onChange={(event) => setDraftAddress((current) => ({ ...current, street: event.target.value }))}
                  />
                </div>
                <div className="field">
                  <label className="field__label" htmlFor={buildingId}>
                    Дом
                  </label>
                  <input
                    id={buildingId}
                    className="field__control"
                    type="text"
                    value={draftAddress.building}
                    autoComplete="off"
                    maxLength={40}
                    onChange={(event) => setDraftAddress((current) => ({ ...current, building: event.target.value }))}
                  />
                </div>
              </div>
            ) : null}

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
                {sortOptions.map((option) => (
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
              {draftSort === 'distance' ? (
                <p className="service-find__hint">Браузер запросит доступ к вашему местоположению.</p>
              ) : null}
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
