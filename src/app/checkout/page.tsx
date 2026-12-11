"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  ShieldCheck, 
  Truck, 
  CreditCard, 
  Smartphone, 
  Banknote, 
  Loader2,
  Lock,
  ChevronRight,
  Package,
  Calendar
} from 'lucide-react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

export default function CheckoutPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cod');

  useEffect(() => {
    setMounted(true);
  }, []);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Simulate order processing
    setTimeout(() => {
      toast({
        title: "Order Authorized",
        description: "Your selection has been archived and is awaiting dispatch.",
      });
      router.push('/orders');
    }, 2000);
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#FDFDFD]">
      <Navbar />
      
      <main className="container mx-auto px-6 pt-32 pb-24">
        <div className="flex items-center gap-4 mb-16">
          <Badge variant="outline" className="border-black text-black text-[9px] uppercase tracking-widest px-5 h-8 rounded-full">Secure Settlement</Badge>
          <div className="h-px flex-1 bg-black/5" />
        </div>

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-20 items-start">
          {/* Identity & Logistics */}
          <div className="lg:col-span-7 space-y-16">
            <div className="space-y-12">
              <div className="flex items-center gap-6">
                <div className="size-10 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs">01</div>
                <h2 className="text-2xl font-bold uppercase tracking-tight">Identity & Logistics</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">First Name</Label>
                  <Input required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="GIVEN NAME" />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Last Name</Label>
                  <Input required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="FAMILY NAME" />
                </div>
                <div className="col-span-full space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Professional Email</Label>
                  <Input type="email" required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="IDENTITY@DOMAIN.PH" />
                </div>
                <div className="col-span-full space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Full Studio Address</Label>
                  <Input required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="STREET, BARANGAY, LANDMARK" />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">City</Label>
                  <Input required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="LIPA CITY" />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Phone Context</Label>
                  <Input required className="h-14 bg-muted/20 border-none rounded-none text-xs font-bold uppercase tracking-widest" placeholder="+63 9XX XXX XXXX" />
                </div>
              </div>
            </div>

            <div className="space-y-12">
              <div className="flex items-center gap-6">
                <div className="size-10 rounded-full bg-black text-white flex items-center justify-center font-bold text-xs">02</div>
                <h2 className="text-2xl font-bold uppercase tracking-tight">Settlement Channel</h2>
              </div>

              <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Label
                  htmlFor="cod"
                  className={cn(
                    "flex items-center gap-6 p-8 border cursor-pointer transition-all rounded-[1.5rem]",
                    paymentMethod === 'cod' ? "border-black bg-black text-white shadow-2xl" : "border-black/5 bg-white hover:border-black/20"
                  )}
                >
                  <RadioGroupItem value="cod" id="cod" className="sr-only" />
                  <Banknote className="size-6 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em]">Cash on Provision</p>
                    <p className="text-[8px] opacity-40 uppercase font-bold tracking-widest">Settle upon hand-off</p>
                  </div>
                </Label>

                <Label
                  htmlFor="gcash"
                  className={cn(
                    "flex items-center gap-6 p-8 border cursor-pointer transition-all rounded-[1.5rem]",
                    paymentMethod === 'gcash' ? "border-[#0051C3] bg-[#0051C3] text-white shadow-2xl" : "border-black/5 bg-white hover:border-black/20"
                  )}
                >
                  <RadioGroupItem value="gcash" id="gcash" className="sr-only" />
                  <Smartphone className="size-6 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em]">Digital (GCash)</p>
                    <p className="text-[8px] opacity-40 uppercase font-bold tracking-widest">Real-time mobile auth</p>
                  </div>
                </Label>

                <Label
                  htmlFor="bank"
                  className={cn(
                    "flex items-center gap-6 p-8 border cursor-pointer transition-all rounded-[1.5rem]",
                    paymentMethod === 'bank' ? "border-emerald-700 bg-emerald-700 text-white shadow-2xl" : "border-black/5 bg-white hover:border-black/20"
                  )}
                >
                  <RadioGroupItem value="bank" id="bank" className="sr-only" />
                  <CreditCard className="size-6 shrink-0" />
                  <div className="space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em]">Bank Transfer</p>
                    <p className="text-[8px] opacity-40 uppercase font-bold tracking-widest">Secure institution wire</p>
                  </div>
                </Label>
              </RadioGroup>
              
              {paymentMethod !== 'cod' && (
                <div className="p-8 bg-primary/5 border border-primary/20 rounded-[1.5rem] space-y-4 animate-in fade-in slide-in-from-top-4">
                   <div className="flex items-center gap-3">
                     <ShieldCheck className="size-4 text-primary" />
                     <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Verification Required</p>
                   </div>
                   <p className="text-[10px] text-muted-foreground font-bold uppercase leading-relaxed tracking-widest">
                     Our studio will verify the trace ID manually before dispatching. Please ensure you have your digital reference number ready.
                   </p>
                </div>
              )}
            </div>
          </div>

          {/* Settlement Ledger Summary */}
          <div className="lg:col-span-5">
             <div className="bg-white border border-black p-10 space-y-10 rounded-[2rem] shadow-3xl sticky top-32">
                <div className="space-y-6">
                  <div className="flex items-center justify-between border-b border-black/10 pb-6">
                     <h3 className="text-xl font-bold uppercase tracking-tighter">Settlement Ledger</h3>
                     <Lock className="size-4 text-primary" />
                  </div>
                  
                  <div className="space-y-8 max-h-64 overflow-y-auto scrollbar-hide">
                    {[1].map(i => (
                      <div key={i} className="flex gap-6 items-center">
                        <div className="size-16 rounded-xl bg-muted overflow-hidden border border-black/5 shrink-0">
                          <img src={`https://picsum.photos/seed/hadr-${i}/600/600`} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1 space-y-1 min-w-0">
                          <h4 className="text-[10px] font-bold uppercase tracking-tight truncate">HadriCo Essential White Tee</h4>
                          <p className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground">Qty: 2 • Spec: M</p>
                          <p className="text-[10px] font-bold text-black">₱900.00</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-6 text-[11px] font-bold uppercase tracking-widest border-y border-black/5 py-10">
                  <div className="flex justify-between items-center opacity-40">
                    <span>Gross Archive Value</span>
                    <span>₱900.00</span>
                  </div>
                  <div className="flex justify-between items-center opacity-40">
                    <span>Studio Provision (Ship)</span>
                    <span>₱150.00</span>
                  </div>
                  <div className="flex justify-between items-center text-primary">
                    <span>Tax Duties</span>
                    <span>₱0.00</span>
                  </div>
                  <Separator className="bg-black/10" />
                  <div className="flex justify-between items-end pt-4">
                     <span className="text-[9px] opacity-40">Total Settlement</span>
                     <span className="text-4xl font-bold tracking-tighter text-black">₱1,050.00</span>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  disabled={isLoading}
                  className="w-full h-20 bg-black text-white hover:bg-primary hover:text-black rounded-none font-bold uppercase text-[12px] tracking-[0.4em] transition-all shadow-2xl"
                >
                  {isLoading ? <Loader2 className="size-6 animate-spin" /> : "Authorize & Place Order"}
                </Button>

                <div className="pt-8 text-center space-y-4">
                   <div className="flex items-center justify-center gap-4 text-[8px] font-bold uppercase tracking-[0.5em] text-muted-foreground/30 italic">
                      <Package className="size-3" />
                      Studio Registry: {format(new Date(), 'yyyy-MM-dd')}
                   </div>
                </div>
             </div>
          </div>
        </form>
      </main>
    </div>
  );
}
