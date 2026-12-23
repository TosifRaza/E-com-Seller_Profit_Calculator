import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
// Local test adapter only. Never included in dist.
export function localDB() {
  const db = new DatabaseSync(':memory:')
  for (const name of fs
    .readdirSync('drizzle')
    .filter((x) => x.endsWith('.sql'))
    .sort())
    db.exec(fs.readFileSync('drizzle/' + name, 'utf8'))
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
