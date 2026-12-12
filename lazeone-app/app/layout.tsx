import type { Metadata, Viewport } from 'next';
import './globals.css';
import { UIProvider } from '@/components/ui';

export const metadata: Metadata = {
  title: 'LazeOne — plateformes de gestion sur mesure',
  description: 'LazeOne crée la plateforme de gestion de votre entreprise : clients et facturation, prospection, réservations et modules sur mesure. Sécurisée et conforme au RGPD.',
  icons: { icon: '/favicon.svg' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0F172A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap" />
      </head>
      <body><UIProvider>{children}</UIProvider></body>
    </html>
  );
}
