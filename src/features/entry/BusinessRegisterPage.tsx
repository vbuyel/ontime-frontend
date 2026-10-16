import { Link } from 'react-router'
import type { LegalForm } from '@/api/types.ts'
import { BusinessFields } from '@/features/entry/business/BusinessFields.tsx'
import { useBusinessRegister } from '@/features/entry/business/useBusinessRegister.ts'
import { EntryForm, EntryStatus, LoginLink, entryFormState } from '@/features/entry/EntryForm.tsx'

const TITLES: Record<LegalForm, string> = {
  individual: 'Регистрация ИП',
  legal_entity: 'Регистрация юридического лица',
}

function BusinessLinks({ legalForm }: { legalForm: LegalForm }) {
  return (
    <>
      <LoginLink />
      <Link className="text-link" to="/register">
        Регистрация клиента
      </Link>
      {legalForm === 'individual' ? (
        <Link className="text-link" to="/register/business">
          Регистрация юридического лица
        </Link>
      ) : (
        <Link className="text-link" to="/register/individual">
          Регистрация ИП
        </Link>
      )}
    </>
  )
}

function OrganizationCreated({ title }: { title: string }) {
  return (
    <EntryStatus
      title={title}
      tone="success"
      label="Организация создана"
      text="Войти автоматически не удалось. Войдите с указанной почтой."
      action={<LoginLink variant="button" />}
    />
  )
}

export function BusinessRegisterPage({ legalForm }: { legalForm: LegalForm }) {
  const { banner, form, zones, created, onSubmit } = useBusinessRegister(legalForm)
  if (created) return <OrganizationCreated title={TITLES[legalForm]} />
  return (
    <EntryForm
      title={TITLES[legalForm]}
      {...entryFormState(banner, form)}
      submitLabel="Создать"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<BusinessLinks legalForm={legalForm} />}
    >
      <BusinessFields form={form} zones={zones} legal={legalForm === 'legal_entity'} />
    </EntryForm>
  )
}
