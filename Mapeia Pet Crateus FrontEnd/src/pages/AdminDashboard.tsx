import { useState } from 'react'
import dogPhoto from '../assets/cachorro-trilha.jpg'
import catsPhoto from '../assets/gatos-jardim.jpg'
import type { DemoReport } from './MyReports'
import { ReportDetail, ReportImage } from './ReportDetail'
import { dates, statuses, type Report, type Status, type TriageUpdates } from './reportTracking'
import './MyReports.css'
import './AdminDashboard.css'
import { updateStatus } from '../services/api'
import { useReportDetail } from './useReportDetail'

const conditions = ['Machucado', 'Fêmea com filhotes', 'Saudável']

const examples: Report[] = [
  { id: 'DEMO-0001', animal: 'Cão • porte médio', condition: 'Machucado', neighborhood: 'Centro', landmark: 'Próximo à praça', photo: dogPhoto, photoAlt: 'Cão em uma trilha', date: '2026-11-26T08:40:00-03:00', status: 'Pendente', history: [] },
  { id: 'DEMO-0002', animal: 'Gata • porte pequeno', condition: 'Fêmea com filhotes', neighborhood: 'Venâncios', landmark: 'Ao lado da quadra', photo: catsPhoto, photoAlt: 'Filhotes de gato em um jardim', date: '2026-11-26T08:15:00-03:00', status: 'Em atendimento', history: [] },
  { id: 'DEMO-0003', animal: 'Cão • porte médio', condition: 'Saudável', neighborhood: 'Planalto', landmark: 'Em frente à praça', photo: dogPhoto, photoAlt: 'Cão em uma trilha', date: '2026-11-25T16:20:00-03:00', status: 'Concluído', history: [] },
]

const summaries = [
  { label: 'Ocorrências', description: 'Total de registros', status: '' },
  { label: 'Pendentes', description: 'Aguardando triagem', status: 'Pendente' },
  { label: 'Em atendimento', description: 'Cuidado em andamento', status: 'Em atendimento' },
  { label: 'Concluídas', description: 'Ciclo de cuidado fechado', status: 'Concluído' },
] as const

