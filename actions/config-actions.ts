'use server'

import { revalidatePath } from 'next/cache'
import { connectToDatabase } from '@/lib/mongodb'
import { requireActiveAdmin, requireActiveUser } from '@/lib/auth'
import { getCadastroPublicoConfig, getTafConfig } from '@/lib/config'
import { gerarCodigoCadastro } from '@/lib/cadastro-publico'
import { tafConfigSchema } from '@/lib/validation'
import { logAudit } from '@/lib/audit'
import { firstIssue } from '@/lib/serialize'
import type { CadastroPublicoConfigDoc, TafConfigDoc, TafIndice } from '@/lib/domain'

export type TafConfigPlain = {
  validadeMeses: number
  indices: TafIndice[]
  updatedAt?: string
  updatedBy?: string
}

function plain(config: TafConfigDoc): TafConfigPlain {
  return {
    validadeMeses: config.validadeMeses,
    indices: [...config.indices].sort((a, b) => a.ordem - b.ordem),
    updatedAt: config.updatedAt?.toISOString(),
    updatedBy: config.updatedBy,
  }
}

function slug(value: string) {
  return (
    value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 32) || 'indice'
  )
}

export async function getTafConfigAction() {
  await requireActiveUser()
  const { db } = await connectToDatabase()
  return plain(await getTafConfig(db))
}

export async function updateTafConfigAction(input: unknown) {
  try {
    const session = await requireActiveAdmin()
    const parsed = tafConfigSchema.safeParse(input)
    if (!parsed.success) return { error: firstIssue(parsed.error) }

    const { db } = await connectToDatabase()
    const atual = await getTafConfig(db)
    const existentes = new Map(atual.indices.map((indice) => [indice.chave, indice]))
    const usadas = new Set(atual.indices.map((indice) => indice.chave))

    const indices: TafIndice[] = []
    for (let posicao = 0; posicao < parsed.data.indices.length; posicao++) {
      const item = parsed.data.indices[posicao]
      let chave = item.chave
      if (chave) {
        if (!existentes.has(chave)) return { error: 'Um dos índices não existe mais. Recarregue a página.' }
      } else {
        const base = slug(item.rotulo)
        chave = base
        let sufixo = 2
        while (usadas.has(chave)) chave = `${base}_${sufixo++}`
        usadas.add(chave)
      }
      indices.push({ chave, rotulo: item.rotulo, unidade: item.unidade, ativo: item.ativo, ordem: posicao + 1 })
    }

    const enviadas = new Set(indices.map((indice) => indice.chave))
    for (const indice of atual.indices) {
      if (!enviadas.has(indice.chave)) indices.push({ ...indice, ativo: false, ordem: indices.length + 1 })
    }

    const fields: string[] = []
    if (atual.validadeMeses !== parsed.data.validadeMeses) fields.push('validadeMeses')
    if (JSON.stringify(atual.indices) !== JSON.stringify(indices)) fields.push('indices')

    const now = new Date()
    await db.collection<TafConfigDoc>('configuracoes').updateOne(
      { _id: 'taf' },
      { $set: { validadeMeses: parsed.data.validadeMeses, indices, updatedAt: now, updatedBy: session.matricula } },
      { upsert: true }
    )
    await logAudit(db, { by: session.matricula, action: 'update', entity: 'configuracao', entityId: 'taf', fields })
    revalidatePath('/configuracoes')
    revalidatePath('/')
    return { success: true as const }
  } catch (error) {
    console.error('Erro ao salvar configuração do TAF:', error)
    return { error: 'Erro ao salvar a configuração' }
  }
}

export type CadastroPublicoPlain = {
  ativo: boolean
  codigo?: string
  updatedAt?: string
  updatedBy?: string
}

function plainCadastro(config: CadastroPublicoConfigDoc): CadastroPublicoPlain {
  return {
    ativo: config.ativo,
    codigo: config.codigo,
    updatedAt: config.updatedAt?.toISOString(),
    updatedBy: config.updatedBy,
  }
}

export async function getCadastroPublicoConfigAction() {
  await requireActiveAdmin()
  const { db } = await connectToDatabase()
  return plainCadastro(await getCadastroPublicoConfig(db))
}

async function salvarCadastroPublico(alteracao: { ativo?: boolean; novoCodigo?: boolean }) {
  const session = await requireActiveAdmin()
  const { db } = await connectToDatabase()
  const atual = await getCadastroPublicoConfig(db)
  const ativo = alteracao.ativo ?? atual.ativo
  const codigo = alteracao.novoCodigo || !atual.codigo ? gerarCodigoCadastro() : atual.codigo
  const fields: string[] = []
  if (ativo !== atual.ativo) fields.push('ativo')
  if (codigo !== atual.codigo) fields.push('codigo')

  const now = new Date()
  await db
    .collection<CadastroPublicoConfigDoc>('configuracoes')
    .updateOne(
      { _id: 'cadastro_publico' },
      { $set: { ativo, codigo, updatedAt: now, updatedBy: session.matricula } },
      { upsert: true }
    )
  await logAudit(db, {
    by: session.matricula,
    action: 'update',
    entity: 'configuracao',
    entityId: 'cadastro_publico',
    fields,
  })
  revalidatePath('/configuracoes')
  return {
    success: true as const,
    config: plainCadastro({ _id: 'cadastro_publico', ativo, codigo, updatedAt: now, updatedBy: session.matricula }),
  }
}

export async function setCadastroPublicoAtivoAction(ativo: boolean) {
  try {
    if (typeof ativo !== 'boolean') return { error: 'Valor inválido' }
    return await salvarCadastroPublico({ ativo })
  } catch (error) {
    console.error('Erro ao alterar o link de cadastro:', error)
    return { error: 'Erro ao alterar o link de cadastro' }
  }
}

export async function gerarNovoCodigoCadastroAction() {
  try {
    return await salvarCadastroPublico({ novoCodigo: true })
  } catch (error) {
    console.error('Erro ao gerar novo link de cadastro:', error)
    return { error: 'Erro ao gerar novo link' }
  }
}
