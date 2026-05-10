import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-background gap-4">
      <Loader2 className="size-8 animate-spin text-primary" />
      <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground animate-pulse">
        Synchronizing HadriCo Studio...
      </p>
    </div>
  );
}
