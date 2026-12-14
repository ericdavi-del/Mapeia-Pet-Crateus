import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { db, dbOptions } from './db.js'

await db.end()
const database = dbOptions.database
if (!/^[A-Za-z0-9_]{1,64}$/.test(database)) throw new Error('Nome de banco inválido.')
const connection = await mysql.createConnection({
  ...dbOptions,
  user: process.env.DB_SETUP_USER || dbOptions.user,
  password: process.env.DB_SETUP_PASSWORD ?? dbOptions.password,
  database: undefined,
})
try {
  await connection.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci', [database])
  await connection.changeUser({ database })
  const sql = await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8')
  for (const statement of sql.split(';').map((part) => part.trim()).filter(Boolean)) {
    await connection.query(statement)
  }
  const [columns] = await connection.execute(
    "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'ocorrencia'",
    [database],
  )
  const existing = new Set(columns.map((column) => column.COLUMN_NAME))
  if (!existing.has('cor')) await connection.query('ALTER TABLE ocorrencia ADD COLUMN cor VARCHAR(80) NULL')
  if (!existing.has('porte')) await connection.query("ALTER TABLE ocorrencia ADD COLUMN porte ENUM('Pequeno','Médio','Grande') NULL")
  console.log('Esquema preparado.')
} finally {
  await connection.end()
}
