"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { Product } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ShoppingBag, 
  ChevronLeft, 
  Loader2, 
  Star, 
  ShieldCheck, 
  Truck, 
  ArrowRight,
  Plus,
  Minus
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const db = useFirestore();
  const { toast } = useToast();
  const [quantity, setQuantity] = useState(1);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const productRef = useMemoFirebase(() => {
    return id ? doc(db, 'products', id as string) : null;
  }, [db, id]);

  const { data: product, isLoading } = useDoc<Product>(productRef);

  if (!mounted || isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-6">
        <h2 className="text-2xl font-bold uppercase tracking-widest">Piece Not Found</h2>
        <Button onClick={() => router.push('/collections')} variant="outline" className="rounded-none px-12">Return to Catalog</Button>
      </div>
    );
  }

  const handleAddToCart = () => {
    if (product.stock <= 0) return;
    toast({
      title: "Selection Synchronized",
      description: `${product.name} added to your session cart.`,
    });
  };

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      
      <main className="container mx-auto px-6 pt-32 pb-24">
        <button 
          onClick={() => router.back()} 
          className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-black transition-colors mb-12"
        >
          <ChevronLeft className="size-4" /> Back to Archive
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 md:gap-24">
          {/* Visual Gallery */}
          <div className="lg:col-span-7 space-y-8">
            <div className="aspect-[3/4] bg-muted overflow-hidden rounded-[2rem] shadow-2xl relative group">
              <img 
                src={product.imageUrl} 
                alt={product.name} 
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105" 
              />
              <div className="absolute top-8 left-8">
                {product.newArrival && <Badge className="bg-primary text-white text-[8px] uppercase tracking-[0.3em] px-5 py-2 rounded-none border-none">New Drop</Badge>}
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-6">
              {[1, 2, 3].map((_, i) => (
                <div key={i} className="aspect-[4/5] bg-muted rounded-2xl overflow-hidden border border-black/5 opacity-40 hover:opacity-100 transition-opacity cursor-pointer">
                  <img src={`https://picsum.photos/seed/hadr-prod-${i}/${800}/${1000}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          {/* Product Specifications */}
          <div className="lg:col-span-5 space-y-12">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                 <Badge variant="outline" className="border-black/10 text-[9px] uppercase tracking-widest px-4 py-1 rounded-full">{product.category}</Badge>
                 <div className="h-px w-12 bg-black/10" />
                 <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{product.sku || 'STUDIO-ARCHIVE'}</span>
              </div>
              <h1 className="text-4xl md:text-6xl font-bold uppercase tracking-tighter leading-none text-black">{product.name}</h1>
              <div className="flex items-center gap-6">
                <p className="text-3xl font-bold tracking-tighter text-black">₱{product.price.toLocaleString()}</p>
                {product.compareAtPrice && <p className="text-xl text-muted-foreground line-through opacity-40">₱{product.compareAtPrice.toLocaleString()}</p>}
              </div>
            </div>

            <div className="space-y-8">
               <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-black">Select Fragment Size</p>
                    <button className="text-[9px] font-bold uppercase tracking-widest text-primary hover:underline">Size Intelligence</button>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {['S', 'M', 'L', 'XL', 'OS'].map(size => (
                      <button 
                        key={size}
                        onClick={() => setSelectedSize(size)}
                        className={cn(
                          "w-14 h-14 border flex items-center justify-center text-[11px] font-bold transition-all rounded-xl",
                          selectedSize === size ? "bg-black text-white border-black" : "bg-white text-black border-black/10 hover:border-black"
                        )}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
               </div>

               <div className="space-y-4">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-black">Quantity Selection</p>
                  <div className="flex items-center gap-8 bg-muted/30 w-fit p-2 rounded-2xl border border-black/5">
                    <button onClick={() => setQuantity(q => Math.max(1, q - 1))} className="size-10 rounded-xl bg-white flex items-center justify-center hover:bg-black hover:text-white transition-colors shadow-sm"><Minus className="size-4" /></button>
                    <span className="text-lg font-bold w-4 text-center">{quantity}</span>
                    <button onClick={() => setQuantity(q => q + 1)} className="size-10 rounded-xl bg-white flex items-center justify-center hover:bg-black hover:text-white transition-colors shadow-sm"><Plus className="size-4" /></button>
                  </div>
               </div>
            </div>

            <div className="space-y-4 pt-6">
               <Button 
                onClick={handleAddToCart}
                disabled={product.stock <= 0}
                className="w-full h-16 bg-black text-white hover:bg-primary hover:text-black rounded-none font-bold uppercase text-[11px] tracking-[0.3em] transition-all shadow-2xl"
               >
                 {product.stock <= 0 ? 'Archive Depleted' : 'Secure Selection'}
               </Button>
               <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-muted/20 border border-black/5 rounded-2xl space-y-2">
                    <ShieldCheck className="size-4 text-primary" />
                    <p className="text-[9px] font-bold uppercase tracking-widest text-black">Authenticity Verified</p>
                  </div>
                  <div className="p-4 bg-muted/20 border border-black/5 rounded-2xl space-y-2">
                    <Truck className="size-4 text-primary" />
                    <p className="text-[9px] font-bold uppercase tracking-widest text-black">Studio Logistics PH</p>
                  </div>
               </div>
            </div>

            <div className="pt-12 border-t border-black/5 space-y-6">
               <h3 className="text-[10px] font-bold uppercase tracking-[0.4em] text-black">Narrative Detail</h3>
               <p className="text-sm text-muted-foreground leading-relaxed italic">
                 {product.description || "A curated contemporary essential designed for the modern minimalist. This fragment exemplifies HadriCo Ph's dedication to artisanal integrity and quiet luxury."}
               </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
