import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-10">
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <SearchX className="h-10 w-10 text-muted-foreground" />
          <p className="font-heading text-lg font-semibold">Página não encontrada</p>
          <p className="text-sm text-muted-foreground">O registro pode ter sido excluído ou o endereço está errado.</p>
          <Button render={<Link href="/policiais" />}>Ver policiais</Button>
        </CardContent>
      </Card>
    </div>
  )
}
