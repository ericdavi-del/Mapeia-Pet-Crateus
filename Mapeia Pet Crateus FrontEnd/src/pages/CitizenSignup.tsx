import { useState, type SubmitEvent } from 'react'
import { authenticate, demoMode, errorMessage, type Session } from '../services/api'

type CitizenSignupProps = {
  destination: 'registro' | 'ocorrencias'
  onComplete: (session?: Session) => void
}

export function CitizenSignup({ destination, onComplete }: CitizenSignupProps) {
  const [error, setError] = useState('')

  const [pending, setPending] = useState(false)

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim()
    const phone = String(data.get('phone')).replace(/\D/g, '')
    const cpf = String(data.get('cpf')).replace(/\D/g, '')

    if (name.length < 2 || phone.length !== 11 || cpf.length !== 11) {
      setError('Informe um nome com pelo menos 2 caracteres, um celular com DDD e um CPF de 11 dígitos.')
      return
    }

    if (demoMode) {
      onComplete()
      return
    }

    setPending(true)
    setError('')
    try {
      onComplete(await authenticate('/cadastro', {
        nome: name, telefone: phone, cpf, email: String(data.get('email')), senha: String(data.get('password')),
      }))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="login-form citizen-signup" onSubmit={submit}>
      <p className="eyebrow">1. Identificação <span aria-hidden="true">/</span> 2. {destination === 'registro' ? 'Ocorrência' : 'Meus relatos'}</p>
      <h1 id="login-title">Faça seu cadastro.</h1>
      {demoMode && <p className="login-hint">Use dados fictícios para testar a demonstração.</p>}
      <div className="login-field">
        <label htmlFor="signup-name">Nome completo</label>
        <input id="signup-name" name="name" placeholder="Seu nome completo" maxLength={150} required />
      </div>
      <div className="signup-fields">
        <div className="login-field">
          <label htmlFor="signup-phone">Telefone (WhatsApp)</label>
          <input id="signup-phone" name="phone" type="tel" placeholder="(88) 9XXXX-XXXX" pattern="(?:\([0-9]{2}\)[ ]?|[0-9]{2}[ ]?)[0-9]{5}-?[0-9]{4}" title="Celular com DDD e 11 dígitos" required />
        </div>
        <div className="login-field">
          <label htmlFor="signup-cpf">CPF</label>
          <input id="signup-cpf" name="cpf" inputMode="numeric" placeholder="XXX.XXX.XXX-XX" pattern="(?:[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2})" title="CPF com 11 dígitos" required />
        </div>
      </div>
      <div className="login-field">
        <label htmlFor="signup-email">E-mail</label>
        <input id="signup-email" name="email" type="email" placeholder="cidadao@exemplo.com" maxLength={254} required />
      </div>
      <div className="login-field">
        <label htmlFor="signup-password">Senha</label>
        <input id="signup-password" name="password" type="password" autoComplete="new-password" minLength={8} aria-describedby="signup-password-hint" required />
        <p id="signup-password-hint" className="login-hint">Use pelo menos 8 caracteres.</p>
      </div>
      {error && <p className="login-error" role="alert">{error}</p>}
      <button className="button primary" type="submit" disabled={pending}>{pending ? 'Enviando…' : 'Confirmar cadastro'}</button>
      <a className="button signup-button" href={`?tela=identificacao&destino=${destination}`}>Já tenho conta</a>
    </form>
  )
}
