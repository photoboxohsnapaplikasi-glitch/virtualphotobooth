import { niceDate } from './shared'
import { ink } from './files'
import { Album } from '../lib/model'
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
      <div className="coverPic">
        <img src={album.cover} alt="Sampul album" />
        <img src="/kitty.webp" alt="" className="albumKitty" />
      </div>
      <h2>{album.title}</h2>
      <b>{niceDate(album.date) || 'Hari spesial kita'}</b>
    </div>
  )
}
