"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  Trash2, 
  Plus, 
  Minus, 
  ArrowRight, 
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  PackageCheck
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function CartPage() {
  const [mounted, setMounted] = useState(false);
  
  // Placeholder for persistent cart state
  const [cartItems, setCartItems] = useState([
    {
      id: '1',
      name: 'HadriCo Essential White Tee',
      price: 450,
      quantity: 2,
      size: 'M',
      imageUrl: 'https://picsum.photos/seed/hadr-1/600/600'
    }
  ]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const shipping = subtotal > 2000 ? 0 : 150;
  const total = subtotal + shipping;

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#FDFDFD]">
      <Navbar />
      
      <main className="container mx-auto px-6 pt-32 pb-24">
        <div className="flex flex-col md:flex-row items-end justify-between gap-8 mb-16">
          <div className="space-y-4">
            <Badge variant="outline" className="border-primary/30 text-primary uppercase text-[8px] tracking-[0.5em] px-5 py-1.5 rounded-full">Secure Session</Badge>
            <h1 className="text-4xl md:text-6xl font-bold uppercase tracking-tighter text-black">Shopping <br />Archive</h1>
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-muted-foreground">{cartItems.length} Fragments Identified</p>
        </div>

        {cartItems.length === 0 ? (
          <div className="py-48 text-center space-y-12">
            <div className="size-32 rounded-full bg-muted/30 flex items-center justify-center mx-auto border border-dashed border-black/10">
              <ShoppingBag className="size-12 text-muted-foreground/30" />
            </div>
            <div className="space-y-4">
              <p className="text-xl font-bold uppercase tracking-widest text-black">Session Cart Empty</p>
              <p className="text-xs text-muted-foreground max-w-xs mx-auto italic">Your collection archive awaits curation. Browse our latest drops to begin.</p>
            </div>
            <Button asChild className="bg-black text-white h-14 px-12 rounded-none font-bold uppercase text-[10px] tracking-[0.3em]">
              <Link href="/collections">Explore Catalog</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 md:gap-24 items-start">
            <div className="lg:col-span-8 space-y-10">
              <div className="hidden md:grid grid-cols-12 px-4 py-6 border-b border-black text-[9px] font-bold uppercase tracking-[0.4em] text-muted-foreground">
                <div className="col-span-6">Fragment Specification</div>
                <div className="col-span-2 text-center">Unit</div>
                <div className="col-span-2 text-center">Quantity</div>
                <div className="col-span-2 text-right">Settlement</div>
              </div>

              <div className="space-y-12">
                {cartItems.map((item) => (
                  <div key={item.id} className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center px-4 group">
                    <div className="col-span-12 md:col-span-6 flex gap-8 items-center">
                      <div className="size-24 rounded-2xl bg-muted overflow-hidden border border-black/5 shadow-xl shrink-0">
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-tight text-black">{item.name}</h3>
                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Spec: Size {item.size}</p>
                        <button className="text-[9px] font-bold text-destructive uppercase tracking-widest hover:underline pt-2 flex items-center gap-2">
                          <Trash2 className="size-3" /> Remove Fragment
                        </button>
                      </div>
                    </div>
                    
                    <div className="col-span-4 md:col-span-2 text-center font-bold text-[11px] text-black">
                      ₱{item.price.toLocaleString()}
                    </div>

                    <div className="col-span-4 md:col-span-2 flex justify-center">
                      <div className="flex items-center gap-6 bg-muted/30 p-1.5 rounded-xl border border-black/5">
                        <button className="size-7 rounded-lg bg-white shadow-sm flex items-center justify-center hover:bg-black hover:text-white transition-all"><Minus className="size-3" /></button>
                        <span className="text-[11px] font-bold">{item.quantity}</span>
                        <button className="size-7 rounded-lg bg-white shadow-sm flex items-center justify-center hover:bg-black hover:text-white transition-all"><Plus className="size-3" /></button>
                      </div>
                    </div>

                    <div className="col-span-4 md:col-span-2 text-right font-bold text-[12px] text-black tracking-tighter">
                      ₱{(item.price * item.quantity).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-12">
                <Link href="/collections" className="text-[10px] font-bold uppercase tracking-widest text-primary hover:text-black flex items-center gap-3 transition-colors">
                  <ArrowLeft className="size-4" /> Continue Catalog Browsing
                </Link>
              </div>
            </div>

            <div className="lg:col-span-4">
               <div className="bg-white border border-black shadow-2xl p-10 space-y-12 rounded-[2rem]">
                  <h3 className="text-xl font-bold uppercase tracking-tighter text-black border-b border-black/10 pb-6">Ledger Summary</h3>
                  
                  <div className="space-y-6 text-[11px] font-bold uppercase tracking-widest">
                    <div className="flex justify-between items-center opacity-40">
                      <span>Subtotal Gross</span>
                      <span>₱{subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center opacity-40">
                      <span>Studio Logistics</span>
                      <span>{shipping === 0 ? 'Free Provision' : `₱${shipping}`}</span>
                    </div>
                    <Separator className="bg-black/10" />
                    <div className="flex justify-between items-end pt-4">
                      <div className="space-y-1">
                        <span className="text-[9px] opacity-40">Final Settlement</span>
                        <p className="text-[8px] text-primary/60">Inclusive of all duties</p>
                      </div>
                      <span className="text-3xl font-bold tracking-tighter text-black leading-none">₱{total.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <Button asChild className="w-full h-16 bg-black text-white hover:bg-primary hover:text-black rounded-none font-bold uppercase text-[11px] tracking-[0.3em] transition-all shadow-xl">
                      <Link href="/checkout" className="flex items-center justify-center gap-4">
                        Initialize Checkout <ArrowRight className="size-4" />
                      </Link>
                    </Button>
                    
                    <div className="space-y-4 pt-4">
                       <div className="flex items-center gap-4 text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                          <ShieldCheck className="size-4 text-primary" />
                          Authorized Secured Transaction
                       </div>
                       <div className="flex items-center gap-4 text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                          <PackageCheck className="size-4 text-primary" />
                          Hand-Inspected Studio Pieces
                       </div>
                    </div>
                  </div>
               </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
