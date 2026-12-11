import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import { FirebaseClientProvider } from '@/firebase/client-provider';

export const metadata: Metadata = {
  title: 'HadriCo Ph | Premium Artisanal Clothing & Boutique Apparel',
  description: 'Discover premium minimalist essentials and artisanal clothing at HadriCo Ph. Curated contemporary fashion rooted in Lipa City. Experience the art of premium apparel.',
  icons: {
    icon: 'data:image/x-icon;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQEAAAABclSR0AAAAA',
  },
  keywords: ['HadriCo Ph', 'Lipa City Clothing', 'Artisanal Apparel', 'Premium Minimalist Fashion', 'Boutique Philippines'],
  authors: [{ name: 'HadriCo Studio' }],
  viewport: 'width=device-width, initial-scale=1',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_PH',
    url: 'https://hadrico.ph',
    siteName: 'HadriCo Ph',
    title: 'HadriCo Ph | Premium Artisanal Clothing',
    description: 'Curated contemporary fashion and artisanal garments for the modern lifestyle.',
    images: [
      {
        url: 'https://picsum.photos/seed/hadr-hero-clothing/1200/630',
        width: 1200,
        height: 630,
        alt: 'HadriCo Ph Studio Showcase',
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased bg-background text-foreground min-h-screen" suppressHydrationWarning>
        <FirebaseClientProvider>
          {children}
          <Toaster />
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
