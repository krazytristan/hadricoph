import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ShoppingBag, ChevronLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-background text-center p-6 space-y-8">
      <div className="relative">
        <div className="text-[120px] font-black text-white/5 font-headline leading-none select-none">404</div>
        <div className="absolute inset-0 flex items-center justify-center">
          <ShoppingBag className="size-16 text-primary opacity-20" />
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="text-3xl font-headline font-bold text-white uppercase tracking-tighter">Collection Not Found</h2>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          The artisanal piece or page you are looking for has been moved or archived.
        </p>
      </div>
      <Button asChild className="bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-8 rounded-full h-12 shadow-xl">
        <Link href="/">
          <ChevronLeft className="size-4 mr-2" /> Return to Studio
        </Link>
      </Button>
    </div>
  );
}
