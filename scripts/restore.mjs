import { DatabaseSync } from 'node:sqlite'
import { constants, copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const name = process.argv[2] || ''
if (!/^ohsnap-[0-9T.Z-]+\.sqlite$/.test(name))
  throw Error('Masukkan nama file backup Oh Snap.')
const target = process.env.DATA_DIR || 'data'
const source = join(process.env.BACKUP_DIR || 'backups', name)
process.umask(0o077)
mkdirSync(target, { recursive: true })
if (readdirSync(target).length) throw Error('Direktori tujuan harus kosong.')
const db = new DatabaseSync(source, { readOnly: true })
try {
  if (db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok' ||
      db.prepare('SELECT 1 FROM sessions LIMIT 1').get())
    throw Error('Cadangan rusak atau masih memuat sesi login.')
  db.prepare('SELECT id FROM customers LIMIT 1').get()
  db.prepare('SELECT key FROM assets LIMIT 1').get()
} finally {
  db.close()
}
copyFileSync(source, join(target, 'ohsnap.sqlite'), constants.COPYFILE_EXCL)
console.log('Cadangan dipulihkan ke direktori kosong.')
