import { useAuth } from '@/auth/AuthProvider.tsx'
import { PortfolioEditor } from '@/features/work/portfolio/PortfolioEditor.tsx'
import './portfolio.css'

export { PortfolioEditor }

/** This screen is only the signed-in master. An id in the address is ignored. */
export function PortfolioPage() {
  const user = useAuth().user
  if (!user) return null
  const personnelId = user.personnel_id ?? ''
  if (!personnelId) {
    return (
      <div className="portfolio-page">
        <h1>Портфолио</h1>
        <p className="portfolio-page__note">К аккаунту не привязан мастер, поэтому портфолио недоступно.</p>
      </div>
    )
  }
  return <PortfolioEditor personnelId={personnelId} organizationId={user.organization_id ?? ''} />
}
