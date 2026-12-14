export const statuses = ['Pendente', 'Em atendimento', 'Concluído'] as const
export type Status = (typeof statuses)[number]
export type TriageUpdates = Partial<Record<string, Pick<Report, 'status' | 'history'>>>
export const dates = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' })

export type Report = {
  id: string
  animal: string
  condition: string
  neighborhood: string
  landmark: string
  color?: string
  photo?: string | File
  locationPhoto?: File
  photoAlt: string
  date: string
  status: Status
  history: { date: string; previous: Status; next: Status; note: string }[]
}
