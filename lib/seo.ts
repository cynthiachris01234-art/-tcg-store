import type { Metadata } from 'next';

export const SITE_URL = 'https://apextcg.shop';

export function absoluteUrl(path: string): string {
  if (!path || path === '/') return SITE_URL;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Page-level canonical and og:url. Root layout no longer defaults these to the homepage. */
export function pageSeo({
  title,
  description,
  path,
  index = true,
  absoluteTitle = false,
}: {
  title: string;
  description?: string;
  path: string;
  index?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  const resolvedTitle = absoluteTitle ? { absolute: title } : title;
  return {
    title: resolvedTitle,
    ...(description ? { description } : {}),
    alternates: { canonical: url },
    openGraph: {
      title,
      ...(description ? { description } : {}),
      url,
      siteName: 'Apex TCG',
      type: 'website',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Apex TCG — Sealed TCG Store' }],
    },
    ...(index
      ? {}
      : {
          robots: {
            index: false,
            follow: false,
            googleBot: { index: false, follow: false },
          },
        }),
  };
}
