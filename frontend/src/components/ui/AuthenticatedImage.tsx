import React, { useEffect, useState } from 'react';
import { fetchAuthenticatedFileBlobUrl } from '../../api';

interface AuthenticatedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  fallbackText?: string;
}

/**
 * Renders images served from authenticated /api/files/* endpoints via Bearer-fetched
 * object blob URLs, revoking created URLs cleanly on change or unmount.
 */
export const AuthenticatedImage: React.FC<AuthenticatedImageProps> = ({
  src,
  alt = '',
  fallbackText = 'Image unavailable',
  className,
  ...rest
}) => {
  const needsAuthFetch = Boolean(src && src.includes('/api/files/'));
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(needsAuthFetch ? null : src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) {
      setResolvedSrc(null);
      return;
    }
    if (!needsAuthFetch) {
      setResolvedSrc(src);
      setFailed(false);
      return;
    }

    let active = true;
    let createdBlobUrl: string | null = null;
    setFailed(false);
    setResolvedSrc(null);

    fetchAuthenticatedFileBlobUrl(src)
      .then((blobUrl) => {
        if (!active) {
          if (blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
          return;
        }
        createdBlobUrl = blobUrl;
        setResolvedSrc(blobUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (createdBlobUrl && createdBlobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [src, needsAuthFetch]);

  if (failed) {
    return <span className="text-xs text-[var(--tx-muted)]">{fallbackText}</span>;
  }
  if (!resolvedSrc) {
    return <span className="text-xs text-[var(--tx-muted)]">Loading protected preview...</span>;
  }

  return <img src={resolvedSrc} alt={alt} className={className} {...rest} />;
};
