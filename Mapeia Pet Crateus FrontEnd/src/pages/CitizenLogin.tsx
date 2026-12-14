import { useState, type SubmitEvent } from 'react'
import catsPhoto from '../assets/gatos-jardim.jpg'
import { CitizenSignup } from './CitizenSignup'
import { NewReport } from './NewReport'
import { MyReports, type DemoReport } from './MyReports'
import type { TriageUpdates } from './reportTracking'
import { authenticate, demoMode, errorMessage, listReports, type Session } from '../services/api'
import './CitizenLogin.css'

const demoEmail = 'cidadao@exemplo.com'
const demoPassword = 'demo2026'
const sampleReport: DemoReport = {
  protocol: 'DEMO-0001',
  date: new Date('2026-11-26T08:40:00-03:00'),
  animalType: 'Cão',
  condition: 'Machucado',
  neighborhood: 'Centro',
  landmark: 'Próximo à praça',
  color: 'Caramelo',
  size: 'Médio',
}

type CitizenLoginProps = {
  destination: 'registro' | 'ocorrencias'
  isSignup: boolean
  onShowReports: (show: boolean) => void
  updates: TriageUpdates
  demoReports: DemoReport[]
  onReportSubmitted: (report: DemoReport) => void
}

export function CitizenLogin({ destination, isSignup, onShowReports, onReportSubmitted, updates, demoReports }: CitizenLoginProps) {
  const [message, setMessage] = useState('')
  const [token, setToken] = useState<string>()
  const [pending, setPending] = useState(false)
  const [serverUpdates, setServerUpdates] = useState<TriageUpdates>({})
  const [signedIn, setSignedIn] = useState(false)
  const [reports, setReports] = useState<DemoReport[]>(isSignup || !demoMode ? [] : [...demoReports, sampleReport])
  const [screen, setScreen] = useState(destination)
  const isReport = destination === 'registro'
  const showIntro = isReport && !isSignup

  function changeScreen(next: CitizenLoginProps['destination']) {
    setScreen(next)
    onShowReports(next === 'ocorrencias')
  }

  function enterCitizenArea(session?: Session) {
    setToken(session?.token)
    setSignedIn(true)
    changeScreen(destination)
  }

  async function enter(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)

    if (!demoMode) {
      setPending(true)
      setMessage('')
      try {
        const session = await authenticate('/login', { email: String(data.get('email')), senha: String(data.get('password')) })
        const result = await listReports(session.token, true)
        setReports(result.reports)
        setServerUpdates(result.updates)
        enterCitizenArea(session)
      } catch (error) {
        setMessage(errorMessage(error))
      } finally {
        setPending(false)
      }
      return
    }

    if (String(data.get('email')).trim().toLowerCase() !== demoEmail || data.get('password') !== demoPassword) {
      setMessage('Use o e-mail e a senha de demonstração informados abaixo.')
      return
    }

    setMessage('')
    enterCitizenArea()
  }

  if (signedIn) {
    return screen === 'registro' ? (
      <NewReport token={token} onSubmitReport={(report) => {
        setReports((current) => [report, ...current])
        if (demoMode) onReportSubmitted(report)
      }} onViewReports={() => changeScreen('ocorrencias')} />
    ) : <MyReports reports={reports} token={token} updates={demoMode ? updates : serverUpdates} onRegister={() => changeScreen('registro')} />
  }

  return (
    <main className={`container citizen-login${showIntro ? '' : ' citizen-login-centered'}`}>
      {showIntro && <section className="citizen-intro" aria-labelledby="citizen-title">
        <p className="eyebrow">Área do cidadão</p>
        <h1 id="citizen-title">Seu olhar é o<br /> primeiro passo.</h1>
        <p>Identifique-se para registrar uma ocorrência com segurança e responsabilidade.</p>
        <img src={catsPhoto} alt="Dois filhotes de gato em um jardim" width="960" height="570" />
      </section>}

      <section className="citizen-panel" aria-labelledby="login-title">
        {isSignup ? (
          <CitizenSignup destination={destination} onComplete={enterCitizenArea} />
        ) : (
          <form className="login-form" onSubmit={enter}>
            <p className="eyebrow">1. Identificação <span aria-hidden="true">/</span> 2. {isReport ? 'Ocorrência' : 'Meus relatos'}</p>
            {isReport ? (
              <h2 id="login-title">Antes de registrar, entre.</h2>
            ) : (
              <h1 id="login-title">Faça login para acessar sua conta.</h1>
            )}
            <div className="login-field">
              <label htmlFor="citizen-email">E-mail</label>
              <input id="citizen-email" name="email" type="email" autoComplete="off" defaultValue={demoMode ? demoEmail : undefined} required />
            </div>
            <div className="login-field">
              <label htmlFor="citizen-password">Senha</label>
              <input id="citizen-password" name="password" type="password" autoComplete="off" defaultValue={demoMode ? demoPassword : undefined} required />
            </div>
            {demoMode && <p className="login-hint">Conta fictícia preenchida. Senha de teste: <strong>{demoPassword}</strong>.</p>}
            {message && <p role="alert" className="login-error">{message}</p>}
            <button className="button primary" type="submit" disabled={pending}>{pending ? 'Entrando…' : demoMode ? 'Entrar na demonstração' : 'Entrar'}</button>
            <a className="button signup-button" href={`?tela=cadastro&destino=${destination}`}>Realize seu cadastro</a>
          </form>
        )}
      </section>
    </main>
  )
}
