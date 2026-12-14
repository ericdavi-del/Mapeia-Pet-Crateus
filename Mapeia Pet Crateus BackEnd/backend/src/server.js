import { createApp } from './app.js'
import { db } from './db.js'

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3001)
const app = createApp(process.env.JWT_SECRET)
const server = app.listen(port, host, () => console.log('API em http://' + host + ':' + port))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(async () => { await db.end() })
  })
}
