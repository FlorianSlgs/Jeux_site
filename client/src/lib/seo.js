const SITE_URL = 'https://quiz-multijoueur.fr';
const SITE_NAME = 'Quiz multijoueur';
const DEFAULT_TITLE = 'Quiz multijoueur en ligne à plusieurs';
const DEFAULT_DESCRIPTION = 'Quiz multijoueur en ligne : défie tes amis dans des quiz interactifs en temps réel. Idéal pour des soirées entre amis, en famille ou entre collègues.';
const DEFAULT_IMAGE = '/favicon/web-app-manifest-512x512.png';

export function pageMetadata({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  keywords,
  path = '/',
  noindex = false,
} = {}) {
  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical: path },
    robots: noindex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type: 'website',
      locale: 'fr_FR',
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [{ url: DEFAULT_IMAGE, width: 512, height: 512, alt: SITE_NAME }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [DEFAULT_IMAGE],
    },
  };
}

export { SITE_URL };
