export async function loadImage(src: string) {
  const i = new Image()
  i.src = src
  await i.decode()
  return i
}
export function blob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej()), 'image/jpeg', 0.9),
  )
}
export async function shrink(f: File) {
  if (!f.type.startsWith('image/') || f.size > 10 * 1024 * 1024)
    throw Error('Pilih foto JPG, PNG, atau WebP maksimal 10 MB.')
  const url = URL.createObjectURL(f)
  try {
    const i = await loadImage(url),
      s = Math.min(1, 1550 / Math.max(i.width, i.height)),
      c = document.createElement('canvas')
    c.width = Math.round(i.width * s)
    c.height = Math.round(i.height * s)
    const g = c.getContext('2d')!
    g.fillStyle = 'white'
    g.fillRect(0, 0, c.width, c.height)
    g.drawImage(i, 0, 0, c.width, c.height)
    return await blob(c)
  } catch {
    throw Error('Foto tidak terbaca. Coba file JPG atau PNG lain.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function ink(bg: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(bg.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.22 ? '#3f2b31' : '#fff'
}
