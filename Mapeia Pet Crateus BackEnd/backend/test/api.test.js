import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { createApp } from '../src/app.js'
import { db } from '../src/db.js'

function syntheticCpf() {
  const base = Array.from(randomBytes(9), (digit) => digit % 10)
  for (const length of [9, 10]) {
    const sum = base.reduce((total, digit, index) => total + digit * (length + 1 - index), 0)
    base.push((sum * 10 % 11) % 10)
  }
  return base.join('')
}

test('fluxo HTTP integrado com MySQL de teste', { skip: process.env.RUN_DB_TEST !== '1' }, async (t) => {
  const secret = randomBytes(32).toString('hex')
  const server = createApp(secret).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    await db.end()
  })
  let base = 'http://127.0.0.1:' + server.address().port
  if (process.env.RUN_VITE_PROXY_TEST === '1') {
    const frontend = process.env.VITE_TEST_ROOT
      ? resolve(process.env.VITE_TEST_ROOT)
      : fileURLToPath(new URL('../../../Mapeia Pet Crateus FrontEnd/', import.meta.url))
    const requireFrontend = createRequire(resolve(frontend, 'package.json'))
    const { createServer } = await import(pathToFileURL(requireFrontend.resolve('vite')).href)
    const vite = await createServer({ root: frontend, server: { host: '127.0.0.1', port: 0, proxy: { '/api': base } } })
    t.after(() => vite.close())
    await vite.listen()
    base = 'http://127.0.0.1:' + vite.httpServer.address().port
    assert.match(await (await fetch(base + '/')).text(), /Mapeia Pet/)
  }
  const password = 'Teste-local-123!'
  const suffix = randomBytes(5).toString('hex')
  const adminEmail = 'admin-' + suffix + '@example.com'
  const citizenEmail = 'cidadao-' + suffix + '@example.com'

  async function send(path, { method = 'GET', token, body, status = 200 } = {}) {
    const headers = {}
    if (token) headers.authorization = 'Bearer ' + token
    if (body && !(body instanceof FormData)) {
      headers['content-type'] = 'application/json'
      body = JSON.stringify(body)
    }
    const response = await fetch(base + '/api' + path, { method, headers, body })
    if (response.status !== status) assert.fail(method + ' ' + path + ': esperado ' + status + ', recebido ' + response.status + ' ' + await response.text())
    return response.headers.get('content-type')?.includes('application/json') ? response.json() : response.arrayBuffer()
  }

  const createCitizen = (email) => send('/auth/cadastro', {
    method: 'POST', status: 201, body: { email, senha: password, nome: 'Conta de teste', telefone: '88987654321', cpf: syntheticCpf() },
  })

  await send('/health')
  await send('/ocorrencias', { status: 401 })
  const citizen = await createCitizen(citizenEmail)
  const otherCitizen = await createCitizen('outro-' + suffix + '@example.com')
  await send('/ocorrencias', { token: citizen.token, status: 403 })
  await send('/auth/admin/cadastro', { method: 'POST', status: 202, body: { email: adminEmail, senha: password, telefone: '88987654321', cnpj: '11222333000181' } })
  const credentials = { email: adminEmail, senha: password }
  await send('/auth/admin/login', { method: 'POST', status: 401, body: credentials })
  await db.execute('UPDATE usuario_administrador SET ativo = 1 WHERE email = ?', [adminEmail])
  const admin = await send('/auth/admin/login', { method: 'POST', body: credentials })
  await send('/auth/login', { method: 'POST', body: { email: citizenEmail, senha: password } })

  const image = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#004d80' } }).jpeg().toBuffer()
  const photo = new Blob([image], { type: 'image/jpeg' })
  function payload(file) {
    const form = new FormData()
    for (const [name, value] of Object.entries({ tipo_animal: 'Cão', condicao_visual: 'Machucado', bairro: 'Centro', ponto_referencia: 'Praça', cor: 'Caramelo', porte: 'Médio' })) form.set(name, value)
    form.set('foto_animal', file, 'animal.jpg')
    form.set('foto_local', photo, 'local.jpg')
    return form
  }
  await send('/ocorrencias', { method: 'POST', token: citizen.token, body: payload(new Blob(['fake'], { type: 'image/jpeg' })), status: 400 })
  const report = await send('/ocorrencias', { method: 'POST', token: citizen.token, body: payload(photo), status: 201 })
  assert.match(report.protocolo, /^MP-/)
  const route = '/ocorrencias/' + report.id
  await send(route, { token: otherCitizen.token, status: 404 })
  const mine = await send('/ocorrencias/minhas', { token: citizen.token })
  assert.equal(mine.itens[0].id, report.id)
  const all = await send('/ocorrencias?bairro=Centro&status=PENDENTE&ordem=urgencia', { token: admin.token })
  assert.ok(all.itens.some((item) => item.id === report.id))
  const detail = await send(route, { token: citizen.token })
  assert.equal(detail.fotos.length, 2)
  const photoRoute = detail.fotos[0].url.slice('/api'.length)
  await send(photoRoute, { token: otherCitizen.token, status: 404 })
  assert.ok((await send(photoRoute, { token: citizen.token })).byteLength > 0)
  await send(route + '/status', { method: 'PATCH', token: citizen.token, body: { status: 'EM_ATENDIMENTO' }, status: 403 })
  await send(route + '/status', { method: 'PATCH', token: admin.token, body: { status: 'CONCLUIDO' }, status: 409 })
  await send(route + '/status', { method: 'PATCH', token: admin.token, body: { status: 'EM_ATENDIMENTO', observacao: 'Interno' } })
  const after = await send(route, { token: citizen.token })
  assert.equal(after.status_atual, 'EM_ATENDIMENTO')
  assert.equal(after.historico.length, 2)
  assert.equal('observacao' in after.historico[1], false)
  assert.equal((await send(route, { token: admin.token })).historico[1].observacao, 'Interno')
  await db.execute('UPDATE usuario_administrador SET ativo = 0 WHERE email = ?', [adminEmail])
  await send(route, { token: admin.token, status: 403 })
})
