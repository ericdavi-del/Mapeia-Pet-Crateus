import type { DemoReport } from '../pages/MyReports'
import type { Status, TriageUpdates } from '../pages/reportTracking'

export const demoMode = import.meta.env.VITE_DEMO_MODE === 'true'

const statusLabels = { PENDENTE: 'Pendente', EM_ATENDIMENTO: 'Em atendimento', CONCLUIDO: 'Concluído' } as const
type ApiStatus = keyof typeof statusLabels
const statusCodes: Record<Status, ApiStatus> = { Pendente: 'PENDENTE', 'Em atendimento': 'EM_ATENDIMENTO', Concluído: 'CONCLUIDO' }

export type Session = { token: string; usuario: { nome?: string } }

type ApiReport = {
  id: string
  protocolo: string
  tipo_animal: string
  condicao_visual: string
  bairro: string
  ponto_referencia: string
  cor: string | null
  porte: string | null
  status_atual: ApiStatus
  criado_em: string
  fotos?: { tipo: 'ANIMAL' | 'LOCAL'; url: string }[]
  historico?: { status_anterior: ApiStatus | null; status_novo: ApiStatus; criado_em: string; observacao?: string }[]
}

async function request(path: string, { token, method = 'GET', body, signal }: {
  token?: string; method?: string; body?: FormData | object; signal?: AbortSignal
} = {}) {
  const headers = new Headers()
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json')
  let response: Response
  try {
    response = await fetch('/api' + path, {
      method, headers, signal, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('Não foi possível conectar à API. Confira se o backend está rodando.')
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const field = data?.campos?.[0]
    throw new Error(field ? field.campo + ': ' + field.mensagem : data?.erro || 'Não foi possível concluir a operação.')
  }
  return response
}

async function json<T>(path: string, options?: Parameters<typeof request>[1]): Promise<T> {
  return (await request(path, options)).json()
}

export function authenticate(path: '/login' | '/cadastro' | '/admin/login', body: object) {
  return json<Session>('/auth' + path, { method: 'POST', body })
}

export async function requestAdminAccount(body: object) {
  await request('/auth/admin/cadastro', { method: 'POST', body })
}

function toReport(item: ApiReport): DemoReport {
  return {
    apiId: item.id,
    protocol: item.protocolo,
    date: new Date(item.criado_em),
    animalType: item.tipo_animal,
    condition: item.condicao_visual,
    neighborhood: item.bairro,
    landmark: item.ponto_referencia,
    color: item.cor ?? '',
    size: item.porte ?? '',
  }
}

export async function listReports(token: string, own: boolean) {
  const reports: DemoReport[] = []
  const updates: TriageUpdates = {}
  const path = '/ocorrencias' + (own ? '/minhas' : '')
  for (let page = 1; ; page++) {
    const result = await json<{ itens: ApiReport[]; tem_proxima: boolean }>(path + '?limite=100&pagina=' + page, { token })
    for (const item of result.itens) {
      reports.push(toReport(item))
      updates[item.protocolo] = { status: statusLabels[item.status_atual], history: [] }
    }
    if (!result.tem_proxima) return { reports, updates }
  }
}

export async function reportDetails(report: DemoReport, token: string, signal: AbortSignal) {
  const item = await json<ApiReport>('/ocorrencias/' + report.apiId, { token, signal })
  const result = toReport(item)
  await Promise.all((item.fotos ?? []).map(async ({ tipo, url }) => {
    const blob = await (await request(url.slice('/api'.length), { token, signal })).blob()
    result[tipo === 'ANIMAL' ? 'animalPhoto' : 'locationPhoto'] = new File([blob], tipo + '.jpg', { type: blob.type })
  }))
  return {
    report: result,
    update: {
      status: statusLabels[item.status_atual],
      history: (item.historico ?? []).filter((entry) => entry.status_anterior).map((entry) => ({
        date: entry.criado_em,
        previous: statusLabels[entry.status_anterior!],
        next: statusLabels[entry.status_novo],
        note: entry.observacao ?? '',
      })),
    },
  }
}

export async function submitOccurrence(token: string, data: FormData, report: DemoReport) {
  const body = new FormData()
  body.set('tipo_animal', report.animalType)
  body.set('condicao_visual', report.condition)
  body.set('bairro', report.neighborhood)
  body.set('ponto_referencia', report.landmark)
  body.set('cor', report.color)
  body.set('porte', report.size)
  body.set('foto_animal', data.get('animalPhoto')!)
  body.set('foto_local', data.get('locationPhoto')!)
  return json<{ id: string; protocolo: string }>('/ocorrencias', { token, method: 'POST', body })
}

export async function updateStatus(id: string, token: string, status: Status, note: string) {
  await request('/ocorrencias/' + id + '/status', { token, method: 'PATCH', body: { status: statusCodes[status], observacao: note } })
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}
