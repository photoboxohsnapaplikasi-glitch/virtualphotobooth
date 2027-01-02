// The form carries only a closed set of labels, never a storage path or URL.
export const assetNames = {
  framed: 'Foto berbingkai',
  original1: 'Foto asli 1',
  original2: 'Foto asli 2',
  original3: 'Foto asli 3',
  original4: 'Foto asli 4',
  gif: 'GIF',
  live: 'Live Photo berbingkai',
  movie: 'Video ucapan',
  voice: 'Pesan suara',
  note: 'Catatan',
} as const
export type Variant = keyof typeof assetNames
export function variantOf(input: unknown, type: string): Variant | undefined {
  if (typeof input !== 'string' || !Object.hasOwn(assetNames, input)) return
  if (
    input === 'live'
      ? type === 'GIF' || type === 'Video'
      : input === 'gif'
        ? type === 'GIF'
        : input === 'voice'
          ? type === 'Suara'
          : input === 'movie'
            ? type === 'Video'
            : input === 'note'
              ? type === 'Ucapan'
              : type === 'Foto'
  )
    return input as Variant
}
