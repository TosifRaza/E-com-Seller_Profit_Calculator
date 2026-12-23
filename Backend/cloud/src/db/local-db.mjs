import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
// Local test adapter only. Never included in dist.
export function localDB() {
  const db = new DatabaseSync(':memory:')
  const migrations = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../db/migrations',
  )
  for (const name of fs
    .readdirSync(migrations)
    .filter((x) => x.endsWith('.sql'))
    .sort())
    db.exec(fs.readFileSync(path.join(migrations, name), 'utf8'))
  return {
    prepare(query) {
      const stmt = db.prepare(query)
      return {
        bind(...args) {
          return { first: () => stmt.get(...args), run: () => ({ meta: stmt.run(...args) }) }
        },
      }
    },
  }
}
