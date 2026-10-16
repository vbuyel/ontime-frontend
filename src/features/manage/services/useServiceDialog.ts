import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { servicesApi } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  assignServiceToMaster,
  blankService,
  defaultServiceCurrency,
  serviceCreateBody,
  servicePatch,
  serviceSaveFailure,
  serviceSchema,
  soleMasterId,
  valuesFromService,
  type ServiceFormValues,
} from '@/features/manage/serviceForm.ts'
import { publishCatalog } from '@/features/manage/services/publish.ts'

export type ServiceForm = UseFormReturn<ServiceFormValues>

export type ServiceDialogInput = {
  service: Service | null
  people: Personnel[]
  peoplePending: boolean
  peopleError: string | null
  organizationId: string
  onSaved: () => void
}

/** Picks the master by itself when there is exactly one candidate and none is chosen yet. */
function useSoleMaster(form: ServiceForm, current: Service | null, people: Personnel[]) {
  const filledMaster = useRef(false)
  useEffect(() => {
    if (filledMaster.current || form.getValues('personnel_id')) {
      filledMaster.current = true
      return
    }
    const sole = current ? soleMasterId(current.id, people) : people.length === 1 ? people[0].id : ''
    if (!sole) return
    form.setValue('personnel_id', sole)
    filledMaster.current = true
  }, [current, form, people])
}

/** The service as last saved here; `keep` stores a new version and reloads the lists. */
function useCurrentService(input: ServiceDialogInput) {
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState<Service | null>(input.service)
  function keep(saved: Service) {
    setCurrent(saved)
    publishCatalog(queryClient, saved.id)
  }
  async function ensureCreated(values: ServiceFormValues): Promise<Service> {
    if (current) return current
    const created = await servicesApi.create(serviceCreateBody(input.organizationId, values), { auth: true })
    keep(created)
    return created
  }
  return { current, keep, ensureCreated, queryClient }
}

/**
 * Create (once), then patch what changed, then move the service to the chosen master.
 * Each finished step is kept, so a retry continues where the last attempt stopped.
 */
function usePersistService(input: ServiceDialogInput) {
  const { current, keep, ensureCreated, queryClient } = useCurrentService(input)
  async function persist(values: ServiceFormValues) {
    let saved = await ensureCreated(values)
    const changes = servicePatch(saved, values)
    if (changes) {
      saved = (await servicesApi.update(saved.id, changes, { auth: true })) ?? { ...saved, ...changes }
      keep(saved)
    }
    if (values.personnel_id === soleMasterId(saved.id, input.people)) return
    await assignServiceToMaster(saved.id, values.personnel_id)
    publishCatalog(queryClient, saved.id)
  }
  return { current, persist }
}

function showSaveFailure(error: unknown, form: ServiceForm, setBanner: (text: string) => void) {
  const failure = serviceSaveFailure(error)
  if (failure.kind === 'overlap') return form.setError('duration_minutes', { message: failure.text })
  if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
  setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
}

function useServiceForm({ service, people }: ServiceDialogInput): ServiceForm {
  return useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: service ? valuesFromService(service, people) : blankService(defaultServiceCurrency),
  })
}

export function useServiceDialog(input: ServiceDialogInput) {
  const [banner, setBanner] = useState<string | null>(null)
  const form = useServiceForm(input)
  const { current, persist } = usePersistService(input)
  useSoleMaster(form, current, input.people)
  async function save(values: ServiceFormValues) {
    if (input.peoplePending || input.peopleError) return
    if (!input.organizationId) return setBanner('Организация не найдена')
    setBanner(null)
    try {
      await persist(values)
      input.onSaved()
    } catch (error) {
      showSaveFailure(error, form, setBanner)
    }
  }
  return { form, banner, current, save }
}

export type ServiceDialogState = ReturnType<typeof useServiceDialog>
