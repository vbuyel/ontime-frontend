import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  masterEmailHint,
  personnelPatch,
  profileSchema,
  profileValues,
  teamSaveFailure,
  type ProfileValues,
} from '@/features/manage/teamForm.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormAreaField, FormTextField } from '@/ui/FormFields.tsx'
import { useGuardedSubmit } from '@/ui/useGuardedSubmit.ts'

function useProfileForm(person: Personnel) {
  return useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: profileValues(person),
    values: profileValues(person),
    resetOptions: { keepDirtyValues: true },
  })
}

type ProfileForm = ReturnType<typeof useProfileForm>

function usePersistProfile(person: Personnel, form: ProfileForm) {
  const queryClient = useQueryClient()
  return async (changes: NonNullable<ReturnType<typeof personnelPatch>>) => {
    const saved = await personnelApi.update(person.id, changes, { auth: true })
    const next = saved ?? { ...person, ...changes }
    queryClient.setQueryData(['personnel', person.id], next)
    form.reset(profileValues(next))
    void queryClient.invalidateQueries({ queryKey: ['personnel'] })
    void queryClient.invalidateQueries({ queryKey: ['storefront'] })
  }
}

/** Saves the name, e-mail and bio; returns the field errors back into the form. */
function useSaveProfile(person: Personnel, form: ProfileForm, setBanner: (text: string | null) => void) {
  const persist = usePersistProfile(person, form)
  return async (values: ProfileValues) => {
    setBanner(null)
    const changes = personnelPatch(person, values)
    if (!changes) return setBanner('Измените имя, почту или текст о мастере')
    try {
      await persist(changes)
    } catch (error) {
      const failure = teamSaveFailure(error, false)
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }
}

export function ProfileForm({ person }: { person: Personnel }) {
  const [banner, setBanner] = useState<string | null>(null)
  const form = useProfileForm(person)
  const onSubmit = useGuardedSubmit(form, useSaveProfile(person, form, setBanner))
  return (
    <section className="manage__section" aria-labelledby="team-profile">
      <h2 id="team-profile">Профиль</h2>
      <form className="manage__form" noValidate onSubmit={onSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        <FormTextField form={form} name="name" label="Имя" autoComplete="off" maxLength={200} />
        <FormTextField
          form={form}
          name="email"
          type="email"
          label="Почта мастера"
          hint={masterEmailHint}
          autoComplete="off"
          maxLength={320}
        />
        <FormAreaField form={form} name="bio" label="О мастере" hint="Этот текст виден на витрине" maxLength={2000} />
        <BusyButton type="submit" variant="primary" pending={form.formState.isSubmitting} busyLabel="Сохраняем…">
          Сохранить
        </BusyButton>
      </form>
    </section>
  )
}
