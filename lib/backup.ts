import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const {
  IDRIVE_ENDPOINT: endpoint,
  IDRIVE_REGION: region,
  IDRIVE_BUCKET: bucket,
  IDRIVE_ACCESS_KEY_ID: accessKeyId,
  IDRIVE_SECRET_ACCESS_KEY: secretAccessKey,
  IDRIVE_SYNC_DIR: sync,
} = process.env
const mode = process.env.IDRIVE_MODE || 'backup'
if (!['primary', 'backup'].includes(mode)) throw Error('IDRIVE_MODE harus primary atau backup')
const primary = mode === 'primary'
const e2 = [endpoint, region, bucket, accessKeyId, secretAccessKey]
if ((primary || e2.some(Boolean)) && !e2.every(Boolean))
  throw Error('Konfigurasi IDrive e2 belum lengkap')
if (endpoint && !endpoint.startsWith('https://'))
  throw Error('Gunakan HTTPS untuk IDrive e2')
if (primary && endpoint && new URL(endpoint).origin !== endpoint.replace(/\/$/, ''))
  throw Error('Gunakan origin HTTPS endpoint e2 tanpa jalur tambahan')
const source = JSON.stringify([endpoint?.replace(/\/$/, ''), region, bucket])
const client = endpoint
  ? new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: {
        accessKeyId: accessKeyId!,
        secretAccessKey: secretAccessKey!,
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
    })
  : null
export const hasIDrive = Boolean(client)
export const destination = client
  ? primary ? 'IDrive e2 (media utama)' : 'IDrive e2 (cadangan)'
  : sync
    ? 'Folder IDrive Backup'
    : 'Server lokal'
async function copy(key: string, body: Uint8Array, mime: string) {
  if (client) {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: mime,
      }),
    )
  } else if (sync) {
    const target = join(sync, key)
    await mkdir(join(target, '..'), { recursive: true, mode: 0o700 })
    await writeFile(target, body, { mode: 0o600 })
  }
}
export type RemoteMedia = { source: string; object: string; bytes: number }

export async function readMedia(
  remote: RemoteMedia,
  range?: { start: number; end: number },
) {
  if (!client || remote.source !== source) throw Error('Konfigurasi media tidak cocok')
  const response = await client.send(new GetObjectCommand({
    Bucket: bucket, Key: remote.object,
    Range: range ? 'bytes=' + range.start + '-' + range.end : undefined,
  }))
  const expected = range ? range.end - range.start + 1 : remote.bytes
  if (!response.Body || response.ContentLength !== expected ||
      (range && response.ContentRange !== 'bytes ' + range.start + '-' + range.end + '/' + remote.bytes)) {
    if (response.Body && 'destroy' in response.Body) response.Body.destroy()
    throw Error('Ukuran media tidak cocok')
  }
  const data = await response.Body.transformToByteArray()
  if (data.byteLength !== expected) throw Error('Media tidak lengkap')
  return data
}

export async function storeEntry(
  event: string,
  key: string,
  bytes: Uint8Array,
  mime: string,
  meta: { type: string; ext: string; author: string; note: string },
) {
  if (!client && !sync) return
  const path = 'ohsnap/' + event + '/' + key
  const object = path + '.' + meta.ext
  if (bytes.length) await copy(object, bytes, mime)
  // In primary mode omit the metadata sidecar. Guided notes have their own text object.
  if (primary) return bytes.length ? { source, object, bytes: bytes.length } : undefined
  await copy(
    path + '.json',
    Buffer.from(JSON.stringify(meta)),
    'application/json',
  )
}
