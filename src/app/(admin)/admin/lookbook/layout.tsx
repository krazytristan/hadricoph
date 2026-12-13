'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  BookOpen,
  Crosshair,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Megaphone,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AdminLookbookProvider, useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const SUB_TABS = [
  { label: 'Overview', href: '/admin/lookbook', icon: Sparkles },
  { label: 'Campaigns', href: '/admin/lookbook/campaigns', icon: Megaphone },
  { label: 'Collections', href: '/admin/lookbook/collections', icon: Layers },
  { label: 'Looks', href: '/admin/lookbook/looks', icon: BookOpen },
  { label: 'Media Library', href: '/admin/lookbook/media', icon: ImageIcon },
  { label: 'Product Hotspots', href: '/admin/lookbook/hotspots', icon: Crosshair },
  { label: 'Display Settings', href: '/admin/lookbook/settings', icon: SlidersHorizontal },
];

function AdminLookbookChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { permissions } = useStaffAccess();
  const { rulesPendingDeploy } = useAdminLookbookData();

  if (!permissions.canManageLookbook) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Admin or Manager privileges are required to manage Studio Lookbook campaigns.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#111111]/10 pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors',
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#292929] border border-[#111111]/10 hover:border-[#111111]'
                )}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </Link>
            );
          })}
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-full bg-white text-xs border-[#111111]/15 shrink-0 w-fit"
        >
          <Link href="/lookbook" target="_blank">
            Open Live Lookbook <ExternalLink className="size-3.5 ml-1.5" />
          </Link>
        </Button>
      </div>

      {rulesPendingDeploy && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="size-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Firestore Security Rules Update Required</p>
            <p>
              Lookbook collections returned permission-denied on this Firebase project. Deploy the updated{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">firestore.rules</code>{' '}
              with{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">
                firebase deploy --only firestore:rules
              </code>{' '}
              to persist and publish lookbook records live.
            </p>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

export default function AdminLookbookLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminLookbookProvider>
      <AdminLookbookChrome>{children}</AdminLookbookChrome>
    </AdminLookbookProvider>
  );
}
