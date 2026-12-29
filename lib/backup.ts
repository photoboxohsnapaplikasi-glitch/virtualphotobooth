import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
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
const e2 = [endpoint, region, bucket, accessKeyId, secretAccessKey]
if (e2.some(Boolean) && !e2.every(Boolean))
  throw Error('Konfigurasi IDrive e2 belum lengkap')
if (endpoint && !endpoint.startsWith('https://'))
  throw Error('Gunakan HTTPS untuk IDrive e2')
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
export const destination = client
  ? 'IDrive e2'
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
export async function backupEntry(
  event: string,
  key: string,
  bytes: Uint8Array,
  mime: string,
  meta: { type: string; ext: string; author: string; note: string },
) {
  if (!client && !sync) return
  const path = 'ohsnap/' + event + '/' + key
  if (bytes.length) await copy(path + '.' + meta.ext, bytes, mime)
  await copy(
    path + '.json',
    Buffer.from(JSON.stringify(meta)),
    'application/json',
  )
}
