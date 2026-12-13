'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { PageTransition } from '@/components/ui/page-transition';
import { StorefrontDataProvider } from '@/context/StorefrontDataContext';
import { StorefrontLookbookProvider } from '@/context/LookbookContext';
import { StorefrontHomepageProvider } from '@/context/HomepageContext';

export default function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isOverlayHero = pathname === '/' || pathname === '/lookbook';

  return (
    <StorefrontDataProvider>
      <StorefrontLookbookProvider>
        <StorefrontHomepageProvider>
          <div className="min-h-screen flex flex-col bg-white text-[#111111]">
            <Navbar variant={isOverlayHero ? 'overlay' : 'solid'} />
            <div className="flex-1 flex flex-col">
              <PageTransition key={pathname} className="flex-1 flex flex-col">
                {children}
              </PageTransition>
            </div>
            <Footer />
          </div>
        </StorefrontHomepageProvider>
      </StorefrontLookbookProvider>
    </StorefrontDataProvider>
  );
}
