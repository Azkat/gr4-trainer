import { useApp } from '../app-context';
import { imageSrc } from '../data/loader';

export function Photo({ imageId, className = '' }: { imageId: string; className?: string }) {
  const { content } = useApp();
  if (!content) return null;
  const img = imageSrc(content, imageId);
  if (!img) return <div className={`photo photo-missing ${className}`}>画像がありません（{imageId}）</div>;
  return (
    <figure className={`photo ${className}`}>
      <img src={img.src} alt={img.entry.alt} />
      {img.entry.credit && <figcaption className="credit">{img.entry.credit}</figcaption>}
    </figure>
  );
}
