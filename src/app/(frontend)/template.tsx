import { TabPageTransition } from '@/components/TabPageTransition'

export default function FrontendTemplate({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-enter">
      <TabPageTransition>{children}</TabPageTransition>
    </div>
  )
}
