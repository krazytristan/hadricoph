"use client";

import React, { useState, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingCart, 
  Sparkles, 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  PlusCircle,
  PackageSearch,
  ImageIcon
} from 'lucide-react';
import { Product, CartItem, ProductCategory, StaffMember } from '../types';
import { useToast } from '@/hooks/use-toast';
import { getUpsellSuggestions } from '@/ai/flows/ai-upsell-suggestions';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { cn } from '@/lib/utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function DashboardPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [showCashDialog, setShowCashDialog] = useState(false);
  const [showRefDialog, setShowRefDialog] = useState(false);
  const [tempPaymentMethod, setTempPaymentMethod] = useState<'GCash' | 'Maya' | null>(null);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>('');

  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    toast({ title: "Cart Updated", description: `${product.name} added.` });
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === productId) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const changeDue = Math.max(0, (Number(cashTendered) || 0) - subtotal);

  useEffect(() => {
    async function fetchAiSuggestions() {
      if (cart.length === 0) {
        setAiSuggestions([]);
        return;
      }
      setIsAiLoading(true);
      try {
        const result = await getUpsellSuggestions({
          cartItems: cart.map(i => ({ productName: i.name, productCategory: i.category }))
        });
        setAiSuggestions(result.suggestions);
      } catch (err) {
        setAiSuggestions([]);
      } finally {
        setIsAiLoading(false);
      }
    }
    const timeout = setTimeout(fetchAiSuggestions, 1000);
    return () => clearTimeout(timeout);
  }, [cart]);

  const handleCheckout = (method: 'Cash' | 'Card' | 'GCash' | 'Maya', tendered?: number, change?: number, reference?: string) => {
    if (cart.length === 0 || !user) return;

    const transactionId = `TX${Date.now().toString().slice(-8)}`;
    const txRef = doc(db, 'salesTransactions', transactionId);

    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      subtotalAmount: subtotal,
      discountAmount: 0,
      totalAmount: subtotal,
      totalQuantity: cart.reduce((acc, item) => acc + item.quantity, 0),
      paymentType: method,
      status: 'Completed',
      amountTendered: tendered !== undefined ? tendered : subtotal,
      changeDue: change !== undefined ? change : 0,
      referenceNumber: reference || null
    }, { merge: true });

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
        staffMemberId: user.email || user.uid,
      }, { merge: true });

      const productRef = doc(db, 'products', item.id);
      updateDocumentNonBlocking(productRef, {
        stock: Math.max(0, item.stock - item.quantity)
      });
    });

    toast({ title: "Checkout Success", description: `Transaction ID: ${transactionId}` });
    setCart([]);
    setShowCashDialog(false);
    setShowRefDialog(false);
    setCashTendered('');
    setRefNumber('');
    setTempPaymentMethod(null);
  };

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Inventory Section */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-6 justify-between items-center bg-white p-6 rounded shadow-sm border border-border">
            <div className="relative w-full sm:w-72">
              <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/50" />
              <Input 
                placeholder="SEARCH CATALOG..." 
                className="pl-12 h-10 border-none bg-transparent shadow-none focus-visible:ring-0 text-[9px] font-bold uppercase tracking-[0.15em] placeholder:text-muted-foreground/30"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 overflow-x-auto w-full sm:w-auto scrollbar-hide pb-2 sm:pb-0">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'ghost'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className={cn(
                  "rounded-full px-5 text-[8px] font-bold uppercase tracking-widest shrink-0 h-8",
                  activeCategory === 'All' ? "bg-primary text-black" : "text-muted-foreground/60 hover:text-black"
                )}
              >
                ALL
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'ghost'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "rounded-full px-5 text-[8px] font-bold uppercase tracking-widest shrink-0 h-8",
                    activeCategory === cat ? "bg-primary text-black" : "text-muted-foreground/60 hover:text-black"
                  )}
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="rounded shadow-sm overflow-hidden bg-white border border-border">
            <CardContent className="p-0 overflow-x-auto">
              {isProductsLoading ? (
                <div className="py-24 text-center"><Loader2 className="size-8 animate-spin text-primary mx-auto" /></div>
              ) : filteredProducts && filteredProducts.length > 0 ? (
                <Table>
                  <TableHeader className="bg-muted/10 border-b">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="px-8 py-5 text-[8px] uppercase font-bold text-muted-foreground tracking-[0.2em] min-w-[300px]">Product</TableHead>
                      <TableHead className="text-right text-[8px] uppercase font-bold text-muted-foreground tracking-[0.2em]">Price</TableHead>
                      <TableHead className="text-center text-[8px] uppercase font-bold text-muted-foreground tracking-[0.2em]">Stock</TableHead>
                      <TableHead className="text-right px-8 text-[8px] uppercase font-bold text-muted-foreground tracking-[0.2em]">Add</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map(product => (
                      <TableRow key={product.id} className="hover:bg-muted/5 transition-colors border-b last:border-0">
                        <TableCell className="px-8 py-5">
                          <div className="flex items-center gap-5">
                            <div className="size-10 rounded bg-muted/30 overflow-hidden shrink-0 border border-border/50">
                              {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/20" />}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-[10px] uppercase tracking-tight text-black">{product.name}</span>
                              <span className="text-[7px] text-muted-foreground font-bold tracking-[0.2em] uppercase mt-0.5">{product.sku || 'No SKU'}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-[11px] whitespace-nowrap text-black">
                          ₱{product.price.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <span className={cn(
                            "text-[10px] font-bold tracking-tight",
                            product.stock <= 5 ? "text-destructive" : "text-muted-foreground"
                          )}>
                            {product.stock}
                          </span>
                        </TableCell>
                        <TableCell className="text-right px-8">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="size-8 text-primary hover:bg-primary/10 rounded-full group" 
                            disabled={product.stock <= 0} 
                            onClick={() => addToCart(product)}
                          >
                            <PlusCircle className="size-5 transition-transform group-active:scale-90" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-24 text-center text-muted-foreground space-y-3 opacity-20">
                  <PackageSearch className="size-10 mx-auto" />
                  <p className="text-[9px] font-bold uppercase tracking-[0.3em]">No catalog items matching</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Session Cart Section */}
        <div className="lg:col-span-4 lg:sticky lg:top-8">
          <Card className="rounded shadow-2xl flex flex-col min-h-[600px] lg:h-[calc(100vh-6rem)] bg-white overflow-hidden border border-border">
            {/* Cart Header */}
            <div className="px-6 py-6 bg-black text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <ShoppingCart className="size-4 text-primary" />
                <h2 className="font-bold uppercase tracking-[0.25em] text-[9px]">Session Cart</h2>
              </div>
              <Badge className="bg-primary text-black font-bold text-[8px] rounded-sm border-none px-2 h-5 flex items-center">{cart.length} ITEMS</Badge>
            </div>
            
            {/* Scrollable Items */}
            <ScrollArea className="flex-1 p-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-32 opacity-10">
                  <div className="size-16 rounded-full bg-black/5 flex items-center justify-center">
                    <ShoppingBag className="size-8" />
                  </div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.4em]">Waiting for items</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map(item => (
                    <div key={item.id} className="group p-4 flex gap-4 border border-border rounded-lg bg-white transition-all hover:border-primary/50">
                      <div className="size-14 rounded bg-muted/30 overflow-hidden shrink-0 border border-border/30">
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/10" />}
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-[9px] font-bold uppercase tracking-tight text-black truncate">{item.name}</h4>
                          <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground/40 hover:text-destructive transition-colors"><Trash2 className="size-3.5" /></button>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-3 bg-muted/10 rounded-full p-1 border">
                            <Button variant="ghost" size="icon" className="size-6 rounded-full text-muted-foreground" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-3" /></Button>
                            <span className="text-[10px] font-bold w-4 text-center text-black">{item.quantity}</span>
                            <Button variant="ghost" size="icon" className="size-6 rounded-full text-black" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-3" /></Button>
                          </div>
                          <span className="text-[11px] font-bold text-black font-mono">₱{(item.price * item.quantity).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {/* AI Upsell Area */}
            {cart.length > 0 && (
              <div className="px-6 py-4 bg-muted/5 border-t border-border/50 space-y-2 shrink-0">
                <div className="flex items-center gap-2 opacity-30">
                  <Sparkles className="size-2.5 text-primary" />
                  <p className="text-[7px] font-bold uppercase tracking-[0.4em]">Intelligence Suggestions</p>
                </div>
                {isAiLoading ? (
                  <div className="h-2 w-full bg-muted/20 animate-pulse rounded" />
                ) : aiSuggestions.length > 0 ? (
                  <div className="flex flex-wrap gap-2 overflow-hidden h-5">
                    {aiSuggestions.map((s, idx) => (
                      <span key={idx} className="text-[7px] uppercase text-primary font-bold tracking-widest bg-primary/5 px-2 rounded-full border border-primary/20">{s}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            {/* Cart Footer / Totals */}
            <div className="bg-black p-8 space-y-8 shrink-0">
              <div className="flex justify-between items-center">
                <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-white/40">Total Amount</span>
                <span className="text-4xl font-bold text-primary tracking-tighter">₱{subtotal.toLocaleString()}</span>
              </div>
              
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    className="h-14 bg-[#444] text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-[#555] transition-all rounded-none border-none" 
                    disabled={cart.length === 0} 
                    onClick={() => setShowCashDialog(true)}
                  >
                    Pay Cash
                  </Button>
                  <Button 
                    className="h-14 bg-[#1E3A8A] text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-[#1E40AF] transition-all rounded-none border-none" 
                    disabled={cart.length === 0} 
                    onClick={() => { setTempPaymentMethod('GCash'); setShowRefDialog(true); }}
                  >
                    GCash
                  </Button>
                </div>
                <Button 
                  variant="outline" 
                  className="h-14 w-full bg-[#333] border-none text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-[#444] transition-all rounded-none" 
                  disabled={cart.length === 0} 
                  onClick={() => { setTempPaymentMethod('Maya'); setShowRefDialog(true); }}
                >
                  Maya Terminal
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Cash Dialog */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-10 rounded-none border-none shadow-2xl">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.3em] text-lg border-b border-black pb-6 text-black">Cash Transaction</DialogTitle></DialogHeader>
          <div className="space-y-10 py-8">
            <div className="flex justify-between items-center pb-6 border-b border-dashed border-black/10">
              <span className="text-[9px] font-bold uppercase tracking-widest opacity-40">Amount Due</span>
              <span className="text-3xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
            </div>
            <div className="space-y-4">
              <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Tendered Amount</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={cashTendered} 
                onChange={(e) => setCashTendered(e.target.value)} 
                className="h-20 text-4xl font-bold border-2 border-black rounded-none focus-visible:ring-primary text-black" 
                autoFocus 
              />
            </div>
            <div className="p-8 bg-muted/20 border border-black/10 flex justify-between items-center">
              <span className="text-[9px] font-bold uppercase tracking-widest opacity-50">Change Due</span>
              <span className="text-4xl font-bold text-black">₱{changeDue.toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-16 bg-black text-white font-bold uppercase text-[10px] tracking-[0.2em] rounded-none hover:bg-primary hover:text-black transition-all" disabled={!cashTendered || Number(cashTendered) < subtotal} onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}>Complete Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reference Dialog */}
      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-10 rounded-none border-none shadow-2xl">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.3em] text-lg border-b border-black pb-6 text-black">{tempPaymentMethod} Payment</DialogTitle></DialogHeader>
          <div className="space-y-10 py-8">
            <div className="flex justify-between items-center pb-6 border-b border-dashed border-black/10">
              <span className="text-[9px] font-bold uppercase tracking-widest opacity-40">Total Amount</span>
              <span className="text-3xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
            </div>
            <div className="space-y-4">
              <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Reference / Trace ID</Label>
              <Input 
                placeholder="ID REQUIRED" 
                value={refNumber} 
                onChange={(e) => setRefNumber(e.target.value)} 
                className="h-16 font-bold text-xl border-2 border-black rounded-none focus-visible:ring-primary text-black uppercase" 
                autoFocus 
              />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-16 bg-black text-white font-bold uppercase text-[10px] tracking-[0.2em] rounded-none hover:bg-primary hover:text-black transition-all" disabled={!refNumber || refNumber.length < 4} onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, subtotal, 0, refNumber)}>Authorize & Complete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
