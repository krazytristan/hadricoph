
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
  ImageIcon,
  UserCheck,
  X,
  UserCircle
} from 'lucide-react';
import { Product, CartItem, ProductCategory, StaffMember, Customer } from '../types';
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

  // Customer Selection State
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Payment State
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

  const customersQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'customers');
  }, [db, user]);
  const { data: customers } = useCollection<Customer>(customersQuery);

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredCustomers = customers?.filter(c => 
    `${c.firstName} ${c.lastName}`.toLowerCase().includes(customerSearch.toLowerCase()) ||
    c.email.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    toast({ title: "Cart Updated", description: `${product.name} added to session.` });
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
    const transactionId = `HD${randomDigits}`;
    
    const txRef = doc(db, 'salesTransactions', transactionId);

    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      customerId: selectedCustomer?.id || null,
      customerName: selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : 'Guest',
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
        customerId: selectedCustomer?.id || null,
      }, { merge: true });

      const productRef = doc(db, 'products', item.id);
      updateDocumentNonBlocking(productRef, {
        stock: Math.max(0, item.stock - item.quantity)
      });
    });

    toast({ title: "Authorized", description: `Transaction Reference: ${transactionId} via ${method}` });
    setCart([]);
    setShowCashDialog(false);
    setShowRefDialog(false);
    setCashTendered('');
    setRefNumber('');
    setTempPaymentMethod(null);
    setSelectedCustomer(null);
    setCustomerSearch('');
  };

  const triggerRefDialog = (method: 'GCash' | 'Maya') => {
    setTempPaymentMethod(method);
    setShowRefDialog(true);
  };

  const handleUpdateProduct = () => {
    if (!editingProduct) return;
    const prodRef = doc(db, 'products', editingProduct.id);
    updateDocumentNonBlocking(prodRef, {
      ...editingProduct,
      price: Number(editingProduct.price),
      compareAtPrice: editingProduct.compareAtPrice ? Number(editingProduct.compareAtPrice) : null,
      stock: Number(editingProduct.stock)
    });
    toast({ title: "Updated", description: `${editingProduct.name} saved.` });
    setEditingProduct(null);
  };

  const handleDeleteProduct = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Permanently remove this studio record?')) return;
    const prodRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(prodRef);
    toast({ title: "Deleted", description: "Record removed." });
  };

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full items-start pb-24 lg:pb-0">
        {/* Inventory Explorer */}
        <div className="lg:col-span-8 flex flex-col gap-6 order-2 lg:order-1">
          <div className="flex flex-col md:flex-row gap-6 items-center justify-between">
            <div className="relative w-full md:w-96">
              <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search studio inventory..." 
                className="pl-11 bg-card border-white/5 shadow-xl h-12 rounded-xl text-white focus:ring-primary/20"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-4 md:pb-0 scrollbar-hide">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'secondary'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className="rounded-full h-9 px-6 uppercase text-[9px] font-bold tracking-widest"
              >
                All Pieces
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'secondary'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full h-9 px-6 whitespace-nowrap uppercase text-[9px] font-bold tracking-widest"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="border-white/5 bg-card/50 backdrop-blur-xl shadow-2xl rounded-[2rem] overflow-hidden">
            <CardContent className="p-0">
              {isProductsLoading ? (
                <div className="flex flex-col items-center justify-center py-32 gap-4">
                  <Loader2 className="size-10 animate-spin text-primary" />
                  <p className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest opacity-60">Syncing Stock Records...</p>
                </div>
              ) : filteredProducts && filteredProducts.length > 0 ? (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-white/[0.03]">
                      <TableRow className="border-white/5 hover:bg-transparent">
                        <TableHead className="w-20 px-6 py-5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Item</TableHead>
                        <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Identity</TableHead>
                        <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground hidden md:table-cell">Variant</TableHead>
                        <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Price</TableHead>
                        <TableHead className="text-center text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Stock</TableHead>
                        <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-6">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProducts.map(product => {
                        const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                        return (
                          <TableRow key={product.id} className="border-white/5 hover:bg-white/[0.02] transition-colors group">
                            <TableCell className="px-6">
                              <div className="size-12 rounded-xl overflow-hidden bg-secondary/50 border border-white/5 shadow-lg relative flex items-center justify-center">
                                {product.imageUrl ? (
                                  <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-500" />
                                ) : (
                                  <ImageIcon className="size-5 text-white/10" />
                                )}
                                {hasDiscount && (
                                  <div className="absolute top-0 right-0 bg-red-600 text-white text-[6px] font-bold uppercase px-1 rounded-bl-md">Sale</div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-bold text-sm text-white truncate max-w-[120px] md:max-w-[180px] uppercase tracking-tight">{product.name}</span>
                                <span className="text-[9px] text-primary uppercase font-bold tracking-widest opacity-70">{product.sku || 'N/A'}</span>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                               <div className="flex flex-col">
                                 <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-tighter">Size {product.size}</span>
                                 <span className="text-[8px] text-muted-foreground opacity-40 uppercase">{product.category}</span>
                               </div>
                            </TableCell>
                            <TableCell className="text-right font-bold font-headline">
                              <div className="flex flex-col items-end">
                                <span className={cn(hasDiscount ? "text-primary" : "text-white")}>₱{product.price.toLocaleString()}</span>
                                {hasDiscount && (
                                  <span className="text-[9px] text-muted-foreground line-through opacity-40">₱{product.compareAtPrice?.toLocaleString()}</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={product.stock <= 5 ? "destructive" : "secondary"} className="font-bold text-[9px] uppercase tracking-tighter rounded-md h-6 min-w-8 justify-center">
                                {product.stock <= 0 ? "OUT" : product.stock}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right px-6">
                              <div className="flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                                <Button 
                                  size="icon" 
                                  variant="ghost" 
                                  className="size-9 text-emerald-500 hover:bg-emerald-500/10 rounded-full"
                                  disabled={product.stock <= 0}
                                  onClick={() => addToCart(product)}
                                >
                                  <PlusCircle className="size-5" />
                                </Button>
                                {isAdmin && (
                                  <>
                                    <Button size="icon" variant="ghost" className="size-9 text-primary hover:bg-primary/10 rounded-full" onClick={() => setEditingProduct(product)}>
                                      <Edit2 className="size-4" />
                                    </Button>
                                    <Button size="icon" variant="ghost" className="size-9 text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleDeleteProduct(product.id)}>
                                      <Trash2 className="size-4" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-32 gap-6 text-muted-foreground">
                   <div className="size-24 rounded-full bg-white/5 flex items-center justify-center border border-dashed border-white/10">
                      <PackageSearch className="size-10 opacity-10" />
                   </div>
                   <div className="text-center space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.3em]">No studio pieces match</p>
                      <p className="text-[9px] opacity-40">Try adjusting your filters or identity search</p>
                   </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Checkout Terminal */}
        <div className="lg:col-span-4 flex flex-col gap-6 order-1 lg:order-2 lg:sticky lg:top-8 lg:h-[calc(100vh-8rem)]">
          <Card className="border-white/5 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.5)] bg-card rounded-[2.5rem] overflow-hidden flex flex-col h-full border-b-8 border-primary">
            <div className="p-6 bg-primary text-black flex items-center justify-between shadow-xl relative z-10">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-lg bg-black flex items-center justify-center text-primary shadow-lg">
                  <ShoppingCart className="size-4" />
                </div>
                <h2 className="font-headline font-bold uppercase tracking-[0.2em] text-xs">Studio Terminal</h2>
              </div>
              <Badge variant="secondary" className="bg-black text-primary border-none text-[9px] font-bold uppercase h-6 px-3">{cart.length} Pieces</Badge>
            </div>
            
            <CardContent className="p-0 flex-1 overflow-hidden flex flex-col">
              {/* Society Identification */}
              <div className="px-6 py-4 border-b border-white/5 bg-white/[0.02]">
                {selectedCustomer ? (
                  <div className="flex items-center justify-between p-3 bg-primary/10 border border-primary/20 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-full bg-primary flex items-center justify-center text-black font-bold text-xs">
                        {selectedCustomer.firstName[0]}
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-white uppercase tracking-tight">{selectedCustomer.firstName} {selectedCustomer.lastName}</span>
                        <span className="text-[8px] text-primary font-bold uppercase tracking-widest">Premium Member</span>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="size-6 text-white/40 hover:text-white" onClick={() => setSelectedCustomer(null)}>
                      <X className="size-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="relative">
                    <UserCheck className="absolute left-3 top-1/2 -translate-y-1/2 size-3 text-muted-foreground" />
                    <Input 
                      placeholder="Identify Society Member..." 
                      className="pl-9 h-10 bg-black/40 border-white/10 text-[10px] uppercase font-bold rounded-xl"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                    />
                    {customerSearch && (
                      <Card className="absolute z-50 w-full mt-2 bg-popover border-white/10 shadow-2xl overflow-hidden">
                         <div className="max-h-[150px] overflow-y-auto divide-y divide-white/5">
                            {filteredCustomers?.length ? filteredCustomers.map(c => (
                              <button 
                                key={c.id} 
                                className="w-full p-3 text-left hover:bg-white/5 transition-colors flex items-center gap-3 group"
                                onClick={() => {
                                  setSelectedCustomer(c);
                                  setCustomerSearch('');
                                }}
                              >
                                <UserCircle className="size-4 text-primary/50 group-hover:text-primary" />
                                <div className="flex flex-col">
                                  <span className="text-[10px] font-bold text-white uppercase">{c.firstName} {c.lastName}</span>
                                  <span className="text-[8px] text-muted-foreground">{c.email}</span>
                                </div>
                              </button>
                            )) : (
                              <div className="p-3 text-center text-[9px] text-muted-foreground font-bold uppercase">No members found</div>
                            )}
                         </div>
                      </Card>
                    )}
                  </div>
                )}
              </div>

              <ScrollArea className="flex-1">
                {cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-[350px] gap-6 text-muted-foreground px-12 text-center">
                    <div className="size-20 rounded-3xl bg-white/5 border border-dashed border-white/10 flex items-center justify-center animate-pulse">
                      <ShoppingBag className="size-10 opacity-10" />
                    </div>
                    <div className="space-y-2">
                      <p className="font-bold text-[10px] uppercase tracking-[0.3em] text-white">Awaiting Selections</p>
                      <p className="text-[9px] opacity-40 leading-relaxed uppercase">Select artisanal apparel to begin the transaction session</p>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {cart.map(item => (
                      <div key={item.id} className="p-5 flex gap-4 group hover:bg-white/[0.02] transition-colors">
                        <div className="size-20 rounded-2xl overflow-hidden bg-secondary/50 shrink-0 border border-white/5 shadow-md flex items-center justify-center">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-700" />
                          ) : (
                            <ImageIcon className="size-8 text-white/5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="text-xs font-bold truncate leading-tight uppercase tracking-tight text-white">{item.name}</h4>
                            <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive transition-colors opacity-20 group-hover:opacity-100">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                          <p className="text-[9px] text-primary font-bold uppercase tracking-widest mt-1">₱{item.price.toLocaleString()} • Size {item.size}</p>
                          <div className="flex items-center justify-between mt-3">
                            <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/5">
                              <Button variant="ghost" size="icon" className="size-6 rounded-md hover:bg-white/5" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-3" /></Button>
                              <span className="text-[11px] font-bold w-6 text-center text-white">{item.quantity}</span>
                              <Button variant="ghost" size="icon" className="size-6 rounded-md hover:bg-white/5" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-3" /></Button>
                            </div>
                            <span className="text-sm font-bold text-white font-headline">₱{(item.price * item.quantity).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              {cart.length > 0 && (
                <div className="px-6 py-5 bg-primary/[0.03] border-t border-primary/10">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="size-4 text-primary animate-pulse" />
                    <h3 className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">Stylist Recommendations</h3>
                  </div>
                  {isAiLoading ? (
                    <div className="space-y-2">
                      <div className="h-4 bg-primary/10 rounded-full animate-pulse w-full" />
                      <div className="h-4 bg-primary/10 rounded-full animate-pulse w-2/3" />
                    </div>
                  ) : aiSuggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      { aiSuggestions.map((suggestion, idx) => (
                        <div key={idx} className="px-3 py-1.5 bg-black/40 border border-primary/20 rounded-full text-[8px] font-bold text-primary flex items-center gap-2 uppercase tracking-widest">
                          <Tag className="size-2.5" />
                          {suggestion}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[9px] text-muted-foreground italic font-bold opacity-30">Awaiting cart depth for AI styling...</p>
                  )}
                </div>
              )}

              <div className="p-8 bg-black/40 mt-auto">
                <div className="flex justify-between items-end mb-8">
                  <div className="space-y-1">
                    <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-[0.3em]">Total Selection Due</p>
                    <p className="text-xs text-muted-foreground uppercase font-bold opacity-40">{totalQuantity} Pieces Registered</p>
                  </div>
                  <span className="text-4xl font-headline font-bold text-primary tracking-tighter">₱{subtotal.toLocaleString()}</span>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Button 
                      className="h-14 gap-3 font-bold uppercase tracking-[0.2em] text-[10px] rounded-2xl bg-white text-black hover:bg-primary transition-all shadow-xl" 
                      disabled={cart.length === 0} 
                      onClick={() => setShowCashDialog(true)}
                    >
                      <Banknote className="size-4" /> Cash
                    </Button>
                    <Button 
                      className="h-14 gap-3 font-bold bg-[#007DFE] hover:bg-[#006bd9] text-white uppercase tracking-[0.2em] text-[10px] rounded-2xl shadow-xl" 
                      disabled={cart.length === 0} 
                      onClick={() => triggerRefDialog('GCash')}
                    >
                      <Smartphone className="size-4" /> GCash
                    </Button>
                  </div>
                  <Button 
                    variant="outline" 
                    className="h-14 gap-3 font-bold border-white/10 text-white w-full uppercase tracking-[0.2em] text-[10px] rounded-2xl hover:bg-white/5 transition-all" 
                    disabled={cart.length === 0} 
                    onClick={() => triggerRefDialog('Maya')}
                  >
                    <CreditCard className="size-4 text-emerald-500" /> Maya Terminal
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cash Change Dialog */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="sm:max-w-[450px] bg-card border-white/10 shadow-3xl rounded-[2rem] p-0 overflow-hidden">
          <DialogHeader className="p-8 pb-0">
            <DialogTitle className="text-white font-headline uppercase text-xl tracking-tighter">Cash Liquidity Audit</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic mt-1">Calculate precisely to maintain vault accuracy.</DialogDescription>
          </DialogHeader>
          <div className="p-8 space-y-8">
             <div className="flex justify-between items-center bg-white/[0.02] p-6 rounded-2xl border border-white/5">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Studio Debt</span>
                <span className="text-3xl font-bold text-primary font-headline">₱{subtotal.toLocaleString()}</span>
             </div>
             
             <div className="space-y-3">
                <Label className="text-[10px] font-bold uppercase tracking-[0.3em] text-white ml-1">Amount Tendered</Label>
                <div className="relative">
                  <Banknote className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
                  <Input 
                    type="number" 
                    placeholder="0.00" 
                    className="pl-12 h-16 bg-background border-white/10 text-2xl font-bold text-white rounded-2xl focus:ring-primary/20"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    autoFocus
                  />
                </div>
             </div>

             <div className={cn(
               "p-6 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all duration-500",
               Number(cashTendered) >= subtotal ? "bg-emerald-500/10 border-emerald-500/20" : "bg-destructive/5 border-destructive/10 opacity-30"
             )}>
                <span className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted-foreground">Change Due (Sukli)</span>
                <span className={cn(
                  "text-4xl font-bold font-headline transition-colors",
                  Number(cashTendered) >= subtotal ? "text-emerald-500" : "text-muted-foreground"
                )}>
                  ₱{changeDue.toLocaleString()}
                </span>
             </div>
          </div>
          <DialogFooter className="p-8 pt-0">
            <Button 
              className="w-full h-16 gap-3 font-bold uppercase tracking-[0.2em] text-xs bg-primary text-black rounded-2xl shadow-2xl hover:scale-[1.02] transition-all"
              disabled={!cashTendered || Number(cashTendered) < subtotal}
              onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}
            >
              <CheckCircle2 className="size-5" /> Finalize Cash Transaction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reference Number Dialog */}
      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="sm:max-w-[450px] bg-card border-white/10 shadow-3xl rounded-[2rem] p-0 overflow-hidden">
          <DialogHeader className="p-8 pb-0">
            <DialogTitle className="text-white font-headline uppercase text-xl tracking-tighter">{tempPaymentMethod} Authentication</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic mt-1">Manual network verification required for audit trail.</DialogDescription>
          </DialogHeader>
          <div className="p-8 space-y-8">
             <div className="flex justify-between items-center bg-white/[0.02] p-6 rounded-2xl border border-white/5">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Digital Total</span>
                <span className="text-2xl font-bold text-primary font-headline">₱{subtotal.toLocaleString()}</span>
             </div>
             
             <div className="space-y-3">
                <Label className="text-[10px] font-bold uppercase tracking-[0.3em] text-white ml-1">Network Ref #</Label>
                <div className="relative">
                  <FileText className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
                  <Input 
                    placeholder="Enter Reference Number" 
                    className="pl-12 h-16 bg-background border-white/10 text-lg font-bold text-white rounded-2xl focus:ring-primary/20"
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    autoFocus
                  />
                </div>
                <div className="p-4 bg-primary/5 rounded-xl border border-primary/10 flex items-start gap-3">
                   <Sparkles className="size-4 text-primary shrink-0 mt-0.5" />
                   <p className="text-[9px] text-muted-foreground leading-relaxed uppercase tracking-widest">Always verify successful funds transfer on the studio terminal before finalizing session.</p>
                </div>
             </div>
          </div>
          <DialogFooter className="p-8 pt-0">
            <Button 
              className={cn(
                "w-full h-16 gap-3 font-bold uppercase tracking-[0.2em] text-xs rounded-2xl shadow-2xl transition-all",
                tempPaymentMethod === 'GCash' ? "bg-[#007DFE] text-white" : "bg-emerald-500 text-white"
              )}
              disabled={!refNumber || refNumber.trim().length < 4}
              onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, subtotal, 0, refNumber)}
            >
              <CheckCircle2 className="size-5" /> Authenticate {tempPaymentMethod}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[450px] bg-card border-white/10 rounded-[2rem] p-8 shadow-3xl">
          <DialogHeader>
            <DialogTitle className="text-white font-headline uppercase text-xl tracking-tighter">Inventory Adjustment</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic mt-1">Real-time update for {editingProduct?.name}.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="py-8 space-y-6">
              <div className="space-y-3">
                <Label className="text-white text-[10px] font-bold uppercase tracking-[0.3em]">Selling Price (₱)</Label>
                <Input 
                  type="number" 
                  value={editingProduct.price} 
                  onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})}
                  className="bg-background border-white/10 h-14 rounded-xl text-white font-bold text-lg" 
                />
              </div>
              <div className="space-y-3">
                <Label className="text-white text-[10px] font-bold uppercase tracking-[0.3em]">Original Price (₱)</Label>
                <Input 
                  type="number" 
                  value={editingProduct.compareAtPrice || ''} 
                  onChange={(e) => setEditingProduct({...editingProduct, compareAtPrice: Number(e.target.value)})}
                  placeholder="Optional"
                  className="bg-background border-white/10 h-14 rounded-xl text-white font-bold text-lg" 
                />
              </div>
              <div className="space-y-3">
                <Label className="text-white text-[10px] font-bold uppercase tracking-[0.3em]">Active Stock Level</Label>
                <Input 
                  type="number" 
                  value={editingProduct.stock} 
                  onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})}
                  className="bg-background border-white/10 h-14 rounded-xl text-white font-bold text-lg" 
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdateProduct} className="w-full bg-primary text-black font-bold h-14 rounded-full uppercase tracking-widest text-xs shadow-xl">
              Apply Studio Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
