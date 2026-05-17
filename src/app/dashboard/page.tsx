
"use client";

import React, { useState, useEffect, useMemo } from 'react';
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
  ImageIcon,
  TicketPercent,
  RefreshCw,
  Coins,
  UserCircle2,
  TrendingUp,
  Activity,
  AlertCircle
} from 'lucide-react';
import { Product, CartItem, ProductCategory, StaffMember, Customer, SalesTransaction } from '../types';
import { useToast } from '@/hooks/use-toast';
import { getUpsellSuggestions } from '@/ai/flows/ai-upsell-suggestions';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc, query, where, Timestamp } from 'firebase/firestore';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { format, startOfDay } from 'date-fns';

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

  // Voucher & Discount State
  const [voucherCode, setVoucherCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [isVoucherApplied, setIsVoucherApplied] = useState(false);
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState<string>('guest');

  const [showCashDialog, setShowCashDialog] = useState(false);
  const [showRefDialog, setShowRefDialog] = useState(false);
  const [tempPaymentMethod, setTempPaymentMethod] = useState<'GCash' | 'Maya' | null>(null);
  const [cashTendered, setCashTendered] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>('');

  // Fetch Session Data
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const customersQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'customers');
  }, [db, user]);
  const { data: customers } = useCollection<Customer>(customersQuery);

  const todaySalesQuery = useMemoFirebase(() => {
    if (!user) return null;
    const today = startOfDay(new Date()).toISOString();
    return query(collection(db, 'salesTransactions'), where('transactionDateTime', '>=', today));
  }, [db, user]);
  const { data: todaySales } = useCollection<SalesTransaction>(todaySalesQuery);

  const todayGross = useMemo(() => {
    return todaySales?.reduce((acc, s) => acc + s.totalAmount, 0) || 0;
  }, [todaySales]);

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
  
  const applyVoucher = (code: string) => {
    if (!code.trim()) return;
    setIsVoucherApplied(true);
    toast({ title: "Voucher Identified", description: "Enter manual adjustment amount." });
  };

  const generateVoucher = () => {
    const random = Math.random().toString(36).substring(2, 6).toUpperCase();
    const newCode = `HADRICO-${random}`;
    setVoucherCode(newCode);
    setIsVoucherApplied(true);
    toast({ title: "Voucher Generated", description: `Active Code: ${newCode}. Please enter adjustment amount.` });
  };

  const finalTotal = Math.max(0, subtotal - discountAmount);
  const changeDue = Math.max(0, (Number(cashTendered) || 0) - finalTotal);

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
      customerId: selectedCustomerEmail !== 'guest' ? selectedCustomerEmail : null,
      subtotalAmount: subtotal,
      discountAmount: discountAmount,
      totalAmount: finalTotal,
      totalQuantity: cart.reduce((acc, item) => acc + item.quantity, 0),
      paymentType: method,
      status: 'Completed',
      amountTendered: tendered !== undefined ? tendered : finalTotal,
      changeDue: change !== undefined ? change : 0,
      referenceNumber: reference || null,
      voucherApplied: voucherCode || null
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
    setVoucherCode('');
    setDiscountAmount(0);
    setIsVoucherApplied(false);
    setShowCashDialog(false);
    setShowRefDialog(false);
    setCashTendered('');
    setRefNumber('');
    setTempPaymentMethod(null);
    setSelectedCustomerEmail('guest');
  };

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full max-w-full">
        {/* Left: Inventory Section */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
             <Card className="bg-black text-white p-6 rounded-xl shadow-lg border-none flex items-center gap-6">
                <div className="size-12 rounded-lg bg-primary/20 flex items-center justify-center text-primary">
                  <TrendingUp className="size-6" />
                </div>
                <div>
                   <p className="text-[9px] font-bold uppercase tracking-[0.3em] opacity-40">Session Liquidity</p>
                   <p className="text-2xl font-bold tracking-tighter">₱{todayGross.toLocaleString()}</p>
                </div>
             </Card>
             <Card className="bg-white p-6 rounded-xl shadow-sm border border-border flex items-center gap-6">
                <div className="size-12 rounded-lg bg-muted flex items-center justify-center text-black">
                  <Activity className="size-6" />
                </div>
                <div>
                   <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Settled Today</p>
                   <p className="text-2xl font-bold tracking-tighter text-black">{todaySales?.length || 0} Transactions</p>
                </div>
             </Card>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 justify-between items-center bg-white p-6 rounded-xl shadow-sm border border-border">
            <div className="relative w-full sm:w-80">
              <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/50" />
              <Input 
                placeholder="SEARCH CATALOG LEDGER..." 
                className="pl-12 h-11 border-none bg-muted/20 rounded-lg focus-visible:ring-primary/20 text-[10px] font-bold uppercase tracking-widest placeholder:text-muted-foreground/30"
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
                  "rounded-full px-6 text-[9px] font-bold uppercase tracking-widest shrink-0 h-9",
                  activeCategory === 'All' ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted"
                )}
              >
                ALL PIECES
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'ghost'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    "rounded-full px-6 text-[9px] font-bold uppercase tracking-widest shrink-0 h-9",
                    activeCategory === cat ? "bg-primary text-black" : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="rounded-xl shadow-sm overflow-hidden bg-white border border-border flex-1">
            <CardContent className="p-0 overflow-x-auto">
              {isProductsLoading ? (
                <div className="py-48 text-center flex flex-col items-center gap-4">
                  <Loader2 className="size-10 animate-spin text-primary" />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Database...</p>
                </div>
              ) : filteredProducts && filteredProducts.length > 0 ? (
                <Table>
                  <TableHeader className="bg-muted/10 border-b">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="px-8 py-5 text-[9px] uppercase font-bold text-muted-foreground tracking-widest min-w-[300px]">Product Identity</TableHead>
                      <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Unit Price</TableHead>
                      <TableHead className="text-center text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Available</TableHead>
                      <TableHead className="text-right px-8 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts.map(product => (
                      <TableRow key={product.id} className="hover:bg-muted/5 transition-colors border-b last:border-0 group">
                        <TableCell className="px-8 py-5">
                          <div className="flex items-center gap-5">
                            <div className="size-12 rounded-lg bg-muted overflow-hidden shrink-0 border border-border/50 shadow-inner relative">
                              {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-5 m-auto text-muted-foreground/10" />}
                              {product.stock < 5 && product.stock > 0 && (
                                <div className="absolute inset-0 bg-red-500/10 animate-pulse border border-red-500/20" />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[11px] uppercase tracking-tight text-black">{product.name}</span>
                                {product.stock < 5 && product.stock > 0 && <AlertCircle className="size-3 text-red-500" />}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[8px] text-primary font-bold tracking-widest uppercase">{product.category}</span>
                                <span className="text-[8px] text-muted-foreground font-bold tracking-widest uppercase bg-muted/50 px-1.5 rounded">{product.sku || 'REF-N/A'}</span>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-[12px] whitespace-nowrap text-black font-mono">
                          ₱{product.price.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-center">
                          <span className={cn(
                            "text-[10px] font-bold px-3 py-1 rounded-full",
                            product.stock <= 5 ? "bg-red-50 text-red-600 border border-red-100" : "bg-muted text-muted-foreground"
                          )}>
                            {product.stock}
                          </span>
                        </TableCell>
                        <TableCell className="text-right px-8">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="size-10 text-primary hover:bg-primary/10 rounded-full group-hover:scale-110 transition-transform" 
                            disabled={product.stock <= 0} 
                            onClick={() => addToCart(product)}
                          >
                            <PlusCircle className="size-6" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-48 text-center text-muted-foreground space-y-4 opacity-30 flex flex-col items-center">
                  <PackageSearch className="size-16" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.4em]">No catalog items detected</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Session Cart Section */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col gap-6">
          <Card className="rounded-2xl shadow-2xl flex flex-col h-[calc(100vh-6rem)] bg-white overflow-hidden border border-border">
            {/* Cart Header */}
            <div className="px-8 py-8 bg-black text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-4">
                <ShoppingCart className="size-5 text-primary" />
                <h2 className="font-bold uppercase tracking-[0.3em] text-[10px]">Session Cart</h2>
              </div>
              <Badge className="bg-primary text-black font-bold text-[10px] rounded px-3 h-6 flex items-center">{cart.length} ITEMS</Badge>
            </div>

            {/* Customer Link Section */}
            <div className="p-6 bg-muted/5 border-b border-border space-y-3 shrink-0">
               <div className="flex items-center gap-2">
                 <UserCircle2 className="size-3.5 text-primary" />
                 <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Customer Identity</span>
               </div>
               <Select value={selectedCustomerEmail} onValueChange={setSelectedCustomerEmail}>
                 <SelectTrigger className="h-10 bg-white border-border rounded-lg text-[9px] font-bold uppercase tracking-widest">
                   <SelectValue placeholder="Guest Transaction" />
                 </SelectTrigger>
                 <SelectContent className="rounded-xl shadow-2xl border-none">
                    <SelectItem value="guest" className="text-[9px] font-bold uppercase py-2">Anonymous Guest</SelectItem>
                    {customers?.map(c => (
                      <SelectItem key={c.id} value={c.email} className="text-[9px] font-bold uppercase py-2">
                        {c.firstName} {c.lastName} ({c.email})
                      </SelectItem>
                    ))}
                 </SelectContent>
               </Select>
            </div>
            
            {/* Scrollable Items */}
            <ScrollArea className="flex-1 p-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-8 py-48 opacity-10">
                  <ShoppingBag className="size-20" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.4em]">Awaiting selection</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map(item => (
                    <div key={item.id} className="group p-4 flex gap-4 border border-border rounded-xl bg-white transition-all hover:border-primary/50 hover:shadow-lg">
                      <div className="size-14 rounded-lg bg-muted/50 overflow-hidden shrink-0 border border-border/30">
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-5 m-auto text-muted-foreground/10" />}
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div className="flex justify-between items-start gap-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-tight text-black truncate">{item.name}</h4>
                          <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground/30 hover:text-destructive transition-colors"><Trash2 className="size-4" /></button>
                        </div>
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-4 bg-muted/30 rounded-full p-1 border border-black/5">
                            <Button variant="ghost" size="icon" className="size-5 rounded-full text-muted-foreground hover:bg-white" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-2" /></Button>
                            <span className="text-[10px] font-bold w-4 text-center text-black">{item.quantity}</span>
                            <Button variant="ghost" size="icon" className="size-5 rounded-full text-black hover:bg-white" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-2" /></Button>
                          </div>
                          <span className="text-[11px] font-bold text-black font-mono">₱{(item.price * item.quantity).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>

            {/* Voucher & Promotions Section */}
            {cart.length > 0 && (
              <div className="p-6 bg-muted/5 border-y border-border space-y-4 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TicketPercent className="size-3.5 text-primary" />
                    <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Promotional Credits</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-7 px-3 text-[8px] font-bold uppercase tracking-tighter text-primary hover:bg-primary/10 rounded-full"
                    onClick={generateVoucher}
                  >
                    <RefreshCw className="size-2.5 mr-1.5" /> Auto-Generate Code
                  </Button>
                </div>
                
                <div className="flex gap-2">
                  <Input 
                    placeholder="ENTER VOUCHER CODE..." 
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                    className="h-10 bg-white border-border rounded-lg text-[9px] font-bold uppercase tracking-widest placeholder:opacity-30 focus-visible:ring-primary/20"
                  />
                  <Button 
                    className="h-10 bg-black text-white text-[9px] font-bold uppercase tracking-widest rounded-lg px-6"
                    onClick={() => applyVoucher(voucherCode)}
                  >
                    Identify
                  </Button>
                </div>

                {isVoucherApplied && (
                  <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="space-y-2 p-4 bg-primary/5 border border-primary/20 rounded-xl">
                      <div className="flex items-center gap-2 mb-1">
                        <Coins className="size-3 text-primary" />
                        <span className="text-[8px] font-bold uppercase tracking-[0.2em] text-primary">Adjustment Amount (₱)</span>
                      </div>
                      <Input 
                        type="number"
                        placeholder="ENTER PHP DISCOUNT..." 
                        value={discountAmount || ''}
                        onChange={(e) => setDiscountAmount(Number(e.target.value))}
                        className="h-12 bg-white border-primary/30 rounded-lg text-lg font-bold font-mono focus-visible:ring-primary/40 text-black text-center"
                      />
                      <p className="text-[7px] font-bold uppercase text-muted-foreground/60 text-center tracking-widest">Amount will be deducted from gross settlement</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* AI Suggestion Banner */}
            {cart.length > 0 && !discountAmount && (
              <div className="px-8 py-4 bg-primary/5 border-b border-primary/10 space-y-2 shrink-0">
                <div className="flex items-center gap-3">
                  <Sparkles className="size-3 text-primary" />
                  <p className="text-[8px] font-bold uppercase tracking-[0.5em] text-primary/70">Intelligence Suggestions</p>
                </div>
                {isAiLoading ? (
                  <div className="h-1 w-full bg-primary/10 animate-pulse rounded" />
                ) : aiSuggestions.length > 0 ? (
                  <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                    {aiSuggestions.map((s, idx) => (
                      <span key={idx} className="text-[7px] uppercase text-black font-bold tracking-widest bg-white border border-primary/20 px-3 py-1 rounded-full whitespace-nowrap shadow-sm">{s}</span>
                    ))}
                  </div>
                ) : null}
              </div>
            )}

            {/* Cart Footer / Totals */}
            <div className="bg-black p-8 space-y-6 shrink-0">
              <div className="space-y-3">
                <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-white/40">
                  <span>Gross Subtotal</span>
                  <span className="font-mono">₱{subtotal.toLocaleString()}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-primary">
                    <span className="flex items-center gap-2"><TicketPercent className="size-3" /> Manual Adjustment ({voucherCode || 'STUDIO'})</span>
                    <span className="font-mono">-₱{discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <Separator className="bg-white/10" />
                <div className="flex justify-between items-end pt-2">
                  <div className="space-y-1">
                    <span className="text-[9px] font-bold uppercase tracking-[0.3em] text-white/40">Total Settlement</span>
                    <div className="text-[8px] font-bold text-primary/60 uppercase tracking-widest">Auth Required</div>
                  </div>
                  <span className="text-4xl font-bold text-primary tracking-tighter">₱{finalTotal.toLocaleString()}</span>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <Button 
                  className="h-14 bg-[#222] text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-[#333] transition-all rounded-xl border border-white/5" 
                  disabled={cart.length === 0} 
                  onClick={() => setShowCashDialog(true)}
                >
                  Pay Cash
                </Button>
                <Button 
                  className="h-14 bg-[#0051C3] text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-[#0066FF] transition-all rounded-xl border-none shadow-xl shadow-blue-900/20" 
                  disabled={cart.length === 0} 
                  onClick={() => { setTempPaymentMethod('GCash'); setShowRefDialog(true); }}
                >
                  GCash
                </Button>
                <Button 
                  className="h-14 col-span-2 bg-emerald-700 text-white font-bold uppercase text-[9px] tracking-[0.2em] hover:bg-emerald-600 transition-all rounded-xl border-none" 
                  disabled={cart.length === 0} 
                  onClick={() => { setTempPaymentMethod('Maya'); setShowRefDialog(true); }}
                >
                  Maya Digital Settlement
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Cash Dialog */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-10 rounded-none border-none shadow-2xl">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.3em] text-xl border-b border-black pb-8 text-black">Cash Transaction</DialogTitle></DialogHeader>
          <div className="space-y-10 py-10">
            <div className="flex justify-between items-center pb-8 border-b border-dashed border-black/10">
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-40">Amount Due</span>
              <span className="text-4xl font-bold text-primary">₱{finalTotal.toLocaleString()}</span>
            </div>
            <div className="space-y-4">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Tendered Amount</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={cashTendered} 
                onChange={(e) => setCashTendered(e.target.value)} 
                className="h-20 text-4xl font-bold border-2 border-black rounded-none focus-visible:ring-primary text-black px-8" 
                autoFocus 
              />
            </div>
            <div className="p-8 bg-muted/20 border border-black/10 flex justify-between items-center">
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-50">Change Due</span>
              <span className="text-4xl font-bold text-black font-mono">₱{changeDue.toLocaleString()}</span>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-16 bg-black text-white font-bold uppercase text-[11px] tracking-[0.3em] rounded-none hover:bg-primary hover:text-black transition-all" disabled={!cashTendered || Number(cashTendered) < finalTotal} onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}>Authorize & Complete Sale</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reference Dialog */}
      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="w-[95%] sm:max-w-md bg-white p-10 rounded-none border-none shadow-2xl">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.3em] text-xl border-b border-black pb-8 text-black">{tempPaymentMethod} Payment</DialogTitle></DialogHeader>
          <div className="space-y-12 py-12">
            <div className="flex justify-between items-center pb-8 border-b border-dashed border-black/10">
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-40">Settlement Amount</span>
              <span className="text-4xl font-bold text-primary">₱{finalTotal.toLocaleString()}</span>
            </div>
            <div className="space-y-4">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Digital Reference / Trace ID</Label>
              <Input 
                placeholder="ID REQUIRED" 
                value={refNumber} 
                onChange={(e) => setRefNumber(e.target.value)} 
                className="h-16 font-bold text-2xl border-2 border-black rounded-none focus-visible:ring-primary text-black uppercase px-6" 
                autoFocus 
              />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full h-16 bg-black text-white font-bold uppercase text-[11px] tracking-[0.3em] rounded-none hover:bg-primary hover:text-black transition-all" disabled={!refNumber || refNumber.length < 4} onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, finalTotal, 0, refNumber)}>Confirm Authorization</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
