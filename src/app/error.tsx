'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ShieldAlert, RefreshCw } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-background p-6 text-center space-y-6">
      <div className="size-20 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-4">
        <ShieldAlert className="size-10" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-headline font-bold text-white uppercase tracking-tighter">System Interruption</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          We encountered a temporary issue while loading the boutique portal. This may be due to a synchronization delay.
        </p>
      </div>
      <Button 
        onClick={() => reset()}
        className="bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-8 rounded-full h-12 shadow-lg"
      >
        <RefreshCw className="size-4 mr-2" />
        Retry Connection
      </Button>
    </div>
  );
}
