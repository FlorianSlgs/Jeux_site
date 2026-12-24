import { pageMetadata } from '../../../lib/seo';

export const metadata = pageMetadata({
  title: 'Écran de quiz — Mode 2 équipes',
  description: "Écran de diffusion du quiz par équipes : rejoignez une partie avec le code de session affiché sur le téléphone animateur.",
  path: '/match/ecran',
  noindex: true,
});

export default function MatchScreenLayout({ children }) {
  return children;
}
