import { Discover } from '@/features/ai/page/Discover.tsx'
import { Hero } from '@/features/ai/page/Hero.tsx'
import { StudioSection } from '@/features/ai/page/StudioSection.tsx'
import { useAiPage } from '@/features/ai/page/useAiPage.ts'
import './ai.css'

export function AiPage() {
  const page = useAiPage()
  return (
    <div className="ai">
      <Hero page={page} />
      {page.studioOpen ? <StudioSection page={page} /> : <Discover page={page} />}
    </div>
  )
}
