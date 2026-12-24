import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Choisir un jeu de quiz : classique ou par équipes',
  description: 'Jouez au quiz multijoueur en ligne : mode classique sur téléphone ou mode 2 équipes avec un téléphone animateur et un grand écran. Découvrez les règles et lancez une partie.',
  path: '/jouer',
});

export default function JouerLayout({ children }) {
  return children;
}