export function AdminDashboard({ submittedReports, updates, onUpdate, token }: {
  token?: string
  submittedReports: DemoReport[]
  updates: TriageUpdates
  onUpdate: (id: string, update: Pick<Report, 'status' | 'history'>) => void
}) {
  const reports = [
    ...submittedReports.map((report): Report => ({
      id: report.protocol,
      animal: report.animalType + (report.size ? ' • porte ' + report.size.toLowerCase() : ''),
      condition: report.condition,
      neighborhood: report.neighborhood,
      landmark: report.landmark,
      photo: report.animalPhoto,
      locationPhoto: report.locationPhoto,
      photoAlt: 'Animal da ocorrência',
      date: report.date.toISOString(),
      status: 'Pendente',
      history: [],
    })),
    ...(token ? [] : examples),
  ].map((report) => ({ ...report, ...updates[report.id] }))
  const [neighborhood, setNeighborhood] = useState('')
  const [status, setStatus] = useState('')
  const [condition, setCondition] = useState('')
  const [order, setOrder] = useState('urgency')
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')
  const neighborhoods = [...new Set(reports.map((report) => report.neighborhood))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const visibleReports = reports.filter((report) =>
    (!neighborhood || report.neighborhood === neighborhood) &&
    (!status || report.status === status) &&
    (!condition || report.condition === condition),
  ).sort((a, b) => {
    const priority = order === 'neighborhood'
      ? a.neighborhood.localeCompare(b.neighborhood, 'pt-BR')
      : conditions.indexOf(a.condition) - conditions.indexOf(b.condition)

    return priority || Date.parse(b.date) - Date.parse(a.date)
  })

  function clearFilters() {
    setNeighborhood('')
    setStatus('')
    setCondition('')
  }

  async function advanceStatus(report: Report, next: Status, note: string) {
    const source = submittedReports.find((item) => item.protocol === report.id)
    if (token && source?.apiId) await updateStatus(source.apiId, token, next, note)
    const date = new Date().toISOString()
    onUpdate(report.id, { status: next, history: [...report.history, { date, previous: report.status, next, note }] })
    setMessage(report.id + ' atualizado para ' + next + (token ? '.' : ' na demonstração.'))
    setSelectedId('')
  }

  const selectedReport = reports.find((report) => report.id === selectedId)
  const source = submittedReports.find((report) => report.protocol === selectedId)
  const detail = useReportDetail(source, token)
  if (source?.apiId && !detail?.report) {
    return <main className="container admin-dashboard">
      <button className="button detail-back" type="button" onClick={() => setSelectedId('')}>Voltar à triagem</button>
      <p role={detail?.error ? 'alert' : 'status'}>{detail?.error ?? 'Carregando ocorrência…'}</p>
    </main>
  }
  const currentReport = selectedReport && {
    ...selectedReport, ...detail?.update,
    photo: detail?.report?.animalPhoto ?? selectedReport.photo,
    locationPhoto: detail?.report?.locationPhoto ?? selectedReport.locationPhoto,
  }
  if (currentReport) return <ReportDetail report={currentReport} onBack={() => setSelectedId('')} onSave={(next, note) => advanceStatus(currentReport, next, note)} />

  return (
    <main className="container admin-dashboard">
      <p className="eyebrow">Área restrita / Ocorrências</p>
      <div className="triage-heading">
        <div>
          <h1>Painel de triagem</h1>
          <p>Um cuidado de cada vez. Organize as prioridades.</p>
        </div>
      </div>

      <section className="triage-summary" aria-label="Resumo por status">
        {summaries.map((summary) => (
          <button className="triage-metric" type="button" key={summary.label} aria-pressed={status === summary.status} onClick={() => setStatus(summary.status)}>
            <span>{summary.label}</span>
            <strong>{String(summary.status ? reports.filter((report) => report.status === summary.status).length : reports.length).padStart(2, '0')}</strong>
            <small>{summary.description}</small>
          </button>
        ))}
      </section>

      <fieldset className="triage-filters">
        <legend>Filtrar ocorrências</legend>
        <select aria-label="Filtrar por bairro" value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)}>
          <option value="">Todos os bairros</option>
          {neighborhoods.map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Filtrar por status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Todos os status</option>
          {statuses.map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Filtrar por condição" value={condition} onChange={(event) => setCondition(event.target.value)}>
          <option value="">Todas as condições</option>
          {conditions.map((value) => <option key={value}>{value}</option>)}
        </select>
        <button className="button" type="button" onClick={clearFilters}>Limpar filtros</button>
      </fieldset>

      <section aria-labelledby="triage-list-title">
        <div className="triage-heading triage-list-heading">
          <div>
            <h2 id="triage-list-title">Ocorrências recebidas</h2>
            <p>{!token && 'Dados fictícios • '}Prioridade pela condição visual</p>
          </div>
          <select aria-label="Ordenar ocorrências" value={order} onChange={(event) => setOrder(event.target.value)}>
            <option value="urgency">Maior urgência</option>
            <option value="neighborhood">Bairro de A a Z</option>
          </select>
        </div>

        {visibleReports.length === 0 ? (
          <p className="reports-empty">Nenhuma ocorrência corresponde aos filtros.</p>
        ) : (
          <div className="reports-table-wrap" tabIndex={0} role="region" aria-label="Ocorrências recebidas">
            <table className="reports-table">
              <thead><tr><th scope="col">Animal / registro</th><th scope="col">Condição</th><th scope="col">Bairro</th><th scope="col">Status</th><th scope="col">Ação</th></tr></thead>
              {visibleReports.map((report) => (
                  <tbody key={report.id}>
                    <tr>
                      <th scope="row">
                        <div className="report-animal">
                          {report.photo && <ReportImage className="report-thumbnail" photo={report.photo} alt={report.photoAlt} />}
                          <div><strong>{report.animal}</strong><small>{report.id} · <time dateTime={report.date}>{dates.format(new Date(report.date))}</time></small></div>
                        </div>
                      </th>
                      <td className={report.condition === 'Machucado' ? 'triage-injured' : undefined}>{report.condition}</td>
                      <td>{report.neighborhood}</td>
                      <td><span className="report-pending triage-status" data-status={report.status}>{report.status}</span></td>
                      <td><button className="button" type="button" onClick={() => setSelectedId(report.id)}>Ver detalhes →</button></td>
                    </tr>
                  </tbody>
              ))}
            </table>
          </div>
        )}
      </section>
      <p className="triage-feedback" role="status">{message || (!token && 'As alterações simuladas ficam disponíveis até recarregar a página.')}</p>
    </main>
  )
}
