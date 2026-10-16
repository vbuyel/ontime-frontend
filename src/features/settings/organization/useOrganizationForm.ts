import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { organizationsApi } from '@/api/organizations.ts'
import type { Organization, OrganizationPatch } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { timeZoneOptions } from '@/features/entry/form.ts'
import { useFormBanner } from '@/features/entry/useFormBanner.ts'
import { addressFieldAliases } from '@/features/settings/addressForm.ts'
import {
  organizationChanges,
  organizationFailure,
  organizationReady,
  organizationSchema,
  organizationValues,
  type OrganizationValues,
} from '@/features/settings/organizationForm.ts'

export type OrganizationForm = UseFormReturn<OrganizationValues>

/** Saves the changes; the stored organization replaces the cached one everywhere. */
function usePersistOrganization(form: OrganizationForm) {
  const queryClient = useQueryClient()
  return async (changes: OrganizationPatch): Promise<boolean> => {
    const saved = await organizationsApi.updateMine(changes, { auth: true })
    if (!saved || !organizationReady(saved)) return false
    queryClient.setQueryData(['organization', saved.id], saved)
    queryClient.setQueryData(['storefront', 'organization', saved.id], saved)
    if (changes.slot_step_minutes !== undefined) void queryClient.invalidateQueries({ queryKey: ['availability'] })
    form.reset(organizationValues(saved))
    return true
  }
}

function useZones(organization: Organization) {
  return useMemo(() => timeZoneOptions(organization.timezone), [organization.timezone])
}

function savedText(changes: OrganizationPatch): string {
  if (changes.slot_step_minutes === undefined) return 'Сохранено.'
  return 'Сохранено. Новый шаг слота действует в сетке записи.'
}

function useOrgForm(organization: Organization): OrganizationForm {
  return useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: organizationValues(organization),
  })
}

export function useOrganizationForm(organization: Organization, archivePending: boolean) {
  const notice = useFormBanner('Запрос не выполнен')
  const [saved, setSaved] = useState<string | null>(null)
  const form = useOrgForm(organization)
  const persist = usePersistOrganization(form)
  async function onSubmit(values: OrganizationValues) {
    if (notice.paused || archivePending) return
    notice.setBanner(null)
    setSaved(null)
    const changes = organizationChanges(organization, values)
    if (!changes) return notice.showText('Измените данные организации')
    try {
      if (await persist(changes)) setSaved(savedText(changes))
      else notice.showText('Сервер вернул непонятный ответ')
    } catch (error) {
      notice.showFailure(organizationFailure(error), form, addressFieldAliases)
    }
  }
  return { form, zones: useZones(organization), notice, saved, onSubmit: form.handleSubmit(onSubmit) }
}

export type OrganizationFormState = ReturnType<typeof useOrganizationForm>
