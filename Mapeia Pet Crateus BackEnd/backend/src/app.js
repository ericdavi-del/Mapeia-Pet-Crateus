import express from 'express'
import helmet from 'helmet'
import multer from 'multer'
import { ZodError } from 'zod'
import { authenticate, authRoutes } from './auth.js'
import { reportRoutes } from './reports.js'
import { db } from './db.js'
import { HttpError } from './validation.js'

export function createApp(secret) {
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Configure JWT_SECRET com pelo menos 32 bytes aleatórios.')
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '24kb' }))
  app.get('/api/health', async (_req, res) => {
    try {
      await db.query('SELECT 1')
      res.json({ status: 'ok' })
    } catch {
      res.status(503).json({ erro: 'Banco indisponível.' })
    }
  })
  app.use('/api/auth', authRoutes(secret))
  app.use('/api/ocorrencias', authenticate(secret), reportRoutes())
  app.use((_req, _res, next) => next(new HttpError(404, 'Rota não encontrada.')))
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error)
    if (error instanceof HttpError) return res.status(error.status).json({ erro: error.message })
    if (error instanceof ZodError) return res.status(400).json({ erro: 'Revise os campos informados.', campos: error.issues.map((issue) => ({ campo: issue.path.join('.'), mensagem: issue.message })) })
    if (error instanceof multer.MulterError) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ erro: 'Confira os campos e o limite de 5 MB por foto.' })
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ erro: 'Já existe um cadastro com esses dados.' })
    if (error.type === 'entity.too.large') return res.status(413).json({ erro: 'Requisição grande demais.' })
    if (error.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' })
    console.error('Falha na requisição:', error.code || error.name)
    res.status(500).json({ erro: 'Não foi possível concluir a operação.' })
  })
  return app
}
