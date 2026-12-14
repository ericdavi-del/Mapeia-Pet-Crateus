import { useState, type SubmitEvent } from 'react'
import { authenticate, demoMode, errorMessage, listReports, requestAdminAccount } from '../services/api'
import './CitizenLogin.css'
import './AdminAccess.css'

export function AdminAccess({ isSignup, onSignIn }: { isSignup: boolean; onSignIn: (session?: { token: string } & Awaited<ReturnType<typeof listReports>>) => void }) {
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState('')

  const [pending, setPending] = useState(false)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!isSignup && demoMode) {
      onSignIn()
      return
    }

    const data = new FormData(event.currentTarget)
    if (!demoMode) {
      setPending(true)
      setError('')
      try {
        const credentials = { email: String(data.get('email')), senha: String(data.get('password')) }
        if (isSignup) {
          await requestAdminAccount({ ...credentials, telefone: String(data.get('phone')), cnpj: String(data.get('cnpj')) })
          setCompleted(true)
        } else {
          const { token } = await authenticate('/admin/login', credentials)
          onSignIn({ token, ...await listReports(token, false) })
        }
      } catch (error) {
        setError(errorMessage(error))
      } finally {
        setPending(false)
      }
      return
    }
    const phone = String(data.get('phone'))
    const cnpj = String(data.get('cnpj'))
    if (!/^(?:\([0-9]{2}\) ?|[0-9]{2} ?)[0-9]{4,5}-?[0-9]{4}$/.test(phone) ||
      !/^(?:[0-9]{14}|[0-9]{2}\.[0-9]{3}\.[0-9]{3}\/[0-9]{4}-[0-9]{2})$/.test(cnpj)) {
      setError('Informe um telefone com DDD e um CNPJ fictício de 14 dígitos.')
      return
    }

    setError('')
    setCompleted(true)
  }

  return (
    <main className="container admin-access">
      <section className="citizen-panel admin-panel" aria-labelledby="admin-title">
        {completed ? (
          <div className="login-form" role="status">
            <p className="eyebrow">Acesso restrito</p>
            <h1 id="admin-title">{demoMode ? 'Solicitação simulada' : 'Solicitação registrada'}</h1>
            <p className="login-hint">A equipe precisa aprovar a solicitação antes de liberar o acesso.</p>
            <a className="button" href="?tela=administracao">Voltar ao login</a>
          </div>
        ) : (
          <form className="login-form admin-form" onSubmit={submit}>
            <p className="eyebrow">Acesso restrito</p>
            <h1 id="admin-title">{isSignup ? 'Faça seu cadastro.' : 'Acesso administrativo'}</h1>
            <p className="login-hint admin-description">{isSignup
              ? (demoMode ? 'Use dados fictícios para simular uma solicitação de acesso.' : 'Solicite acesso para sua equipe.')
              : (demoMode ? 'Use o acesso simulado para conhecer o painel de triagem.' : 'Entre com uma conta autorizada para acessar a triagem.')}</p>
            {isSignup && (
              <div className="signup-fields">
                <div className="login-field">
                  <label htmlFor="admin-phone">Telefone (WhatsApp)</label>
                  <input id="admin-phone" name="phone" type="tel" placeholder="(88) 9XXXX-XXXX" maxLength={16} required />
                </div>
                <div className="login-field">
                  <label htmlFor="admin-cnpj">CNPJ</label>
                  <input id="admin-cnpj" name="cnpj" inputMode="numeric" placeholder="XX.XXX.XXX/XXXX-XX" maxLength={18} required />
                </div>
              </div>
            )}
            <div className="login-field">
              <label htmlFor="admin-email">E-mail</label>
              <input id="admin-email" name="email" type="email" maxLength={254} required
                readOnly={demoMode && !isSignup} defaultValue={demoMode && !isSignup ? 'equipe@exemplo.com' : undefined} />
            </div>
            <div className="login-field">
              <label htmlFor="admin-password">Senha</label>
              <input id="admin-password" name="password" type="password" minLength={8} required
                autoComplete={isSignup ? 'new-password' : 'off'} readOnly={demoMode && !isSignup} defaultValue={demoMode && !isSignup ? 'demo2026' : undefined} />
            </div>
            <p className="login-hint">{isSignup ? 'Use pelo menos 8 caracteres na senha.' : (demoMode ? 'Credenciais fictícias preenchidas para esta simulação.' : '')}</p>
            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="button primary" type="submit" disabled={pending}>{pending ? 'Aguarde…' : isSignup ? 'Confirmar cadastro' : 'Entrar'}</button>
            <a className="button signup-button" href={isSignup ? '?tela=administracao' : '?tela=cadastro-administrativo'}>
              {isSignup ? 'Voltar ao login' : 'Realize seu cadastro'}
            </a>
          </form>
        )}
      </section>
    </main>
  )
}
