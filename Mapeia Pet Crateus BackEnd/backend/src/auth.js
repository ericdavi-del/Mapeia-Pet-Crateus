import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from './db.js'
import { HttpError, adminSchema, citizenSchema, loginSchema } from './validation.js'

const audience = 'mapeia-pet-web'
const issuer = 'mapeia-pet-api'
const dummyHash = await bcrypt.hash(randomBytes(24).toString('hex'), 12)

export function authRoutes(secret) {
  const router = Router()
  router.use(rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { erro: 'Muitas tentativas. Tente novamente mais tarde.' } }))

  function tokenFor(account, role) {
    return jwt.sign({ role }, secret, { algorithm: 'HS256', subject: String(account.id), audience, issuer, expiresIn: '1h' })
  }

  async function login(req, res, role) {
    const { email, senha } = loginSchema.parse(req.body)
    const query = role === 'admin'
      ? 'SELECT id_administrador AS id, email, senha_hash, ativo FROM usuario_administrador WHERE email = ?'
      : 'SELECT id_usuario AS id, nome, email, senha_hash FROM usuario WHERE email = ?'
    const [[account]] = await db.execute(query, [email])
    const valid = await bcrypt.compare(senha, account?.senha_hash ?? dummyHash)
    if (!account || !valid || (role === 'admin' && !account.ativo)) throw new HttpError(401, 'Credenciais inválidas ou acesso indisponível.')
    res.json({ token: tokenFor(account, role), usuario: { id: account.id, email: account.email, nome: account.nome, perfil: role } })
  }

  router.post('/login', (req, res) => login(req, res, 'cidadao'))
  router.post('/admin/login', (req, res) => login(req, res, 'admin'))

  router.post('/cadastro', async (req, res) => {
    const { nome, email, telefone, cpf, senha } = citizenSchema.parse(req.body)
    const hash = await bcrypt.hash(senha, 12)
    const [result] = await db.execute(
      'INSERT INTO usuario (nome, email, telefone_whatsapp, cpf, senha_hash) VALUES (?, ?, ?, ?, ?)',
      [nome, email, telefone, cpf, hash],
    )
    const account = { id: String(result.insertId), nome, email }
    res.status(201).json({ token: tokenFor(account, 'cidadao'), usuario: { ...account, perfil: 'cidadao' } })
  })

  router.post('/admin/cadastro', async (req, res) => {
    const { email, telefone, cnpj, senha } = adminSchema.parse(req.body)
    const hash = await bcrypt.hash(senha, 12)
    await db.execute(
      'INSERT INTO usuario_administrador (email, telefone, cnpj, senha_hash, ativo) VALUES (?, ?, ?, ?, 0)',
      [email, telefone, cnpj, hash],
    )
    res.status(202).json({ mensagem: 'Solicitação registrada. Aguardando aprovação.' })
  })

  return router
}

export function authenticate(secret) {
  return async (req, _res, next) => {
    const match = /^Bearer ([^ ]+)$/.exec(req.get('Authorization') || '')
    if (!match) throw new HttpError(401, 'Entre para continuar.')
    let payload
    try {
      payload = jwt.verify(match[1], secret, { algorithms: ['HS256'], audience, issuer })
    } catch {
      throw new HttpError(401, 'Sessão inválida ou expirada.')
    }

    if (!['admin', 'cidadao'].includes(payload.role) || !/^[1-9][0-9]{0,19}$/.test(payload.sub || '')) throw new HttpError(401, 'Sessão inválida.')
    if (payload.role === 'admin') {
      const [[account]] = await db.execute('SELECT ativo FROM usuario_administrador WHERE id_administrador = ?', [payload.sub])
      if (!account?.ativo) throw new HttpError(403, 'Acesso administrativo indisponível.')
    }
    req.user = { id: payload.sub, role: payload.role }
    next()
  }
}

export function roleRequired(role) {
  return (req, _res, next) => {
    if (req.user.role !== role) throw new HttpError(403, 'Acesso restrito.')
    next()
  }
}
