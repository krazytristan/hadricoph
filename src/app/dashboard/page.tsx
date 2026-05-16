"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Plus, 
  Minus, 
  Trash2, 
  Banknote, 
  Tag, 
  ShoppingCart, 
  Sparkles, 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  Edit2,
  PlusCircle,
  FileText,
  Smartphone,
  CheckCircle2,
  CreditCard,
  PackageSearch,
  ImageIcon
} from 'lucide-react';
import { Product, CartItem, ProductCategory, StaffMember } from '../types';
import { useToast } from '@/hooks/use-toast';
import { getUpsellSuggestions } from '@/ai/flows/ai-upsell-suggestions';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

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
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [showCashDialog, setShowCashDialog] = useState(false);
  const [showRefDialog, setShowRefDialog] = useState(false);
  const [tempPaymentMethod, setTempPaymentMethod] = useState<'GCash' | 'Maya' | null>(null);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>('');

  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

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
  const totalQuantity = cart.reduce((acc, item) => acc + item.quantity, 0);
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
    const timeout = setTimeout(fetchAiSuggestions, 1500);
    return () => clearTimeout(timeout);
  }, [cart]);

  const handleCheckout = (method: 'Cash' | 'Card' | 'GCash' | 'Maya', tendered?: number, change?: number, reference?: string) => {
    if (cart.length === 0 || !user) return;

    const randomDigits = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
    const transactionId = `TX${randomDigits}`;
    
    const txRef = doc(db, 'salesTransactions', transactionId);

    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      subtotalAmount: subtotal,
      discountAmount: 0,
      totalAmount: subtotal,
      totalQuantity: totalQuantity,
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

    toast({ title: "Transaction Finalized", description: `Reference: ${transactionId}` });
    setCart([]);
    setShowCashDialog(false);
    setShowRefDialog(false);
    setCashTendered('');
    setRefNumber('');
    setTempPaymentMethod(null);
  };

  const triggerRefDialog = (method: 'GCash' | 'Maya') => {
    setTempPaymentMethod(method);
    setShowRefDialog(true);
  };

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full items-start">
        {/* Inventory Explorer */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
            <div className="relative w-full sm:w-80">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search products..." 
                className="pl-10 h-10 rounded-lg bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-1 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 scrollbar-hide">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'outline'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className="rounded-full px-4 uppercase text-[10px] font-bold tracking-widest"
              >
                All
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'outline'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full px-4 whitespace-nowrap uppercase text-[10px] font-bold tracking-widest"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="rounded-xl overflow-hidden border shadow-sm">
            <CardContent className="p-0">
              {isProductsLoading ? (
                <div className="py-24 text-center"><Loader2 className="size-8 animate-spin text-primary mx-auto" /></div>
              ) : filteredProducts && filteredProducts.length > 0 ? (
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-16 px-6 text-[9px] uppercase font-bold text-muted-foreground">Item</TableHead>
                      <TableHead className="text-[9px] uppercase font-bold text-muted-foreground">Product</TableHead>
                      <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground">Price</TableHead>
                      <TableHead className="text-center text-[9px] uppercase font-bold text-muted-foreground">Stock</TableHead>
                      <TableHead className="text-right px-6 text-[9px] uppercase font-bold text-muted-foreground">Add</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map(product => (
                      <TableRow key={product.id} className="group hover:bg-muted/30 transition-colors">
                        <TableCell className="px-6">
                          <div className="size-10 rounded bg-muted overflow-hidden">
                            {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/20" />}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-sm text-foreground uppercase tracking-tight truncate max-w-[200px]">{product.name}</span>
                            <span className="text-[9px] text-muted-foreground uppercase font-bold">{product.sku || 'No SKU'}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-sm">
                          ₱{product.price.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant={product.stock <= 5 ? "destructive" : "secondary"} className="text-[9px] font-bold px-2 py-0.5 rounded-sm">
                            {product.stock}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right px-6">
                          <Button size="icon" variant="ghost" className="size-8 text-primary rounded-full hover:bg-primary/10" disabled={product.stock <= 0} onClick={() => addToCart(product)}>
                            <PlusCircle className="size-5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-24 text-center text-muted-foreground space-y-2">
                  <PackageSearch className="size-8 mx-auto opacity-20" />
                  <p className="text-[10px] font-bold uppercase tracking-widest">No products found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Checkout Terminal */}
        <div className="lg:col-span-4 lg:sticky lg:top-8">
          <Card className="rounded-xl border shadow-lg flex flex-col h-[calc(100vh-8rem)]">
            <div className="p-4 bg-black text-white flex items-center justify-between rounded-t-xl">
              <div className="flex items-center gap-2">
                <ShoppingCart className="size-4 text-primary" />
                <h2 className="font-bold uppercase tracking-widest text-xs">Current Sale</h2>
              </div>
              <Badge variant="secondary" className="bg-primary/20 text-primary border-none text-[9px] font-bold px-2">{cart.length} Items</Badge>
            </div>
            
            <ScrollArea className="flex-1 px-2 py-2">
              {cart.length === 0 ? (
                <div className="h-[300px] flex flex-col items-center justify-center text-center px-8 space-y-4">
                  <ShoppingBag className="size-10 text-muted-foreground opacity-10" />
                  <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">No items selected</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {cart.map(item => (
                    <div key={item.id} className="p-3 flex gap-3 border rounded-lg hover:bg-muted/30 transition-colors">
                      <div className="size-14 rounded bg-muted overflow-hidden shrink-0">
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-5 m-auto text-muted-foreground/10" />}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                        <div className="flex justify-between items-start gap-1">
                          <h4 className="text-[10px] font-bold truncate uppercase">{item.name}</h4>
                          <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-3" /></button>
                        </div>
                        <div className="flex items-center justify-between mt-auto">
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="icon" className="size-5 rounded border" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-2" /></Button>
                            <span className="text-[11px] font-bold w-4 text-center">{item.quantity}</span>
                            <Button variant="ghost" size="icon" className="size-5 rounded border" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-2" /></Button>
                          </div>
                          <span className="text-xs font-bold text-foreground">₱{(item.price * item.quantity).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {cart.length > 0 && (
              <div className="p-4 bg-muted/20 border-t space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-3 text-primary" />
                  <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">AI Suggestions</p>
                </div>
                {isAiLoading ? (
                  <div className="h-4 w-full bg-muted animate-pulse rounded" />
                ) : aiSuggestions.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {aiSuggestions.map((s, idx) => (
                      <Badge key={idx} variant="outline" className="text-[8px] uppercase tracking-tighter bg-white font-bold">{s}</Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            <div className="p-6 bg-black text-white rounded-b-xl space-y-6">
              <div className="flex justify-between items-baseline">
                <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Total Amount</span>
                <span className="text-3xl font-bold text-primary tracking-tight">₱{subtotal.toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button className="h-12 bg-white text-black font-bold uppercase text-[10px] tracking-widest hover:bg-primary transition-all" disabled={cart.length === 0} onClick={() => setShowCashDialog(true)}>Cash</Button>
                <Button className="h-12 bg-blue-600 text-white font-bold uppercase text-[10px] tracking-widest hover:bg-blue-700" disabled={cart.length === 0} onClick={() => triggerRefDialog('GCash')}>GCash</Button>
              </div>
              <Button variant="outline" className="h-12 w-full border-white/20 text-white font-bold uppercase text-[10px] tracking-widest hover:bg-white/5" disabled={cart.length === 0} onClick={() => triggerRefDialog('Maya')}>Maya Card / QR</Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Payment Dialogs simplified */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="uppercase tracking-tight">Cash Payment</DialogTitle></DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex justify-between text-xl font-bold uppercase"><span>Total Due</span><span className="text-primary">₱{subtotal.toLocaleString()}</span></div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest">Amount Received</Label>
              <Input type="number" placeholder="0.00" value={cashTendered} onChange={(e) => setCashTendered(e.target.value)} className="h-14 text-2xl font-bold" autoFocus />
            </div>
            <div className="p-4 bg-muted rounded-lg flex justify-between items-center">
              <span className="text-xs font-bold uppercase text-muted-foreground">Change Due</span>
              <span className="text-2xl font-bold text-black">₱{changeDue.toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-12 bg-black text-white font-bold uppercase text-xs" disabled={!cashTendered || Number(cashTendered) < subtotal} onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}>Complete Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle className="uppercase tracking-tight">{tempPaymentMethod} Payment</DialogTitle></DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex justify-between text-xl font-bold uppercase"><span>Total Due</span><span className="text-primary">₱{subtotal.toLocaleString()}</span></div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest">Reference Number</Label>
              <Input placeholder="Enter ref number" value={refNumber} onChange={(e) => setRefNumber(e.target.value)} className="h-12" autoFocus />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-12 bg-black text-white font-bold uppercase text-xs" disabled={!refNumber || refNumber.length < 4} onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, subtotal, 0, refNumber)}>Authorize Digital Payment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}