import { niceDate } from './shared'
import { ink } from './files'
import type { Album } from '../lib/model'
export default function Cover({ album }: { album: Album }) {
  return (
    <div
      className="albumCover"
      style={{
        backgroundColor: album.colors[2],
        color: ink(album.colors[2]),
        borderLeftColor: album.colors[0],
      }}
    >
      <div className="ribbon" style={{ backgroundColor: album.colors[1] }} />
      <span className="bookLabel">Buku Tamu</span>
      <div className="coverPic">
        <img
          src={album.cover.endsWith('/photos/ceremony.webp')
            ? album.cover.replace('/photos/ceremony.webp', '/photos/preview/cover.webp')
            : album.cover}
          alt="Sampul album"
        />
      </div>
      <h2>{album.title}</h2>
      <b>{niceDate(album.date) || 'Hari spesial kita'}</b>
    </div>
  )
}
