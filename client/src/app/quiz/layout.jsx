import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Jouer au quiz multijoueur en ligne',
  description: "Créez ou rejoignez une partie de quiz multijoueur en temps réel : choisissez un pseudo et un numéro de session pour défier vos amis, en famille ou entre collègues.",
  path: '/quiz',
});

export default function Quiz({ children }) {
  return children;
}
