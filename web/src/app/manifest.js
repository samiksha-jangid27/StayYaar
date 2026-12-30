export default function manifest() {
  return {
    id: '/',
    name: 'StayYaar — Find your stay, yaar!',
    short_name: 'StayYaar',
    description: 'Discover rooms and rentals with clear costs and household details.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFF9ED',
    theme_color: '#294BEB',
    icons: [
      { src: '/images/app-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/app-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
