import { useState } from 'react';
import { useApp } from '../app-context';
import { imageSrc } from '../data/loader';

export function Photo({ imageId, className = '' }: { imageId: string; className?: string }) {
  const { content } = useApp();
  const [failed, setFailed] = useState(false);
  if (!content) return null;
  const img = imageSrc(content, imageId);
  if (!img || failed)
    return (
      <div className={`photo photo-missing ${className}`} role="img" aria-label={img?.entry.alt ?? '画像なし'}>
        <span>画像を読み込めません</span>
        {img && <span className="small">{img.entry.alt}</span>}
      </div>
    );
  return (
    <figure className={`photo ${className}`}>
      <img src={img.src} alt={img.entry.alt} onError={() => setFailed(true)} />
      {img.entry.credit && <figcaption className="credit">{img.entry.credit}</figcaption>}
    </figure>
  );
}
