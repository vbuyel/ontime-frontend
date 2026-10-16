import { useId } from 'react'
import type { FilterDraft } from '@/features/storefront/find/useFilterDraft.ts'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  distanceSortOption,
  formatDurationMax,
  formatPriceMax,
  maxFromSlider,
  serviceSortOptions,
  sliderValue,
  type AddressFilter,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'

type AddressInputProps = {
  label: string
  value: string
  autoComplete: string
  maxLength: number
  onChange: (value: string) => void
}

function AddressInput({ label, value, autoComplete, maxLength, onChange }: AddressInputProps) {
  const id = useId()
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field__control"
        type="text"
        value={value}
        autoComplete={autoComplete}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

const ADDRESS_INPUTS = [
  { part: 'city', label: 'Город', autoComplete: 'address-level2', maxLength: 120 },
  { part: 'street', label: 'Улица / Проспект', autoComplete: 'street-address', maxLength: 200 },
  { part: 'building', label: 'Дом', autoComplete: 'off', maxLength: 40 },
] as const

function AddressInputs({ draft }: { draft: FilterDraft }) {
  const { address } = draft.values
  const change = (part: keyof AddressFilter) => (value: string) => {
    draft.patch({ address: { ...address, [part]: value } })
  }
  return (
    <div className="service-find__address">
      {ADDRESS_INPUTS.map(({ part, ...input }) => (
        <AddressInput key={part} value={address[part]} onChange={change(part)} {...input} />
      ))}
    </div>
  )
}

type SliderSpec = {
  label: string
  min: number
  closedMax: number
  step: number
  ends: readonly [string, string]
}

const DURATION_SLIDER: SliderSpec = {
  label: 'Длительность',
  min: DURATION_SLIDER_MIN,
  closedMax: DURATION_SLIDER_MAX,
  step: DURATION_SLIDER_STEP,
  ends: ['5 мин', '60+ мин'],
}

const PRICE_SLIDER: SliderSpec = {
  label: 'Стоимость',
  min: PRICE_SLIDER_MIN,
  closedMax: PRICE_SLIDER_MAX,
  step: PRICE_SLIDER_STEP,
  ends: ['10 BYN', '200+ BYN'],
}

type RangeSliderProps = SliderSpec & {
  valueText: string
  value: number | null
  onChange: (value: number | null) => void
}

function SliderEnds({ ends }: { ends: readonly [string, string] }) {
  return (
    <div className="service-find__slider-ends" aria-hidden="true">
      <span>{ends[0]}</span>
      <span>{ends[1]}</span>
    </div>
  )
}

function SliderHead({ id, label, valueText }: { id: string; label: string; valueText: string }) {
  return (
    <div className="service-find__slider-head">
      <label htmlFor={id}>{label}</label>
      <span>{valueText}</span>
    </div>
  )
}

function RangeSlider({ label, valueText, min, closedMax, step, value, ends, onChange }: RangeSliderProps) {
  const id = useId()
  return (
    <div className="service-find__slider">
      <SliderHead id={id} label={label} valueText={valueText} />
      <input
        id={id}
        type="range"
        min={min}
        max={closedMax + step}
        step={step}
        value={sliderValue(value, closedMax, step)}
        onChange={(event) => onChange(maxFromSlider(Number(event.target.value), closedMax))}
      />
      <SliderEnds ends={ends} />
    </div>
  )
}

function Sliders({ draft }: { draft: FilterDraft }) {
  const { duration, price } = draft.values
  return (
    <>
      <RangeSlider
        {...DURATION_SLIDER}
        valueText={formatDurationMax(duration)}
        value={duration}
        onChange={(next) => draft.patch({ duration: next })}
      />
      <RangeSlider
        {...PRICE_SLIDER}
        valueText={formatPriceMax(price)}
        value={price}
        onChange={(next) => draft.patch({ price: next })}
      />
    </>
  )
}

function SortOption({ option, draft }: { option: { value: ServiceSort; label: string }; draft: FilterDraft }) {
  return (
    <label className="service-find__sort-option">
      <input
        type="radio"
        name="service-sort"
        value={option.value}
        checked={draft.values.sort === option.value}
        onChange={() => draft.patch({ sort: option.value })}
      />
      {option.label}
    </label>
  )
}

function SortFieldset({ draft, nearbySort }: { draft: FilterDraft; nearbySort: boolean }) {
  const sortId = useId()
  const options = nearbySort ? [...serviceSortOptions, distanceSortOption] : serviceSortOptions
  return (
    <fieldset className="service-find__sort">
      <legend id={sortId}>Сортировка</legend>
      <div className="service-find__sort-options" role="radiogroup" aria-labelledby={sortId}>
        {options.map((option) => (
          <SortOption key={option.value} option={option} draft={draft} />
        ))}
      </div>
      {draft.values.sort === 'distance' ? (
        <p className="service-find__hint">Браузер запросит доступ к вашему местоположению.</p>
      ) : null}
    </fieldset>
  )
}

type FilterPanelProps = {
  draft: FilterDraft
  addressFilters: boolean
  nearbySort: boolean
  onReset: () => void
  onApply: () => void
}

export function FilterPanel({ draft, addressFilters, nearbySort, onReset, onApply }: FilterPanelProps) {
  return (
    <div className="service-find__panel">
      {addressFilters ? <AddressInputs draft={draft} /> : null}
      <Sliders draft={draft} />
      <SortFieldset draft={draft} nearbySort={nearbySort} />
      <div className="service-find__actions">
        <Button type="button" variant="quiet" onClick={onReset}>
          Сбросить
        </Button>
        <Button type="button" variant="primary" onClick={onApply}>
          Применить
        </Button>
      </div>
    </div>
  )
}
