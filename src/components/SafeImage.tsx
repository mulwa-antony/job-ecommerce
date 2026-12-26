import { useEffect, useState } from 'react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function SafeImage({ src, alt, className = '', loading = 'lazy' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#ECEAE4] text-[#5C5A54] ${className}`}
      >
        <svg
          width="44"
          height="24"
          viewBox="0 0 44 24"
          fill="none"
          aria-hidden="true"
          className="mb-2 opacity-60"
        >
          <path d="M2 18.5C9 17.5 35 17.5 42 18.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          <path d="M12.5 17.8L15 7.5C15.5 5.8 17.5 5 19.5 6C21 6.7 23 6.7 24.5 6C26.5 5 28.5 5.8 29 7.5L31.5 17.8" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
          <path d="M13.5 14.5H30.5" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <span className="text-xs tracking-wide px-4 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
