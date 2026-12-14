import { db } from './db.js'

const email = process.argv[2]?.trim().toLowerCase()
try {
  if (!email || process.argv.length !== 3) throw new Error('Uso: npm run admin:activate -- email@exemplo.com')
  const [result] = await db.execute('UPDATE usuario_administrador SET ativo = 1 WHERE email = ? AND ativo = 0', [email])
  if (!result.affectedRows) throw new Error('Nenhuma conta pendente encontrada para este e-mail.')
  console.log('Acesso administrativo autorizado.')
} finally {
  await db.end()
}
