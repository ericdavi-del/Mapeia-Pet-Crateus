import { readFileSync } from 'node:fs'
import mysql from 'mysql2/promise'

export const dbOptions = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'mapeia_pet_crateus',
  supportBigNumbers: true,
  bigNumberStrings: true,
  timezone: 'Z',
  dateStrings: true,
  connectionLimit: 8,
  queueLimit: 32,
  multipleStatements: false,
  serverPublicKey: process.env.DB_SERVER_PUBLIC_KEY_PATH
    ? readFileSync(process.env.DB_SERVER_PUBLIC_KEY_PATH, 'utf8')
    : undefined,
}

export const db = mysql.createPool(dbOptions)
db.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"))

export async function transaction(work) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await work(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
