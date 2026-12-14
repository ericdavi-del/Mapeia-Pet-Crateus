import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import sharp from 'sharp'
import { db, transaction } from './db.js'
import { roleRequired } from './auth.js'
import { HttpError, idSchema, listSchema, reportSchema, statuses, statusSchema } from './validation.js'

const folder = resolve(process.env.UPLOAD_DIR || './uploads')
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5_000_000, files: 2, fields: 6, parts: 8, fieldSize: 12_000 } })
const uploadsPerIp = rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { erro: 'Muitos envios. Tente novamente em instantes.' } })
const fields = upload.fields([{ name: 'foto_animal', maxCount: 1 }, { name: 'foto_local', maxCount: 1 }])
const select = 'id_ocorrencia AS id, protocolo, tipo_animal, condicao_visual, bairro, ponto_referencia, cor, porte, status_atual, criado_em, atualizado_em'
const iso = (value) => value ? value.replace(' ', 'T') + 'Z' : null
const serialize = (row) => ({ ...row, criado_em: iso(row.criado_em), atualizado_em: iso(row.atualizado_em) })

function scope(user) {
  return user.role === 'cidadao' ? { sql: ' AND usuario_id = ?', params: [user.id] } : { sql: '', params: [] }
}

async function list(req, res, own) {
  const filters = listSchema.parse(req.query)
  const clauses = []
  const params = []
  if (own) { clauses.push('usuario_id = ?'); params.push(req.user.id) }
  for (const [column, value] of [['bairro', filters.bairro], ['condicao_visual', filters.condicao], ['status_atual', filters.status]]) {
    if (value) { clauses.push(column + ' = ?'); params.push(value) }
  }
  const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : ''
  const ordering = {
    urgencia: "CASE condicao_visual WHEN 'Machucado' THEN 0 WHEN 'Fêmea com filhotes' THEN 1 ELSE 2 END, ",
    bairro: 'bairro ASC, ',
    recentes: '',
  }[filters.ordem]
  const [rows] = await db.execute('SELECT ' + select + ' FROM ocorrencia' + where +
    ' ORDER BY ' + ordering + 'criado_em DESC, id_ocorrencia DESC LIMIT ? OFFSET ?',
  [...params, String(filters.limite + 1), String((filters.pagina - 1) * filters.limite)])
  res.json({ itens: rows.slice(0, filters.limite).map(serialize), pagina: filters.pagina, tem_proxima: rows.length > filters.limite })
}

async function jpeg(file) {
  if (!file || file.mimetype !== 'image/jpeg') throw new HttpError(400, 'Envie uma foto JPEG do animal e outra do local, de até 5 MB cada.')
  try {
    const image = sharp(file.buffer, { limitInputPixels: 25_000_000 })
    if ((await image.metadata()).format !== 'jpeg') throw new Error('Formato inválido')
    return await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
  } catch {
    throw new HttpError(400, 'Uma das fotos JPEG é inválida ou grande demais.')
  }
}

