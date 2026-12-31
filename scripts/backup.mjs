import { DatabaseSync, backup } from 'node:sqlite'
import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { randomUUID } from 'node:crypto'

const target = resolve(process.env.BACKUP_DIR || 'backups')
const source = resolve(process.env.DATA_DIR || 'data', 'ohsnap.sqlite')
const pattern = /^ohsnap-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z\.sqlite$/
if (['dist','public','docs'].some(dir => (target + sep).startsWith(resolve(dir) + sep)))
  throw Error('Jangan simpan backup di folder publik.')
process.umask(0o077)
mkdirSync(target, { recursive: true })
const file = 'ohsnap-' + new Date().toISOString().replaceAll(':', '-') + '.sqlite'
const temp = join(target, randomUUID() + '.tmp')
const db = new DatabaseSync(source, { readOnly: true })
try {
  await backup(db, temp)
  const copy = new DatabaseSync(temp)
  try {
    copy.exec('PRAGMA journal_mode=DELETE; DELETE FROM sessions')
    if (copy.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok')
      throw Error('Pemeriksaan backup gagal')
  } finally {
    copy.close()
  }
  renameSync(temp, join(target, file))
  console.log(file)
  const keep = Number(process.env.BACKUP_KEEP || 0)
  if (Number.isSafeInteger(keep) && keep > 0) {
    const files = readdirSync(target).filter(name => pattern.test(name)).sort().reverse()
    for (const old of files.slice(keep)) rmSync(join(target, old))
  }
} finally {
  db.close()
  rmSync(temp, { force: true })
}
