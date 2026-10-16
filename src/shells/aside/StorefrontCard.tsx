import { useOrganization } from '@/features/common/useOrganization.ts'
import { CheckIcon, CopyIcon, ExternalLinkIcon } from '@/shells/aside/icons.tsx'
import { useCopyLink } from '@/shells/aside/useAsideState.ts'

function useOrganizationName(organizationId: string): string | undefined {
  return useOrganization(organizationId).data?.name
}

/** Online-booking link of the organization's storefront. */
export function StorefrontCard({ organizationId }: { organizationId: string }) {
  const name = useOrganizationName(organizationId)
  const fullUrl = `${window.location.origin}/b/${organizationId}`
  return (
    <section className="side-aside__card" aria-label="Ссылка для онлайн-записи">
      <CardHeader />
      <p className="side-aside__org-name">
        {name || 'Витрина организации'}
      </p>
      <div className="side-aside__link-row">
        <code className="side-aside__url-display" title={fullUrl}>
          /b/{organizationId.slice(0, 8)}…
        </code>
        <CopyButton url={fullUrl} />
      </div>
      <OpenStorefrontLink path={`/b/${organizationId}`} />
    </section>
  )
}

function CardHeader() {
  return (
    <div className="side-aside__card-header">
      <div className="side-aside__card-heading">
        <span className="side-aside__pulse" aria-hidden="true" />
        <span className="side-aside__card-title">Онлайн-запись</span>
      </div>
      <span className="side-aside__badge">Активна</span>
    </div>
  )
}

function CopyButton({ url }: { url: string }) {
  const [copied, copy] = useCopyLink(url)
  return (
    <button
      type="button"
      className={`side-aside__copy-btn ${copied ? 'side-aside__copy-btn--copied' : ''}`}
      onClick={copy}
      title={copied ? 'Скопировано!' : 'Скопировать прямую ссылку'}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span>{copied ? 'Скопировано' : 'Копировать'}</span>
    </button>
  )
}

function OpenStorefrontLink({ path }: { path: string }) {
  return (
    <a
      href={path}
      target="_blank"
      rel="noreferrer"
      className="side-aside__open-link"
    >
      <span>Открыть витрину</span>
      <ExternalLinkIcon />
    </a>
  )
}
