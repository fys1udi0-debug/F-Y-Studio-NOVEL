import React, { useState } from 'react';
import { Image as ImageIcon, User } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackType?: 'location' | 'character' | 'generic';
}

export const MediaImage: React.FC<MediaImageProps> = ({
  src,
  alt,
  className = '',
  fallbackType = 'generic',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-zinc-800/80 dark:bg-zinc-900/90 text-zinc-500 ${className}`}
        aria-label={alt}
      >
        {fallbackType === 'character' ? (
          <User className="w-6 h-6 opacity-60" />
        ) : (
          <ImageIcon className="w-6 h-6 opacity-60" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
