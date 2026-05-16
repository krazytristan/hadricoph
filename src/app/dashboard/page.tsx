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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Inventory */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white p-4 rounded border shadow-sm">
            <div className="relative w-full sm:w-72 shrink-0">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search catalog..." 
                className="pl-10 h-10 border-none shadow-none focus-visible:ring-0 text-[10px] font-bold uppercase tracking-widest"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1 overflow-x-auto w-full sm:w-auto scrollbar-hide pb-2 sm:pb-0">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'ghost'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className="rounded-full px-4 text-[9px] font-bold uppercase tracking-widest shrink-0"
              >
                All
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'ghost'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full px-4 text-[9px] font-bold uppercase tracking-widest shrink-0"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="rounded border shadow-sm overflow-hidden bg-white">
            <CardContent className="p-0 overflow-x-auto">
              {isProductsLoading ? (
                <div className="py-24 text-center"><Loader2 className="size-8 animate-spin text-primary mx-auto" /></div>
              ) : filteredProducts && filteredProducts.length > 0 ? (
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="px-6 py-4 text-[9px] uppercase font-bold text-muted-foreground min-w-[200px]">Product</TableHead>
                      <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground">Price</TableHead>
                      <TableHead className="text-center text-[9px] uppercase font-bold text-muted-foreground">Stock</TableHead>
                      <TableHead className="text-right px-6 text-[9px] uppercase font-bold text-muted-foreground">Add</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map(product => (
                      <TableRow key={product.id} className="hover:bg-muted/10 transition-colors">
                        <TableCell className="px-6 py-4">
                          <div className="flex items-center gap-3 md:gap-4">
                            <div className="size-10 rounded bg-muted overflow-hidden shrink-0 border">
                              {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/20" />}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-xs uppercase truncate">{product.name}</span>
                              <span className="text-[8px] text-muted-foreground font-bold tracking-widest uppercase">{product.sku || 'No SKU'}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-xs whitespace-nowrap">
                          ₱{product.price.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={product.stock <= 5 ? "destructive" : "outline"} className="text-[8px] font-bold rounded-sm border-none">
                            {product.stock}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right px-6">
                          <Button size="icon" variant="ghost" className="size-8 text-primary hover:bg-primary/10 rounded-full" disabled={product.stock <= 0} onClick={() => addToCart(product)}>
                            <PlusCircle className="size-5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-24 text-center text-muted-foreground space-y-2 opacity-30">
                  <PackageSearch className="size-8 mx-auto" />
                  <p className="text-[10px] font-bold uppercase tracking-widest">No products matching</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Cart */}
        <div className="lg:col-span-5 lg:sticky lg:top-8 h-full">
          <Card className="rounded border shadow-xl flex flex-col min-h-[500px] lg:h-[calc(100vh-6rem)] bg-white overflow-hidden">
            <div className="p-4 md:p-6 bg-black text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <ShoppingCart className="size-5 text-primary" />
                <h2 className="font-bold uppercase tracking-[0.2em] text-[10px]">Session Cart</h2>
              </div>
              <Badge className="bg-primary text-black font-bold text-[10px] rounded-sm">{cart.length} ITEMS</Badge>
            </div>
            
            <ScrollArea className="flex-1 p-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-24 md:py-32 opacity-10">
                  <ShoppingBag className="size-12" />
                  <p className="text-[10px] font-bold uppercase tracking-widest">Waiting for items</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map(item => (
                    <div key={item.id} className="p-3 flex gap-3 md:gap-4 border rounded hover:border-primary/30 transition-all bg-white">
                      <div className="size-14 rounded bg-muted overflow-hidden shrink-0">
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/10" />}
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className="text-[10px] font-bold uppercase truncate">{item.name}</h4>
                          <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive shrink-0"><Trash2 className="size-3.5" /></button>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-2">
                            <Button variant="outline" size="icon" className="size-6" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-3" /></Button>
                            <span className="text-[10px] font-bold w-4 text-center">{item.quantity}</span>
                            <Button variant="outline" size="icon" className="size-6" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-3" /></Button>
                          </div>
                          <span className="text-xs font-bold whitespace-nowrap">₱{(item.price * item.quantity).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {cart.length > 0 && (
              <div className="px-4 md:px-6 py-4 bg-muted/10 border-t space-y-3 shrink-0">
                <div className="flex items-center gap-2 opacity-50">
                  <Sparkles className="size-3 text-primary" />
                  <p className="text-[9px] font-bold uppercase tracking-widest">Suggested</p>
                </div>
                {isAiLoading ? (
                  <div className="h-3 w-full bg-muted/20 animate-pulse rounded" />
                ) : aiSuggestions.length > 0 ? (
                  <div className="flex flex-wrap gap-2 overflow-hidden h-6">
                    {aiSuggestions.map((s, idx) => (
                      <Badge key={idx} variant="outline" className="text-[7px] uppercase border-primary/20 text-primary font-bold whitespace-nowrap">{s}</Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            <div className="p-6 md:p-8 bg-black text-white space-y-6 shrink-0">
              <div className="flex justify-between items-end">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-40">Total Amount</span>
                <span className="text-3xl md:text-4xl font-bold text-primary tracking-tighter">₱{subtotal.toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button className="h-12 md:h-14 bg-white text-black font-bold uppercase text-[10px] tracking-widest hover:bg-primary transition-all rounded-none" disabled={cart.length === 0} onClick={() => setShowCashDialog(true)}>Pay Cash</Button>
                <Button className="h-12 md:h-14 bg-blue-600 text-white font-bold uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all rounded-none" disabled={cart.length === 0} onClick={() => { setTempPaymentMethod('GCash'); setShowRefDialog(true); }}>GCash</Button>
              </div>
              <Button variant="outline" className="h-10 md:h-12 w-full border-white/20 text-white font-bold uppercase text-[10px] tracking-widest hover:bg-white/5 rounded-none" disabled={cart.length === 0} onClick={() => { setTempPaymentMethod('Maya'); setShowRefDialog(true); }}>Maya Terminal</Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Cash Dialog - Responsive */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-6 md:p-10 rounded-none border-none">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.2em] text-lg border-b pb-4">Cash Receipt</DialogTitle></DialogHeader>
          <div className="space-y-6 md:space-y-8 py-4 md:py-6">
            <div className="flex justify-between items-center pb-4 border-b border-dashed">
              <span className="text-[10px] font-bold uppercase opacity-40">Net Due</span>
              <span className="text-2xl md:text-3xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
            </div>
            <div className="space-y-3">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Amount Rendered</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={cashTendered} 
                onChange={(e) => setCashTendered(e.target.value)} 
                className="h-12 md:h-16 text-2xl md:text-3xl font-bold border-2 rounded-none focus-visible:ring-primary" 
                autoFocus 
              />
            </div>
            <div className="p-4 md:p-6 bg-muted/20 rounded flex justify-between items-center border">
              <span className="text-[10px] font-bold uppercase">Change to Customer</span>
              <span className="text-2xl md:text-3xl font-bold text-black">₱{changeDue.toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-12 md:h-14 bg-black text-white font-bold uppercase text-[10px] tracking-widest rounded-none" disabled={!cashTendered || Number(cashTendered) < subtotal} onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}>Complete Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reference Dialog - Responsive */}
      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-6 md:p-10 rounded-none border-none">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.2em] text-lg border-b pb-4">{tempPaymentMethod} Payment</DialogTitle></DialogHeader>
          <div className="space-y-6 md:space-y-8 py-4 md:py-6">
            <div className="flex justify-between items-center pb-4 border-b border-dashed">
              <span className="text-[10px] font-bold uppercase opacity-40">Net Due</span>
              <span className="text-2xl md:text-3xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
            </div>
            <div className="space-y-3">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Trace / Reference #</Label>
              <Input 
                placeholder="Enter 4+ digits" 
                value={refNumber} 
                onChange={(e) => setRefNumber(e.target.value)} 
                className="h-12 md:h-14 font-bold text-lg md:text-xl border-2 rounded-none focus-visible:ring-primary" 
                autoFocus 
              />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-12 md:h-14 bg-black text-white font-bold uppercase text-[10px] tracking-widest rounded-none" disabled={!refNumber || refNumber.length < 4} onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, subtotal, 0, refNumber)}>Authorize Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
