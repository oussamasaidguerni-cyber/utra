import * as Lucide from 'lucide-react'
import type { LucideProps } from 'lucide-react'

interface IconProps extends LucideProps {
  name: string
}

export function Icon({ name, ...props }: IconProps) {
  const icons = Lucide as unknown as Record<string, React.ComponentType<LucideProps>>
  const Comp = icons[name]
  if (!Comp) {
    return <Lucide.Circle {...props} />
  }
  return <Comp {...props} />
}
