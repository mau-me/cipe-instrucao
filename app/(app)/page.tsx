import Link from 'next/link'
import { Users, GraduationCap } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/app/PageHeader'

const SHORTCUTS = [
  {
    href: '/policiais',
    icon: Users,
    title: 'Policiais',
    description: 'Fichas individuais com foto, cursos, saúde e avaliação física.',
  },
  {
    href: '/cursos',
    icon: GraduationCap,
    title: 'Cursos e instruções',
    description: 'Catálogo de capacitações, turmas e participação do efetivo.',
  },
]

export default function PainelPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 py-2">
      <PageHeader title="Painel" description="Coordenação de Instrução da CIPE Polo Industrial" />
      <div className="grid gap-4 sm:grid-cols-2">
        {SHORTCUTS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <item.icon className="h-6 w-6 text-primary" />
                <CardTitle>{item.title}</CardTitle>
                <CardDescription>{item.description}</CardDescription>
              </CardHeader>
              <CardContent />
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
