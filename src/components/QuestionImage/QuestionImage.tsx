import { useState } from 'react';
import type { QuestionImage as QuestionImageType } from '../../types/question';

export function QuestionImage({
  image,
  alt,
}: {
  image: QuestionImageType | null;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!image?.localPath || failed) return null;
  return (
    <div className="mb-5 overflow-hidden rounded-2xl bg-slate-100">
      <img
        src={image.localPath}
        alt={alt}
        className="h-auto w-full object-contain"
        loading="eager"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
