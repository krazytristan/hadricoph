import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AutoHideScrollbar } from '@/components/ui/auto-hide-scrollbar';
import { FirebaseClientProvider } from '@/firebase/client-provider';
import { StoreSettingsProvider } from '@/context/StoreSettingsContext';
import { CartProvider } from '@/context/CartContext';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: 'HadriCo Clothing Ph | Contemporary Streetwear & Minimalist Fashion',
  description:
    'Discover contemporary streetwear, tailored essentials, and artisanal garments by HadriCo Clothing Ph. Shop online or visit our Lipa City studio.',
  keywords: [
    'HadriCo Clothing',
    'HadriCo Ph',
    'Philippine Streetwear',
    'Contemporary Fashion Philippines',
    'Lipa City Clothing',
    'Minimalist Apparel',
  ],
  authors: [{ name: 'HadriCo Clothing Ph' }],
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_PH',
    url: 'https://hadrico.ph',
    siteName: 'HadriCo Clothing Ph',
    title: 'HadriCo Clothing Ph | Contemporary Fashion & Streetwear',
    description:
      'Refined contemporary streetwear and minimalist essentials crafted with intention.',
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
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,400&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="font-body antialiased bg-background text-foreground min-h-screen"
        style={
          {
            '--font-inter': 'Inter',
            '--font-cormorant': '"Cormorant Garamond"',
          } as React.CSSProperties
        }
        suppressHydrationWarning
      >
        <AutoHideScrollbar />
        <FirebaseClientProvider>
          <StoreSettingsProvider>
            <CartProvider>
              {children}
              <Toaster />
            </CartProvider>
          </StoreSettingsProvider>
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
