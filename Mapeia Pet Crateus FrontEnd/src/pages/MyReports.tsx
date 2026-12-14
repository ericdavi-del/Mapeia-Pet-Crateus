import { useEffect, useRef, useState } from 'react'
import dogPhoto from '../assets/cachorro-trilha.jpg'
import { ReportDetail } from './ReportDetail'
import type { TriageUpdates } from './reportTracking'
import { useReportDetail } from './useReportDetail'
import './MyReports.css'

export type DemoReport = {
  apiId?: string
  protocol: string
  date: Date
  animalType: string
  condition: string
  neighborhood: string
  landmark: string
  color: string
  size: string
  animalPhoto?: File
  locationPhoto?: File
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function AnimalPhoto({ report }: { report: DemoReport }) {
  const image = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (!report.animalPhoto || !image.current) return
    const url = URL.createObjectURL(report.animalPhoto)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [report.animalPhoto])

  if (report.animalPhoto) return <img ref={image} className="report-thumbnail" alt="Foto do animal relatado" />
  if (report.animalType !== 'Cão') return null
  return <img className="report-thumbnail" src={dogPhoto} alt="Foto ilustrativa de um cão" />
}

export function MyReports({ reports, onRegister, updates, token }: { token?: string; reports: DemoReport[]; onRegister: () => void; updates: TriageUpdates }) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const source = reports.find((report) => report.protocol === selectedId)
  const detail = useReportDetail(source, token)
  const selected = detail?.report ?? source
  if (source?.apiId && !detail?.report) {
    return <main className="container report-page">
      <button className="button" type="button" onClick={() => setSelectedId(null)}>Voltar às minhas ocorrências</button>
      <p role={detail?.error ? 'alert' : 'status'}>{detail?.error ?? 'Carregando ocorrência…'}</p>
    </main>
  }

  if (selected) {
    return <ReportDetail onBack={() => setSelectedId(null)} report={{
      id: selected.protocol,
      animal: selected.animalType + (selected.size ? ' • porte ' + selected.size.toLowerCase() : ''),
      condition: selected.condition,
      neighborhood: selected.neighborhood,
      landmark: selected.landmark,
      color: selected.color,
      photo: selected.animalPhoto ?? (selected.protocol === 'DEMO-0001' ? dogPhoto : undefined),
      photoAlt: 'Foto do animal relatado',
      locationPhoto: selected.locationPhoto,
      date: selected.date.toISOString(),
      status: 'Pendente',
      history: [],
      ...updates[selected.protocol],
      ...detail?.update,
    }} />
  }

  return (
    <>
      <main className="container my-reports">
        <section className="hero" aria-labelledby="my-reports-title">
          <div>
            <p className="eyebrow">Juntos pelos animais de Crateús</p>
            <h1 id="my-reports-title">Um olhar atento.<br />Um cuidado que transforma.</h1>
            <p className="intro">Viu um animal que precisa de cuidado? Registre uma ocorrência e ajude a equipe a organizar o acolhimento em nossa cidade.</p>
            <button className="button primary" type="button" onClick={onRegister}>Registrar ocorrência <span aria-hidden="true">→</span></button>
          </div>
          <figure className="hero-photo">
            <img src={dogPhoto} alt="Cachorro marrom sentado em uma trilha" width="1200" height="900" />
            <figcaption>Cada vida importa. Cada gesto também.</figcaption>
          </figure>
        </section>
        <p className="reports-motto">Cuidar fica mais simples<br />quando fazemos juntos.</p>
        <section className="reports-list" aria-labelledby="reports-list-title">
          <h2 id="reports-list-title">Ocorrências registradas</h2>
          {reports.length === 0 ? (
            <p className="reports-empty">Você ainda não registrou nenhuma ocorrência.</p>
          ) : (
            <div className="reports-table-wrap" tabIndex={0} role="region" aria-label="Lista de ocorrências">
              <table className="reports-table">
                <thead>
                  <tr><th scope="col">Animal / registro</th><th scope="col">Condição</th><th scope="col">Bairro</th><th scope="col">Status</th><th scope="col">Ação</th></tr>
                </thead>
                {reports.map((report) => {
                  const currentStatus = updates[report.protocol]?.status ?? 'Pendente'
                  return (
                    <tbody key={report.protocol}>
                      <tr>
                        <th scope="row">
                          <div className="report-animal">
                            <AnimalPhoto report={report} />
                            <div>
                              <strong>{report.animalType}{report.size && ' • porte ' + report.size.toLowerCase()}</strong>
                              <small>{report.protocol} · <time dateTime={report.date.toISOString()}>{dateFormat.format(report.date)}</time></small>
                            </div>
                          </div>
                        </th>
                        <td>{report.condition}</td>
                        <td>{report.neighborhood}</td>
                        <td><span className="report-pending triage-status" data-status={currentStatus}>{currentStatus}</span></td>
                        <td><button className="button" type="button" onClick={() => setSelectedId(report.protocol)}>Ver detalhes →</button></td>
                      </tr>
                    </tbody>
                  )
                })}
              </table>
            </div>
          )}
        </section>
      </main>
      <footer className="container footer">
        <strong>Mapeia Pet Crateús</strong>
        <p>Demonstração de serviço cívico. Não é um canal de emergência.</p>
      </footer>
    </>
  )
}
