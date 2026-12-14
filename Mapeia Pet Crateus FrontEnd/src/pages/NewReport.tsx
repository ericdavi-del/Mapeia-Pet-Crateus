import { useRef, useState, type ChangeEvent, type SubmitEvent } from 'react'
import type { DemoReport } from './MyReports'
import { demoMode, errorMessage, submitOccurrence } from '../services/api'
import './NewReport.css'

const photoFields = [
  { name: 'animalPhoto', label: 'Foto do animal', example: 'animal-exemplo.jpg' },
  { name: 'locationPhoto', label: 'Foto do local', example: 'local-exemplo.jpg' },
] as const

type PhotoName = (typeof photoFields)[number]['name']
type PhotoSelection = { filename: string; error: string }
type Photos = Partial<Record<PhotoName, PhotoSelection>>

export function NewReport({ token, onSubmitReport, onViewReports }: { token?: string; onSubmitReport: (report: DemoReport) => void; onViewReports: () => void }) {
  const form = useRef<HTMLFormElement>(null)
  const [photos, setPhotos] = useState<Photos>({})
  const [pending, setPending] = useState(false)
  const [protocol, setProtocol] = useState('')
  const [error, setError] = useState('')

  function choosePhoto(name: PhotoName, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    const invalid = file && (file.type !== 'image/jpeg' || file.size === 0 || file.size > 5_000_000)
    const selection = {
      filename: file && !invalid ? file.name : '',
      error: invalid ? 'Escolha um JPEG de até 5 MB.' : '',
    }

    if (invalid) event.currentTarget.value = ''
    setPhotos((current) => ({ ...current, [name]: selection }))
    setError('')
  }

  function fillExample() {
    const fields = form.current?.elements
    if (!fields) return

    const example = {
      animalType: 'Cão',
      condition: 'Machucado',
      neighborhood: 'Centro',
      landmark: 'Próximo à praça, ao lado do banco de madeira',
      color: 'Caramelo',
      size: 'Médio',
    }

    for (const [name, value] of Object.entries(example)) {
      const field = fields.namedItem(name)
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = value
    }

    for (const photo of photoFields) {
      const input = fields.namedItem(photo.name)
      if (input instanceof HTMLInputElement) input.value = ''
    }

    setPhotos({
      animalPhoto: { filename: photoFields[0].example, error: '' },
      locationPhoto: { filename: photoFields[1].example, error: '' },
    })
    setError('')
  }

  async function submitReport(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)

    if (photoFields.some(({ name }) => !photos[name]?.filename)) {
      setError('Adicione a foto do animal e a foto do local.')
      return
    }

    if (['neighborhood', 'landmark'].some((name) => !String(data.get(name) ?? '').trim())) {
      setError('Preencha o bairro e o ponto de referência.')
      return
    }

    if (!demoMode && !token) {
      setError('Entre novamente para enviar a ocorrência.')
      return
    }
    const nextProtocol = demoMode ? 'DEMO-' + crypto.randomUUID().split('-')[0].toUpperCase() : ''
    const animalPhoto = data.get('animalPhoto')
    const locationPhoto = data.get('locationPhoto')
    const report: DemoReport = {
      protocol: nextProtocol,
      date: new Date(),
      animalType: String(data.get('animalType')),
      condition: String(data.get('condition')),
      neighborhood: String(data.get('neighborhood')).trim(),
      landmark: String(data.get('landmark')).trim(),
      color: String(data.get('color')).trim(),
      size: String(data.get('size')),
      animalPhoto: animalPhoto instanceof File && animalPhoto.size ? animalPhoto : undefined,
      locationPhoto: locationPhoto instanceof File && locationPhoto.size ? locationPhoto : undefined,
    }
    if (token) {
      setPending(true)
      setError('')
      try {
        const created = await submitOccurrence(token, data, report)
        report.apiId = created.id
        report.protocol = created.protocolo
      } catch (error) {
        setError(errorMessage(error))
        return
      } finally {
        setPending(false)
      }
    }
    onSubmitReport(report)
    setProtocol(report.protocol)
  }

  if (protocol) {
    const message = 'Mapeia Pet Crateús' + (demoMode ? ' (demonstração)' : '') + '\nProtocolo: ' + protocol + '\nStatus: pendente de triagem.'
    const whatsappUrl = 'https://wa.me/?text=' + encodeURIComponent(message)

    return (
      <main className="container report-page report-confirmation">
        <section className="report-card report-success" aria-labelledby="report-success-title">
          <span className="report-success-mark" aria-hidden="true">✓</span>
          <div className="report-success-summary" role="status">
            <h1 id="report-success-title">Obrigado por<br /> fazer a sua parte.</h1>
            <p>A ocorrência {demoMode ? 'fictícia ' : ''}foi registrada e está pendente de triagem.</p>
            <p>Protocolo <strong>{protocol}</strong></p>
          </div>
          <div className="report-next">
            <h2>O que acontece agora?</h2>
            <p>A equipe avalia os dados e define a prioridade.{demoMode && ' Nesta demonstração, não há atendimento real.'}</p>
          </div>
          <div className="report-success-actions">
            <button className="button primary" type="button" onClick={() => {
              setProtocol('')
              setPhotos({})
              setError('')
            }}>Registrar outra ocorrência</button>
            <button className="button" type="button" onClick={onViewReports}>Minhas ocorrências</button>
            <a className="button" href="./">Voltar ao início</a>
            <a className="button report-whatsapp" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-describedby="report-whatsapp-hint">
              Receber informações pelo WhatsApp <span aria-hidden="true"> →</span>
            </a>
            <p id="report-whatsapp-hint" className="report-hint">Abra o WhatsApp e envie a mensagem para você mesmo.</p>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="container report-page">
      <p className="eyebrow">2. Ocorrência / Cidadão identificado</p>
      <h1>Conte o que você encontrou.</h1>
      <p className="report-lead">Informações simples ajudam a priorizar o cuidado.</p>

      <div className="report-layout">
        <form className="report-card" ref={form} onSubmit={submitReport}>
          <h2>Sobre o animal</h2>
          <p className="report-hint">Todos os campos com * são obrigatórios.</p>

          {photoFields.map(({ name, label }) => (
            <div className="report-field" key={name}>
              <label htmlFor={name}>{label} *</label>
              <div className="report-upload">
                <strong aria-hidden="true">＋ Adicionar foto</strong>
                <input
                  id={name}
                  name={name}
                  type="file"
                  accept=".jpg,.jpeg,image/jpeg"
                  aria-required="true"
                  aria-describedby={name + '-hint'}
                  aria-invalid={Boolean(photos[name]?.error)}
                  onChange={(event) => choosePhoto(name, event)}
                />
                <p id={name + '-hint'} className="report-hint" aria-live="polite">
                  {photos[name]?.error || photos[name]?.filename || 'JPEG de até 5 MB'}
                </p>
              </div>
            </div>
          ))}

          <div className="report-fields">
            <div className="report-field">
              <label htmlFor="report-animal">Tipo de animal *</label>
              <select id="report-animal" name="animalType" defaultValue="" required>
                <option value="" disabled>Selecione o tipo</option>
                <option>Cão</option><option>Gato</option><option>Outro</option>
              </select>
            </div>
            <div className="report-field">
              <label htmlFor="report-condition">Condição visual *</label>
              <select id="report-condition" name="condition" defaultValue="" required>
                <option value="" disabled>Selecione a condição</option>
                <option>Saudável</option><option>Machucado</option><option>Fêmea com filhotes</option>
              </select>
            </div>
            <div className="report-field">
              <label htmlFor="report-neighborhood">Bairro *</label>
              <input id="report-neighborhood" name="neighborhood" placeholder="Ex.: Centro" maxLength={120} required />
            </div>
            <div className="report-field">
              <label htmlFor="report-landmark">Ponto de referência *</label>
              <input id="report-landmark" name="landmark" placeholder="Ex.: perto da praça" required />
            </div>
            <div className="report-field">
              <label htmlFor="report-color">Cor do animal</label>
              <input id="report-color" name="color" placeholder="Ex.: caramelo" />
            </div>
            <div className="report-field">
              <label htmlFor="report-size">Porte do animal</label>
              <select id="report-size" name="size" defaultValue="">
                <option value="">Selecione o porte</option>
                <option>Pequeno</option><option>Médio</option><option>Grande</option>
              </select>
            </div>
          </div>

          <div className="report-privacy">
            <strong>Privacidade em primeiro lugar</strong>
            <p>Evite fotografar rostos, placas e endereços particulares.</p>
          </div>
          <label className="report-check">
            <input type="checkbox" required />
            {demoMode ? 'Li o aviso e confirmo que as informações são fictícias.' : 'Li o aviso e confirmo as informações do relato.'} *
          </label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="button primary report-submit" type="submit" disabled={pending}>{pending ? 'Enviando…' : 'Enviar ocorrência →'}</button>
        </form>

        <aside className="report-guide" aria-labelledby="report-guide-title">
          <h2 id="report-guide-title">O cuidado começa com informação.</h2>
          <ol>
            <li><strong>Observe sem se aproximar</strong><p>Evite tentar capturar um animal assustado ou machucado.</p></li>
            <li><strong>Descreva o local com clareza</strong><p>Informe o bairro e uma referência que ajude a equipe a reconhecer o local.</p></li>
          </ol>
          {demoMode && <button className="button" type="button" onClick={fillExample}>Preencher com exemplo</button>}
          {demoMode && <p className="report-hint">Use dados e fotos simulados para testar o envio.</p>}
        </aside>
      </div>
    </main>
  )
}
