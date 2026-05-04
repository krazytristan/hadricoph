
"use client";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ChevronRight, 
  SearchIcon,
  Loader2,
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  CreditCard,
  UserCircle,
  ClipboardList,
  LayoutDashboard
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Product, ProductCategory, CartItem, StaffMember } from '../types';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function CollectionsPage() {
  const db = useFirestore();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // Check user role
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);
  const isStaff = !!staffProfile || user?.email?.toLowerCase() === 'admin@hadrico.ph';

  const productsQuery = useMemoFirebase(() => {
    return collection(db, 'products');
  }, [db]);

  const { data: products, isLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const addToCart = (product: Product) => {
    if (!user) {
      toast({ title: "Authentication Required", description: "Please login to add items to your cart." });
      return;
    }
    if (product.stock <= 0) return;

    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast({ variant: "destructive", title: "Stock Limit", description: "Cannot add more than available stock." });
          return prev;
        }
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    
    toast({ title: "Added to Cart", description: `${product.name} added to your selection.` });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const product = products?.find(p => p.id === id);
        const newQty = Math.max(1, item.quantity + delta);
        if (product && newQty > product.stock) return item;
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const cartSubtotal = useMemo(() => cart.reduce((acc, item) => acc + (item.price * item.quantity), 0), [cart]);

  const handleCheckout = async () => {
    if (!user || cart.length === 0) return;

    setIsCheckoutLoading(true);
    const transactionId = `TX-ON-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const txRef = doc(db, 'salesTransactions', transactionId);

    // Save transaction
    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: 'ONLINE_ORDER',
      customerId: user.email || user.uid,
      subtotalAmount: cartSubtotal,
      discountAmount: 0,
      totalAmount: cartSubtotal,
      paymentType: 'Online',
      status: 'Completed'
    }, { merge: true });

    // Save line items and update inventory
    cart.forEach(item => {
      const itemRef = doc(collection(txRef, 'salesItems'));
      setDocumentNonBlocking(itemRef, {
        id: itemRef.id,
        salesTransactionId: transactionId,
        productVariantId: item.id,
        productName: item.name,
        variantDetails: `Size ${item.size}`,
        quantity: item.quantity,
        unitPrice: item.price,
        itemDiscountAmount: 0,
        itemTotal: item.price * item.quantity,
        customerId: user.email || user.uid,
      }, { merge: true });

      const productRef = doc(db, 'products', item.id);
      const product = products?.find(p => p.id === item.id);
      if (product) {
        updateDocumentNonBlocking(productRef, {
          stock: Math.max(0, product.stock - item.quantity)
        });
      }
    });

    setTimeout(() => {
      setIsCheckoutLoading(false);
      setIsSuccess(true);
      setCart([]);
      toast({ title: "Order Confirmed", description: "Your premium selection has been processed." });
    }, 1500);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Navigation */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-white/5 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <Link className="flex items-center justify-center gap-3" href="/">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl shadow-[0_0_20px_rgba(212,175,55,0.2)]">
            H
          </div>
          <div className="flex flex-col">
            <span className="font-headline font-bold text-xl tracking-tight text-white leading-none">HadriCo</span>
            <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Luxe Ph</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-4 items-center">
          {user ? (
            <>
              {isStaff ? (
                <Button asChild variant="ghost" className="text-white hover:text-primary text-xs font-bold uppercase tracking-widest hidden md:flex gap-2">
                  <Link href="/dashboard"><LayoutDashboard className="size-3" /> Management</Link>
                </Button>
              ) : (
                <Button asChild variant="ghost" className="text-white hover:text-primary text-xs font-bold uppercase tracking-widest hidden md:flex gap-2">
                  <Link href="/orders"><ClipboardList className="size-3" /> My Orders</Link>
                </Button>
              )}
              
              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline" className="relative border-white/10 bg-white/5 hover:bg-white/10 text-white rounded-full px-6 gap-3 h-10">
                    <ShoppingBag className="size-4 text-primary" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Cart</span>
                    {cart.length > 0 && (
                      <span className="absolute -top-1 -right-1 size-5 bg-primary text-black text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg">
                        {cart.length}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent className="bg-card border-white/10 text-white w-full sm:max-w-md p-0 flex flex-col">
                  <SheetHeader className="p-6 border-b border-white/5 bg-white/[0.02]">
                    <SheetTitle className="text-white font-headline uppercase tracking-tighter flex items-center gap-3">
                      <ShoppingBag className="size-5 text-primary" /> Your Selection
                    </SheetTitle>
                  </SheetHeader>
                  
                  <ScrollArea className="flex-1">
                    {cart.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-muted-foreground">
                        <ShoppingBag className="size-12 opacity-10" />
                        <p className="text-xs font-bold uppercase tracking-widest italic opacity-40">Your cart is empty</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-white/5">
                        {cart.map(item => (
                          <div key={item.id} className="p-6 flex gap-4 hover:bg-white/[0.01] transition-colors">
                            <div className="size-20 rounded-xl bg-secondary overflow-hidden border border-white/5 shrink-0">
                              <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full grayscale" />
                            </div>
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex justify-between items-start gap-4">
                                <h4 className="text-sm font-bold text-white truncate uppercase">{item.name}</h4>
                                <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                              <p className="text-[10px] text-primary font-bold uppercase">₱{item.price.toLocaleString()} • Size {item.size}</p>
                              <div className="flex items-center gap-3">
                                <div className="flex items-center border border-white/10 rounded-lg bg-background">
                                  <button onClick={() => updateQuantity(item.id, -1)} className="p-2 hover:text-primary transition-colors"><Minus className="size-3" /></button>
                                  <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                                  <button onClick={() => updateQuantity(item.id, 1)} className="p-2 hover:text-primary transition-colors"><Plus className="size-3" /></button>
                                </div>
                                <span className="text-xs font-bold text-white ml-auto">₱{(item.price * item.quantity).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  {cart.length > 0 && (
                    <div className="p-6 bg-white/[0.02] border-t border-white/5 space-y-6">
                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                          <span>Subtotal</span>
                          <span>₱{cartSubtotal.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-lg font-bold text-white font-headline">
                          <span>Total</span>
                          <span className="text-primary">₱{cartSubtotal.toLocaleString()}</span>
                        </div>
                      </div>
                      <Button 
                        onClick={handleCheckout} 
                        disabled={isCheckoutLoading}
                        className="w-full h-14 rounded-xl bg-primary text-black font-bold uppercase tracking-widest text-xs gap-3 shadow-[0_0_30px_rgba(212,175,55,0.1)] hover:scale-[1.02] active:scale-[0.98] transition-all"
                      >
                        {isCheckoutLoading ? <Loader2 className="size-4 animate-spin" /> : <><CreditCard className="size-4" /> Finalize Selection</>}
                      </Button>
                      <p className="text-[9px] text-center text-muted-foreground font-bold uppercase tracking-tighter opacity-40">
                        Secure SSL Checkout • HadriCo Ph Society
                      </p>
                    </div>
                  )}
                </SheetContent>
              </Sheet>
            </>
          ) : (
            <Button asChild className="bg-primary text-black font-bold text-xs uppercase tracking-widest px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)]">
              <Link href="/login">Login to Shop</Link>
            </Button>
          )}
        </nav>
      </header>

      <main className="flex-1">
        {/* Banner Section */}
        <section className="relative w-full py-16 lg:py-24 flex items-center justify-center overflow-hidden border-b border-white/5">
          <div className="absolute inset-0 z-0">
            <img
              alt="HadriCo Editorial"
              className="object-cover w-full h-full opacity-20 grayscale"
              src="https://picsum.photos/seed/hadr-col-banner/1920/600"
              data-ai-hint="fashion studio"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-4">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tighter text-white font-headline uppercase leading-none">
              The <span className="text-primary">Boutique</span> Catalog
            </h1>
            <p className="max-w-[600px] mx-auto text-muted-foreground font-medium text-xs md:text-sm opacity-80 uppercase tracking-[0.3em]">
              Premium Minimalist Essentials • Lipa City Ph
            </p>
          </div>
        </section>

        {/* Browser Section */}
        <section className="w-full py-12 lg:py-24">
          <div className="container px-6 mx-auto">
            {/* Toolbar */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-12">
              <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-4 lg:pb-0 scrollbar-hide">
                <Button 
                  variant={activeCategory === 'All' ? 'default' : 'outline'} 
                  size="sm"
                  onClick={() => setActiveCategory('All')}
                  className="rounded-full h-10 px-6 border-white/10 uppercase text-[10px] font-bold tracking-widest"
                >
                  All Items
                </Button>
                {CATEGORIES.map(cat => (
                  <Button 
                    key={cat}
                    variant={activeCategory === cat ? 'default' : 'outline'} 
                    size="sm"
                    onClick={() => setActiveCategory(cat)}
                    className="rounded-full h-10 px-6 border-white/10 whitespace-nowrap uppercase text-[10px] font-bold tracking-widest"
                  >
                    {cat}
                  </Button>
                ))}
              </div>

              <div className="relative w-full lg:w-96">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input 
                  placeholder="Search artisanal pieces..." 
                  className="w-full bg-card border border-white/5 rounded-full px-12 h-12 text-sm focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-48 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Boutique Database...</p>
              </div>
            ) : filteredProducts && filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="group flex flex-col gap-6 bg-card/30 rounded-3xl p-4 border border-white/5 hover:border-primary/20 transition-all duration-500 hover:shadow-2xl">
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-secondary">
                      <img 
                        src={product.imageUrl} 
                        alt={product.name} 
                        className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                        data-ai-hint="fashion apparel"
                      />
                      <div className="absolute top-4 left-4">
                        <Badge className="bg-primary text-black font-bold text-[9px] uppercase tracking-widest rounded-md border-none px-2.5 py-1">
                          {product.category}
                        </Badge>
                      </div>
                      {product.stock <= 0 && (
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                          <span className="text-[10px] font-bold text-white uppercase tracking-[0.3em]">Sold Out</span>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 px-2 pb-2">
                      <div className="flex justify-between items-start gap-4">
                        <h3 className="text-base font-bold text-white font-headline tracking-tight group-hover:text-primary transition-colors truncate uppercase">
                          {product.name}
                        </h3>
                        <span className="text-primary font-bold text-base font-headline tracking-tighter whitespace-nowrap">₱{product.price.toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">
                         Size {product.size} {product.color ? `• ${product.color}` : ''}
                      </p>
                      <div className="pt-4 flex items-center justify-between">
                         <span className={product.stock > 0 ? "text-[9px] text-emerald-500 font-bold uppercase tracking-tighter" : "text-[9px] text-destructive font-bold uppercase tracking-tighter"}>
                           {product.stock > 0 ? `In Stock (${product.stock})` : "Archived Piece"}
                         </span>
                         <Button 
                            onClick={() => addToCart(product)} 
                            disabled={product.stock <= 0}
                            size="sm" 
                            variant="ghost" 
                            className="h-9 text-[10px] font-bold uppercase tracking-widest gap-2 text-white hover:text-primary hover:bg-primary/10 rounded-full px-4"
                          >
                           Add to Cart <ChevronRight className="size-3" />
                         </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-48 text-center space-y-6 bg-white/[0.02] rounded-3xl border border-dashed border-white/10">
                <ShoppingBag className="size-12 mx-auto text-muted-foreground opacity-20" />
                <div className="space-y-2">
                  <p className="text-white font-bold font-headline uppercase tracking-widest">No Pieces Found</p>
                  <p className="text-xs text-muted-foreground">Adjust your filters or try a different search term.</p>
                </div>
                <Button variant="outline" onClick={() => {setActiveCategory('All'); setSearchQuery('');}} className="mt-4 rounded-full border-white/10 text-white text-[10px] uppercase font-bold px-8 h-10 tracking-widest">
                  Reset Browsing
                </Button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer Minimal */}
      <footer className="border-t border-white/5 py-12 bg-background">
        <div className="container px-6 mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-base">H</div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white uppercase tracking-widest">HadriCo Ph</span>
              <span className="text-[8px] text-muted-foreground font-bold uppercase">61 A.Mabini St. Brgy 5, Lipa City</span>
            </div>
          </div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-40 text-center">
            © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
          </p>
          <div className="flex gap-6">
             <Link href="/" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">Home</Link>
             <Link href="/login" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">Portal Access</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
