import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ShoppingBag, ChevronLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#F5F5F3] text-[#111111] text-center p-6 space-y-6">
      <div className="relative">
        <div className="text-[110px] font-black text-[#111111]/10 leading-none select-none">404</div>
        <div className="absolute inset-0 flex items-center justify-center">
          <ShoppingBag className="size-12 text-[#9B8463]" />
        </div>
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">Page Not Found</h2>
        <p className="text-sm text-[#292929]/70 max-w-xs mx-auto">
          The garment or page you are looking for has been moved or archived.
        </p>
      </div>
      <Button asChild className="bg-[#111111] text-white hover:bg-[#292929] font-semibold uppercase text-xs tracking-widest px-8 rounded-full h-11">
        <Link href="/">
          <ChevronLeft className="size-4 mr-2" /> Return to Storefront
        </Link>
      </Button>
    </div>
  );
}
