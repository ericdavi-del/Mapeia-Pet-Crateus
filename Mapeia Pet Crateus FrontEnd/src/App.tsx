import { useEffect, useState } from 'react'
import dogPhoto from './assets/cachorro-trilha.jpg'
import { CitizenLogin } from './pages/CitizenLogin'
import { AdminAccess } from './pages/AdminAccess'
import { AdminDashboard } from './pages/AdminDashboard'
import type { DemoReport } from './pages/MyReports'
import type { TriageUpdates } from './pages/reportTracking'
import { demoMode, type listReports } from './services/api'
import './App.css'

function App() {
  const [showCitizenGreeting, setShowCitizenGreeting] = useState(false)
  const [adminSession, setAdminSession] = useState<{ token: string } & Awaited<ReturnType<typeof listReports>>>()
  const [adminSignedIn, setAdminSignedIn] = useState(false)
  const [search, setSearch] = useState(window.location.search)
  const [submittedReports, setSubmittedReports] = useState<DemoReport[]>([])
  const [triageUpdates, setTriageUpdates] = useState<TriageUpdates>({})
  const [demoReports, setDemoReports] = useState<DemoReport[]>([])
  const params = new URLSearchParams(search)
  const isSignup = params.get('tela') === 'cadastro'
  const isCitizenLogin = params.get('tela') === 'identificacao' || isSignup
  const isAdminSignup = params.get('tela') === 'cadastro-administrativo'
  const isAdmin = params.get('tela') === 'administracao' || isAdminSignup
  const destination = params.get('destino') === 'ocorrencias' ? 'ocorrencias' : 'registro'

  useEffect(() => {
    function syncRoute() {
      setSearch(window.location.search)
      setAdminSignedIn(false)
      setAdminSession(undefined)
      setShowCitizenGreeting(false)
    }

    function followInternalLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute('download')) return
      const url = new URL(link.href)
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.hash) return
      if (url.search === window.location.search) return

      event.preventDefault()
      window.history.pushState(null, '', url)
      syncRoute()
      window.scrollTo(0, 0)
    }

    document.addEventListener('click', followInternalLink)
    window.addEventListener('popstate', syncRoute)
    return () => {
      document.removeEventListener('click', followInternalLink)
      window.removeEventListener('popstate', syncRoute)
    }
  }, [])

  return (
    <>
      {demoMode && <div className="demo">
        <p className="container"><strong>Ambiente de demonstração</strong><span>Dados e imagens ilustrativos. Nenhum atendimento real.</span></p>
      </div>}

      <header className="header">
        <div className="container header-inner">
          <a className="brand" href="./" aria-label="Mapeia Pet Crateús, início">
            <span className="brand-mark" aria-hidden="true">m</span>
            <span>Mapeia Pet<small>Crateús</small></span>
          </a>
          {adminSignedIn && <p className="login-hint">Área restrita / Triagem de ocorrências</p>}
          <nav className="access" aria-label="Áreas do sistema">
            {adminSignedIn ? <button className="button" type="button" onClick={() => { setAdminSignedIn(false); setAdminSession(undefined) }}>Sair</button> : isCitizenLogin || isAdmin ? (
              showCitizenGreeting ? (
                <div className="citizen-greeting">Olá, {demoMode && !isSignup ? 'Marcos' : 'cidadão'}<small>Seja bem-vindo</small></div>
              ) : <a className="button" href="./">Voltar ao início</a>
            ) : (
              <>
                <a className="button" href="?tela=identificacao&destino=ocorrencias">Acesso cidadão</a>
                <a className="button" href="?tela=administracao">Acesso administrativo</a>
              </>
            )}
          </nav>
        </div>
      </header>

      {adminSignedIn && isAdmin ? <AdminDashboard token={adminSession?.token} submittedReports={adminSession?.reports ?? submittedReports} updates={demoMode ? triageUpdates : adminSession?.updates ?? {}} onUpdate={(id, update) => {
        if (demoMode) setTriageUpdates((current) => ({ ...current, [id]: update }))
        else setAdminSession((current) => current && ({ ...current, updates: { ...current.updates, [id]: update } }))
      }} /> : isAdmin ? <AdminAccess key={search} isSignup={isAdminSignup} onSignIn={(session) => { setAdminSession(session); setAdminSignedIn(true) }} /> : isCitizenLogin ? <CitizenLogin key={search} destination={destination} isSignup={isSignup} onShowReports={setShowCitizenGreeting} updates={triageUpdates} demoReports={demoReports} onReportSubmitted={(report) => {
        setSubmittedReports((current) => [report, ...current])
        if (!isSignup) setDemoReports((current) => [report, ...current])
      }} /> : <>
      <main className="container">
        <section className="hero" aria-labelledby="home-title">
          <div>
            <p className="eyebrow">Juntos pelos animais de Crateús</p>
            <h1 id="home-title">Um olhar atento.<br />Um cuidado que transforma.</h1>
            <p className="intro">Viu um animal que precisa de cuidado? Registre uma ocorrência e ajude a equipe a organizar o acolhimento em nossa cidade.</p>
            <a className="button primary" href="?tela=identificacao&destino=registro">
              Registrar ocorrência <span aria-hidden="true">→</span>
            </a>
            <p className="access-note">Acesso com e-mail</p>
          </div>

          <figure className="hero-photo">
            <img
              src={dogPhoto}
              alt="Cachorro marrom sentado em uma trilha"
              width="1200"
              height="900"
              fetchPriority="high"
            />
            <figcaption>Cada vida importa. Cada gesto também.</figcaption>
          </figure>
        </section>

        <section className="guide" aria-labelledby="guide-title">
          <h2 id="guide-title">Cuidar fica mais simples<br />quando fazemos juntos.</h2>
          <ol className="steps">
            <li>
              <h3>Observe com cuidado</h3>
              <p>Mantenha distância segura e evite colocar você ou o animal em risco.</p>
            </li>
            <li>
              <h3>Conte o que encontrou</h3>
              <p>Informe a condição do animal e uma referência do local. Anexe fotos do animal e do lugar.</p>
            </li>
            <li>
              <h3>A equipe faz a triagem</h3>
              <p>As informações ajudam a organizar as prioridades de atendimento.</p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="container footer">
        <strong>Mapeia Pet Crateús</strong>
        <p>{demoMode && 'Demonstração de serviço cívico. '}Não é um canal de emergência.</p>
      </footer>

      </>}
    </>
  )
}

export default App
