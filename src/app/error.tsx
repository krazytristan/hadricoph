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
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-white text-[#111111] p-6 text-center space-y-6">
      <div className="size-16 rounded-full bg-red-50 flex items-center justify-center text-red-600">
        <ShieldAlert className="size-8" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight">Something went wrong</h2>
        <p className="text-sm text-[#292929]/70 max-w-md mx-auto">
          We encountered a temporary issue loading this view. Please try again.
        </p>
      </div>
      <Button
        onClick={() => reset()}
        className="bg-[#111111] text-white hover:bg-[#292929] font-semibold uppercase text-xs tracking-widest px-8 rounded-full h-11"
      >
        <RefreshCw className="size-4 mr-2" />
        Try Again
      </Button>
    </div>
  );
}
