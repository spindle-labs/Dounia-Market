import Link from 'next/link'
import { Button } from '@/components/ui/button'

export function EmptyList({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#f6f7f5] p-6">
      <div>
        <p className="font-semibold tracking-[-0.015em] text-foreground">{title}</p>
        <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">{text}</p>
      </div>
      <Button asChild className="rounded-full">
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  )
}
