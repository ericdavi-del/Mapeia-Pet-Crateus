import { z } from 'zod'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const email = z.string().trim().max(254).email().transform((value) => value.toLowerCase())
const password = z.string().min(8).refine((value) => Buffer.byteLength(value) <= 72, 'A senha deve ter até 72 bytes.')
const numeric = (pattern, length) => z.string().trim().regex(pattern).transform((value) => value.replace(/\D/g, '')).pipe(z.string().length(length))

export const loginSchema = z.object({ email, senha: password })
export const citizenSchema = loginSchema.extend({
  nome: z.string().trim().min(2).max(150),
  telefone: numeric(/^(?:\([0-9]{2}\) ?|[0-9]{2} ?)[0-9]{5}-?[0-9]{4}$/, 11),
  cpf: numeric(/^(?:[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2})$/, 11).refine((value) => {
    if (process.env.ALLOW_FICTITIOUS_DOCUMENTS === 'true' && process.env.NODE_ENV !== 'production') return true
    if (/^(\d)\1{10}$/.test(value)) return false
    return [9, 10].every((length) => {
      const sum = [...value.slice(0, length)].reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0)
      return (sum * 10 % 11) % 10 === Number(value[length])
    })
  }, 'CPF inválido.'),
})
export const adminSchema = loginSchema.extend({
  telefone: z.string().trim().regex(/^(?:\([0-9]{2}\) ?|[0-9]{2} ?)[0-9]{4,5}-?[0-9]{4}$/).transform((value) => value.replace(/\D/g, '')),
  cnpj: numeric(/^(?:[0-9]{14}|[0-9]{2}\.[0-9]{3}\.[0-9]{3}\/[0-9]{4}-[0-9]{2})$/, 14),
})
export const statuses = ['PENDENTE', 'EM_ATENDIMENTO', 'CONCLUIDO']
export const conditions = ['Saudável', 'Machucado', 'Fêmea com filhotes']
export const reportSchema = z.object({
  tipo_animal: z.enum(['Cão', 'Gato', 'Outro']),
  condicao_visual: z.enum(conditions),
  bairro: z.string().trim().min(1).max(120),
  ponto_referencia: z.string().trim().min(1).max(2000),
  cor: z.string().trim().max(80).optional(),
  porte: z.union([z.enum(['Pequeno', 'Médio', 'Grande']), z.literal('')]).optional(),
})
export const statusSchema = z.object({
  status: z.enum(statuses),
  observacao: z.string().trim().max(2000).optional(),
})
export const idSchema = z.string().regex(/^[1-9][0-9]{0,19}$/).refine((value) => BigInt(value) <= 18446744073709551615n)
export const listSchema = z.object({
  bairro: z.string().trim().min(1).max(120).optional(),
  condicao: z.enum(conditions).optional(),
  status: z.enum(statuses).optional(),
  ordem: z.enum(['urgencia', 'bairro', 'recentes']).default('recentes'),
  pagina: z.coerce.number().int().min(1).max(100000).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(30),
})