export function reportRoutes() {
  const router = Router()

  router.get('/minhas', roleRequired('cidadao'), (req, res) => list(req, res, true))
  router.get('/', roleRequired('admin'), (req, res) => list(req, res, false))

  router.post('/', roleRequired('cidadao'), uploadsPerIp, fields, async (req, res) => {
    const { tipo_animal, condicao_visual, bairro, ponto_referencia, cor, porte } = reportSchema.parse(req.body)
    const buffers = await Promise.all([jpeg(req.files?.foto_animal?.[0]), jpeg(req.files?.foto_local?.[0])])
    const photos = ['ANIMAL', 'LOCAL'].map((type, index) => ({ type, filename: randomUUID() + '.jpg', buffer: buffers[index] }))
    const protocol = 'MP-' + randomUUID().replace(/-/g, '').slice(0, 24).toUpperCase()
    const written = []
    let id
    try {
      await mkdir(folder, { recursive: true })
      for (const photo of photos) {
        const path = resolve(folder, photo.filename)
        await writeFile(path, photo.buffer, { flag: 'wx' })
        written.push(path)
      }
      id = await transaction(async (connection) => {
        const [result] = await connection.execute(
          'INSERT INTO ocorrencia (usuario_id, protocolo, tipo_animal, condicao_visual, bairro, ponto_referencia, cor, porte) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [req.user.id, protocol, tipo_animal, condicao_visual, bairro, ponto_referencia, cor || null, porte || null],
        )
        const id = String(result.insertId)
        for (const { type, filename } of photos) {
          await connection.execute('INSERT INTO foto_ocorrencia (ocorrencia_id, tipo_foto, url_arquivo) VALUES (?, ?, ?)', [id, type, filename])
        }
        await connection.execute("INSERT INTO historico_status (ocorrencia_id, status_novo) VALUES (?, 'PENDENTE')", [id])
        return id
      })
    } catch (error) {
      await Promise.allSettled(written.map((path) => unlink(path)))
      throw error
    }
    res.status(201).location('/api/ocorrencias/' + id).json({ id, protocolo: protocol, status_atual: 'PENDENTE' })
  })

  router.get('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const access = scope(req.user)
    const [[report]] = await db.execute('SELECT ' + select + ' FROM ocorrencia WHERE id_ocorrencia = ?' + access.sql, [id, ...access.params])
    if (!report) throw new HttpError(404, 'Ocorrência não encontrada.')
    const [[photos], [history]] = await Promise.all([
      db.execute('SELECT id_foto AS id, tipo_foto AS tipo FROM foto_ocorrencia WHERE ocorrencia_id = ? ORDER BY id_foto', [id]),
      db.execute('SELECT status_anterior, status_novo, criado_em' +
        (req.user.role === 'admin' ? ', observacao, administrador_id' : '') +
        ' FROM historico_status WHERE ocorrencia_id = ? ORDER BY id_historico', [id]),
    ])
    res.json({ ...serialize(report), fotos: photos.map((photo) => ({ ...photo, url: '/api/ocorrencias/' + id + '/fotos/' + photo.id })), historico: history.map((entry) => ({ ...entry, criado_em: iso(entry.criado_em) })) })
  })

  router.get('/:id/fotos/:foto', async (req, res, next) => {
    const id = idSchema.parse(req.params.id)
    const photoId = idSchema.parse(req.params.foto)
    const access = scope(req.user)
    const [[photo]] = await db.execute('SELECT url_arquivo FROM foto_ocorrencia JOIN ocorrencia ON ocorrencia_id = id_ocorrencia WHERE ocorrencia_id = ? AND id_foto = ?' + access.sql, [id, photoId, ...access.params])
    if (!photo || !/^[a-f0-9-]{36}\.jpg$/.test(photo.url_arquivo)) throw new HttpError(404, 'Foto não encontrada.')
    res.type('jpeg').sendFile(photo.url_arquivo, { root: folder, cacheControl: false }, (error) => {
      if (error) next(error.status === 404 ? new HttpError(404, 'Foto não encontrada.') : error)
    })
  })

  router.patch('/:id/status', roleRequired('admin'), async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const { status, observacao } = statusSchema.parse(req.body)
    await transaction(async (connection) => {
      const [[report]] = await connection.execute('SELECT status_atual FROM ocorrencia WHERE id_ocorrencia = ? FOR UPDATE', [id])
      if (!report) throw new HttpError(404, 'Ocorrência não encontrada.')
      if (statuses[statuses.indexOf(report.status_atual) + 1] !== status) throw new HttpError(409, 'O status atual não permite essa transição.')
      await connection.execute('UPDATE ocorrencia SET status_atual = ? WHERE id_ocorrencia = ?', [status, id])
      await connection.execute('INSERT INTO historico_status (ocorrencia_id, administrador_id, status_anterior, status_novo, observacao) VALUES (?, ?, ?, ?, ?)',
        [id, req.user.id, report.status_atual, status, observacao || null])
    })
    res.json({ id, status_atual: status })
  })
  return router
}
