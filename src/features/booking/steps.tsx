/** The booking wizard's steps; each lives in its own module under `steps/`. */
export { errorText, loadedFrom, type Loaded } from '@/features/booking/steps/common.tsx'
export { CustomerStep } from '@/features/booking/steps/CustomerStep.tsx'
export { DayStep } from '@/features/booking/steps/DayStep.tsx'
export { MasterStep, PathStep } from '@/features/booking/steps/choices.tsx'
export { PayStep, type PaySummary } from '@/features/booking/steps/PayStep.tsx'
export { ServiceStep } from '@/features/booking/steps/ServiceStep.tsx'
export { SlotStep } from '@/features/booking/steps/SlotStep.tsx'
export { WatchForm } from '@/features/booking/steps/WatchForm.tsx'
