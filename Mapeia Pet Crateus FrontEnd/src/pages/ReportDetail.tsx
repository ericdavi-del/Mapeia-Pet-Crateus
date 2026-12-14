import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { dates, statuses, type Report, type Status } from './reportTracking'
import { demoMode, errorMessage } from '../services/api'
import './AdminDashboard.css'

export function ReportImage({ photo, alt, className }: { photo: string | File; alt: string; className?: string }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (typeof photo === 'string' || !image.current) return
    const url = URL.createObjectURL(photo)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [photo])

  return <img ref={image} src={typeof photo === 'string' ? photo : undefined} alt={alt} className={className} />
}

export function ReportDetail({ report, onBack, onSave }: { report: Report; onBack: () => void; onSave?: (status: Status, note: string) => Promise<void> }) {
  const [showPhotos, setShowPhotos] = useState(false)
  const [selectedStatus, setSelectedStatus] = useState(report.status)
  const statusDialog = useRef<HTMLDialogElement>(null)
  const next = statuses[statuses.indexOf(report.status) + 1]

  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (!next || selectedStatus !== next || !onSave) return
    setPending(true)
    setError('')
    try {
      await onSave(next, String(data.get('note')).trim())
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="container admin-dashboard triage-detail">
      <button type="button" className="button detail-back" onClick={onBack}>{onSave ? '← Voltar à triagem' : '← Voltar às minhas ocorrências'}</button>
      <div>
        <h1>Ocorrência {report.id}</h1>
        <p className="triage-feedback">Registrada em {dates.format(new Date(report.date))}</p>
      </div>
      <div className="detail-layout">
        <section className="detail-card" aria-labelledby="detail-photos-title">
          <h2 id="detail-photos-title">Fotos da ocorrência</h2>
          <button className="button" type="button" aria-expanded={showPhotos} aria-controls="detail-photos" onClick={() => setShowPhotos(!showPhotos)}>
            {showPhotos ? 'Ocultar fotos' : 'Ver fotos'}
          </button>
          <div id="detail-photos" hidden={!showPhotos}>
            {showPhotos && <div className="detail-photos-grid">
              <figure>
                <figcaption>Foto do animal</figcaption>
                {report.photo ? <ReportImage photo={report.photo} alt={report.photoAlt} /> : <p>Sem arquivo anexado.</p>}
                {typeof report.photo === 'string' && <small>Imagem ilustrativa.</small>}
              </figure>
              <figure>
                <figcaption>Foto do local</figcaption>
                {report.locationPhoto ? <ReportImage photo={report.locationPhoto} alt="Local informado na ocorrência" /> : <p>Sem arquivo anexado.</p>}
              </figure>
            </div>}
          </div>
        </section>

        <section className="detail-card" aria-labelledby="detail-info-title">
          <h2 id="detail-info-title">Informações da ocorrência</h2>
          <dl className="detail-info">
            <dt>Animal</dt><dd>{report.animal}</dd>
            <dt>Condição visual</dt><dd>{report.condition}</dd>
            <dt>Bairro</dt><dd>{report.neighborhood}</dd>
            <dt>Ponto de referência</dt><dd>{report.landmark}</dd>
            {report.color && <><dt>Cor do animal</dt><dd>{report.color}</dd></>}
          </dl>
          {onSave ? <form className="login-form detail-form" onSubmit={save}>
            <div className="login-field">
              <span id="detail-status-label">Status do atendimento</span>
              <button className="button" id="detail-status" type="button" aria-haspopup="dialog" aria-labelledby="detail-status-label detail-status" onClick={() => statusDialog.current?.showModal()}>
                {selectedStatus} <span aria-hidden="true">⌄</span>
              </button>
            </div>
            {next && <div className="login-field">
              <label htmlFor="detail-note">Observação (opcional)</label>
              <textarea id="detail-note" name="note" rows={3} />
            </div>}
            {demoMode && <p className="login-hint">Atualização simulada. Nenhum atendimento real.</p>}{error && <p className="login-error" role="alert">{error}</p>}
            <div className="detail-actions">
              <button className="button" type="button" onClick={onBack}>{next ? 'Cancelar' : 'Voltar'}</button>
              {next && <button className="button primary" type="submit" disabled={pending || selectedStatus === report.status}>Salvar atualização</button>}
            </div>
          </form> : <div><strong>Status do atendimento</strong><p><span className="report-pending triage-status" data-status={report.status}>{report.status}</span></p></div>}
          {report.history.length > 0 && <section>
            <h2>Histórico de status</h2>
            <ul className="triage-history">
              {report.history.map((item) => <li key={item.next}><time dateTime={item.date}>{dates.format(new Date(item.date))}</time> · {item.previous} → {item.next}{onSave && item.note && <p>{item.note}</p>}</li>)}
            </ul>
          </section>}
        </section>
      </div>
      {onSave && <dialog ref={statusDialog} className="detail-status-dialog" aria-labelledby="detail-status-dialog-title">
        <h2 id="detail-status-dialog-title">Atualizar status</h2>
        <div className="detail-status-options">
          {statuses.map((value) => (
            <button key={value} className="button" type="button" aria-pressed={selectedStatus === value} disabled={value !== report.status && value !== next} onClick={() => {
              setSelectedStatus(value)
              statusDialog.current?.close()
            }}>{value}</button>
          ))}
          <button className="button detail-status-cancel" type="button" onClick={() => statusDialog.current?.close()}>Cancelar</button>
        </div>
      </dialog>}
    </main>
  )
}
