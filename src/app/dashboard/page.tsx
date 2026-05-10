
"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Hash,
  Palette,
  Upload,
  ImageIcon,
  Smartphone,
  CheckCircle2,
  CreditCard,
  FileText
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];
const SIZES = ['Small', 'Medium', 'Large', 'XL', '2XL', '3XL', '4XL'];

export default function DashboardPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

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

    // HD + 8 digits format
    const randomDigits = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
    const transactionId = `HD${randomDigits}`;
    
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

    toast({ title: "Authorized", description: `Transaction Reference: ${transactionId} via ${method}` });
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

  const handleUpdateProduct = () => {
    if (!editingProduct) return;
    const prodRef = doc(db, 'products', editingProduct.id);
    updateDocumentNonBlocking(prodRef, {
      ...editingProduct,
      price: Number(editingProduct.price),
      stock: Number(editingProduct.stock)
    });
    toast({ title: "Updated", description: `${editingProduct.name} saved.` });
    setEditingProduct(null);
  };

  const handleDeleteProduct = (id: string) => {
    if (!isAdmin) return;
    const prodRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(prodRef);
    toast({ title: "Deleted", description: "Record removed." });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    if (file.size > 1024 * 1024) {
      toast({ variant: "destructive", title: "Limit Reached", description: "Select an image smaller than 1MB." });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setEditingProduct({ ...editingProduct, imageUrl: reader.result as string });
    };
    reader.readAsDataURL(file);
  };

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full items-start">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search studio inventory..." 
                className="pl-10 bg-card border-none shadow-sm h-11"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'secondary'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className="rounded-full h-8"
              >
                All
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'secondary'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full h-8 whitespace-nowrap"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          <Card className="border-none bg-card shadow-sm overflow-hidden">
            <CardContent className="p-0">
              {isProductsLoading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-4">
                  <Loader2 className="size-10 animate-spin text-primary" />
                  <p className="text-muted-foreground font-medium uppercase text-[10px] tracking-widest">Syncing Stock...</p>
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-white/5">
                    <TableRow className="border-white/5">
                      <TableHead className="w-16">Item</TableHead>
                      <TableHead>Product Name</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead className="text-right">Price</TableHead>
                      <TableHead className="text-center">Stock</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts?.map(product => (
                      <TableRow key={product.id} className="border-white/5 hover:bg-white/[0.02]">
                        <TableCell>
                          <div className="size-10 rounded-md overflow-hidden bg-secondary/50 border border-white/5">
                            <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-sm text-white truncate max-w-[150px]">{product.name}</span>
                            <span className="text-[10px] text-primary uppercase font-bold tracking-tighter">{product.category}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[10px] font-mono font-bold text-muted-foreground">{product.sku || '---'}</TableCell>
                        <TableCell className="text-xs text-muted-foreground font-medium uppercase">
                          {product.size} {product.color ? `• ${product.color}` : ''}
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">₱{product.price.toLocaleString()}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={product.stock <= 5 ? "destructive" : "secondary"} className="font-bold text-[10px]">
                            {product.stock <= 0 ? "OUT" : product.stock}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              className="size-8 text-emerald-500 hover:bg-emerald-500/10"
                              disabled={product.stock <= 0}
                              onClick={() => addToCart(product)}
                            >
                              <PlusCircle className="size-4" />
                            </Button>
                            {isAdmin && (
                              <>
                                <Button size="icon" variant="ghost" className="size-8 text-primary hover:bg-primary/10" onClick={() => setEditingProduct(product)}>
                                  <Edit2 className="size-4" />
                                </Button>
                                <Button size="icon" variant="ghost" className="size-8 text-destructive hover:bg-destructive/10" onClick={() => handleDeleteProduct(product.id)}>
                                  <Trash2 className="size-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4 sticky top-8 h-fit">
          <Card className="border-none shadow-xl bg-card overflow-hidden">
            <div className="p-4 bg-primary text-primary-foreground flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="size-5" />
                <h2 className="font-headline font-bold uppercase tracking-widest text-xs">Checkout Terminal</h2>
              </div>
              <Badge variant="secondary" className="bg-black/20 text-white border-none">{cart.length} items</Badge>
            </div>
            
            <CardContent className="p-0">
              <ScrollArea className="h-[400px]">
                {cart.length === 0 ? (
                  <div className="p-12 text-center flex flex-col items-center gap-4 text-muted-foreground">
                    <div className="size-16 rounded-full bg-secondary flex items-center justify-center">
                      <ShoppingBag className="size-8" />
                    </div>
                    <div>
                      <p className="font-bold text-[10px] uppercase tracking-widest">Ready for Session</p>
                      <p className="text-[10px] opacity-40">Select apparel to begin</p>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-border/50">
                    {cart.map(item => (
                      <div key={item.id} className="p-4 flex gap-3">
                        <div className="size-16 rounded-md overflow-hidden bg-secondary/50 shrink-0">
                          <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="text-sm font-semibold truncate leading-tight uppercase">{item.name}</h4>
                            <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                          <p className="text-[10px] text-muted-foreground font-bold">₱{item.price} • {item.size}</p>
                          <div className="flex items-center justify-between mt-1">
                            <div className="flex items-center gap-1">
                              <Button variant="outline" size="icon" className="size-6" onClick={() => updateQuantity(item.id, -1)}><Minus className="size-3" /></Button>
                              <span className="text-sm font-bold w-6 text-center">{item.quantity}</span>
                              <Button variant="outline" size="icon" className="size-6" onClick={() => updateQuantity(item.id, 1)}><Plus className="size-3" /></Button>
                            </div>
                            <span className="text-sm font-bold text-primary">₱{(item.price * item.quantity).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              {cart.length > 0 && (
                <div className="p-4 bg-primary/5 border-y border-primary/20">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="size-4 text-primary animate-pulse" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">Luxe Suggestions</h3>
                  </div>
                  {isAiLoading ? (
                    <div className="space-y-2">
                      <div className="h-4 bg-primary/10 rounded animate-pulse w-full" />
                    </div>
                  ) : aiSuggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {aiSuggestions.map((suggestion, idx) => (
                        <div key={idx} className="px-2 py-1 bg-background border border-primary/30 rounded-md text-[10px] font-bold text-foreground flex items-center gap-1.5">
                          <Tag className="size-3 text-primary" />
                          {suggestion}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-muted-foreground italic font-bold">Awaiting cart details...</p>
                  )}
                </div>
              )}

              <div className="p-6 bg-secondary/10">
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between text-lg font-bold"><span>Total Due</span><span className="text-primary">₱{subtotal.toLocaleString()}</span></div>
                </div>
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Button 
                      className="h-12 gap-2 font-bold uppercase tracking-widest text-[10px]" 
                      disabled={cart.length === 0} 
                      onClick={() => setShowCashDialog(true)}
                    >
                      <Banknote className="size-4" /> Cash
                    </Button>
                    <Button 
                      className="h-12 gap-2 font-bold bg-[#007DFE] hover:bg-[#006bd9] text-white uppercase tracking-widest text-[10px]" 
                      disabled={cart.length === 0} 
                      onClick={() => triggerRefDialog('GCash')}
                    >
                      <Smartphone className="size-4" /> GCash
                    </Button>
                  </div>
                  <Button 
                    variant="outline" 
                    className="h-12 gap-2 font-bold border-primary/50 text-primary w-full uppercase tracking-widest text-[10px]" 
                    disabled={cart.length === 0} 
                    onClick={() => triggerRefDialog('Maya')}
                  >
                    <CreditCard className="size-4" /> Maya
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cash Change Dialog */}
      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="sm:max-w-[400px] bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white font-headline uppercase">Cash Payment Calculation</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic">Enter the amount received to calculate the change.</DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-6">
             <div className="flex justify-between items-center bg-white/5 p-4 rounded-xl border border-white/5">
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total Due</span>
                <span className="text-2xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
             </div>
             
             <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-white">Amount Tendered (Received)</Label>
                <div className="relative">
                  <Banknote className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    type="number" 
                    placeholder="0.00" 
                    className="pl-10 h-14 bg-background border-white/10 text-xl font-bold text-white focus:ring-1 focus:ring-primary/50"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    autoFocus
                  />
                </div>
             </div>

             <div className={cn(
               "p-4 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all",
               Number(cashTendered) >= subtotal ? "bg-emerald-500/10 border-emerald-500/20" : "bg-destructive/5 border-destructive/10 opacity-50"
             )}>
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Change Due (Sukli)</span>
                <span className={cn(
                  "text-3xl font-bold font-headline",
                  Number(cashTendered) >= subtotal ? "text-emerald-500" : "text-muted-foreground"
                )}>
                  ₱{changeDue.toLocaleString()}
                </span>
             </div>
          </div>
          <DialogFooter>
            <Button 
              className="w-full h-12 gap-2 font-bold uppercase tracking-widest text-[10px] bg-primary text-black"
              disabled={!cashTendered || Number(cashTendered) < subtotal}
              onClick={() => handleCheckout('Cash', Number(cashTendered), changeDue)}
            >
              <CheckCircle2 className="size-4" /> Finalize Cash Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reference Number Dialog (GCash / Maya) */}
      <Dialog open={showRefDialog} onOpenChange={setShowRefDialog}>
        <DialogContent className="sm:max-w-[400px] bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white font-headline uppercase">{tempPaymentMethod} Authentication</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic">Enter the network reference number before proceeding.</DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-6">
             <div className="flex justify-between items-center bg-white/5 p-4 rounded-xl border border-white/5">
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total Due</span>
                <span className="text-xl font-bold text-primary">₱{subtotal.toLocaleString()}</span>
             </div>
             
             <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-[0.2em] text-white">Reference Number (Ref #)</Label>
                <div className="relative">
                  <FileText className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    placeholder="Enter Reference Number" 
                    className="pl-10 h-14 bg-background border-white/10 text-lg font-bold text-white focus:ring-1 focus:ring-primary/50"
                    value={refNumber}
                    onChange={(e) => setRefNumber(e.target.value)}
                    autoFocus
                  />
                </div>
                <p className="text-[9px] text-muted-foreground italic">Verification is required for digital channel audits.</p>
             </div>
          </div>
          <DialogFooter>
            <Button 
              className="w-full h-12 gap-2 font-bold uppercase tracking-widest text-[10px] bg-primary text-black"
              disabled={!refNumber || refNumber.trim().length < 4}
              onClick={() => tempPaymentMethod && handleCheckout(tempPaymentMethod, subtotal, 0, refNumber)}
            >
              <CheckCircle2 className="size-4" /> Proceed with {tempPaymentMethod}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Product Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[650px] bg-card border-white/10 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white uppercase font-headline">Update Studio Piece</DialogTitle>
            <DialogDescription className="text-muted-foreground italic">Modify core inventory and visual details.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-name" className="text-white text-[10px] font-bold uppercase tracking-widest">Product Name</Label>
                  <Input 
                    id="edit-name" 
                    value={editingProduct.name} 
                    onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})}
                    className="bg-background border-white/10"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-sku" className="text-white text-[10px] font-bold uppercase tracking-widest">SKU ID</Label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                    <Input 
                      id="edit-sku" 
                      value={editingProduct.sku || ''} 
                      onChange={(e) => setEditingProduct({...editingProduct, sku: e.target.value})}
                      className="bg-background border-white/10 pl-9"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-category" className="text-white text-[10px] font-bold uppercase tracking-widest">Category</Label>
                    <Select value={editingProduct.category} onValueChange={(val: ProductCategory) => setEditingProduct({...editingProduct, category: val})}>
                      <SelectTrigger className="bg-background border-white/10"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card">
                        {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-size" className="text-white text-[10px] font-bold uppercase tracking-widest">Size</Label>
                    <Select value={editingProduct.size} onValueChange={(val) => setEditingProduct({...editingProduct, size: val})}>
                      <SelectTrigger className="bg-background border-white/10"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card">
                        {SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-color" className="text-white text-[10px] font-bold uppercase tracking-widest">Color</Label>
                  <div className="relative">
                    <Palette className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                    <Input 
                      id="edit-color" 
                      value={editingProduct.color || ''} 
                      onChange={(e) => setEditingProduct({...editingProduct, color: e.target.value})}
                      className="bg-background border-white/10 pl-9"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-price" className="text-white text-[10px] font-bold uppercase tracking-widest">Price (₱)</Label>
                    <Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-stock" className="text-white text-[10px] font-bold uppercase tracking-widest">Stock</Label>
                    <Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Visual Piece</Label>
                  <Input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                  <Button variant="outline" className="w-full border-white/10 bg-background gap-2 uppercase text-[10px] font-bold" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="size-4" /> Replace Image
                  </Button>
                </div>
                <div className="aspect-square w-full rounded-lg border border-white/10 bg-secondary/20 flex items-center justify-center overflow-hidden relative">
                  {editingProduct.imageUrl ? (
                    <img src={editingProduct.imageUrl} alt="Preview" className="object-cover w-full h-full" />
                  ) : (
                    <ImageIcon className="size-8 opacity-20" />
                  )}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-desc" className="text-white text-[10px] font-bold uppercase tracking-widest">Description</Label>
                  <Textarea 
                    id="edit-desc" 
                    value={editingProduct.description || ''} 
                    onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})}
                    className="bg-background border-white/10 min-h-[100px] text-xs"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdateProduct} className="bg-primary text-black font-bold w-full h-11 uppercase tracking-widest text-[10px]">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
