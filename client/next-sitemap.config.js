/** @type {import('next-sitemap').IConfig} */
module.exports = {
    siteUrl: 'https://quiz-multijoueur.fr/', // Remplace par ton URL
    generateRobotsTxt: true, // Générer robots.txt automatiquement
    exclude: ['/match', '/match/ecran'], // pages de dev non référencées
    robotsTxtOptions: {
      policies: [
        { userAgent: '*', allow: '/', disallow: ['/match', '/match/ecran'] }, // Autoriser tout le monde à indexer
      ],
    },
  };
