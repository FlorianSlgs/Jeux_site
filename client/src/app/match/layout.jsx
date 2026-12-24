import { pageMetadata } from '../../lib/seo';

export const metadata = pageMetadata({
  title: 'Match quiz 2 équipes en ligne',
  description: 'Affrontez une autre équipe dans un match de quiz par équipes en temps réel : un téléphone animateur, un grand écran et des questions classiques, visuelles, audio, QCM, chronologie et lettres.',
  path: '/match',
});

export default function MatchLayout({ children }) {
  return children;
}
