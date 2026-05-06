"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  Banknote, 
  Tag, 
  ShoppingCart, 
  Sparkles, 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  Ticket,
  Edit2,
  PlusCircle,
  Hash,
  Palette,
  Upload,
  ImageIcon,
  UserCircle,
  Check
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
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Auth & Profile Check
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const isAuthorizedStaff = !!staffProfile || user?.email?.toLowerCase() === 'admin@hadrico.ph';

  // Data Queries - Strictly guard with isAuthorizedStaff to prevent permission errors
  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const customersQuery = useMemoFirebase(() => {
    // CRITICAL: Block query execution until staff identity is verified
    if (!user || isProfileLoading || !isAuthorizedStaff) return null;
    return collection(db, 'customers');
  }, [db, user, isProfileLoading, isAuthorizedStaff]);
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
  const total = subtotal - appliedDiscount;

  // AI Suggestions Effect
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

  const handleCheckout = (method: 'Cash' | 'Card') => {
    if (cart.length === 0 || !user) return;

    const transactionId = `TX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const txRef = doc(db, 'salesTransactions', transactionId);

    // CRITICAL: customerId must match token email for security rule filtered list
    const customerIdentity = selectedCustomer?.email.toLowerCase().trim() || null;

    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      customerId: customerIdentity,
      subtotalAmount: subtotal,
      discountAmount: appliedDiscount,
      totalAmount: total,
      paymentType: method,
      status: 'Completed'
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
        customerId: customerIdentity,
      }, { merge: true });

      const productRef = doc(db, 'products', item.id);
      updateDocumentNonBlocking(productRef, {
        stock: Math.max(0, item.stock - item.quantity)
      });
    });

    toast({ title: "Transaction Completed", description: `Reference: ${transactionId}` });
    setCart([]);
    setSelectedCustomer(null);
    setAppliedDiscount(0);
    setCustomerSearch('');
  };

  const handleUpdateProduct = () => {
    if (!editingProduct) return;
    const prodRef = doc(db, 'products', editingProduct.id);
    updateDocumentNonBlocking(prodRef, {
      ...editingProduct,
      price: Number(editingProduct.price),
      stock: Number(editingProduct.stock)
    });
    toast({ title: "Product Updated", description: `${editingProduct.name} saved.` });
    setEditingProduct(null);
  };

  const handleDeleteProduct = (id: string) => {
    if (!isAdmin) return;
    const prodRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(prodRef);
    toast({ title: "Deleted", description: "Product removed from database." });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    if (file.size > 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Select an image smaller than 1MB." });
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
                placeholder="Search products or SKU..." 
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
                  <p className="text-muted-foreground font-medium">Syncing inventory...</p>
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
                <h2 className="font-headline font-bold">POS Terminal</h2>
              </div>
              <Badge variant="secondary" className="bg-black/20 text-white border-none">{cart.length} items</Badge>
            </div>
            
            <CardContent className="p-0">
              <div className="p-4 bg-secondary/20 border-b border-border/50">
                {selectedCustomer ? (
                  <div className="flex items-center justify-between bg-background p-2 rounded-lg border border-primary/20 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs uppercase">
                        {selectedCustomer.firstName[0]}
                      </div>
                      <div>
                        <p className="text-xs font-bold leading-none">{selectedCustomer.firstName} {selectedCustomer.lastName}</p>
                        <p className="text-[10px] text-muted-foreground">{selectedCustomer.email}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="size-6" onClick={() => setSelectedCustomer(null)}>
                      <PlusCircle className="size-3 rotate-45 text-destructive" />
                    </Button>
                  </div>
                ) : (
                  <div className="relative group">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                    <Input 
                      placeholder="Identify Society Member..." 
                      className="pl-9 h-9 text-xs bg-background"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                    />
                    {customerSearch && (
                      <Card className="absolute z-50 w-full bg-popover border-white/10 shadow-2xl overflow-hidden mt-1">
                        <ScrollArea className="max-h-[200px]">
                          {filteredCustomers?.length ? filteredCustomers.map(c => (
                            <button 
                              key={c.id} 
                              className="w-full p-3 text-left hover:bg-white/5 transition-colors flex items-center justify-between group"
                              onClick={() => {
                                setSelectedCustomer(c);
                                setCustomerSearch('');
                              }}
                            >
                              <div className="flex items-center gap-3">
                                <UserCircle className="size-5 text-primary opacity-50" />
                                <div className="flex flex-col text-left">
                                  <span className="text-xs font-bold text-white">{c.firstName} {c.lastName}</span>
                                  <span className="text-[10px] text-muted-foreground">{c.email}</span>
                                </div>
                              </div>
                              <Check className="size-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          )) : (
                            <div className="p-4 text-center text-xs text-muted-foreground italic">No members found</div>
                          )}
                        </ScrollArea>
                      </Card>
                    )}
                  </div>
                )}
              </div>

              <ScrollArea className="h-[300px]">
                {cart.length === 0 ? (
                  <div className="p-12 text-center flex flex-col items-center gap-4 text-muted-foreground">
                    <div className="size-16 rounded-full bg-secondary flex items-center justify-center">
                      <ShoppingBag className="size-8" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Cart is empty</p>
                      <p className="text-xs">Add items from inventory</p>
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
                            <h4 className="text-sm font-semibold truncate leading-tight">{item.name}</h4>
                            <button onClick={() => removeFromCart(item.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                          <p className="text-[10px] text-muted-foreground">₱{item.price} • {item.size}</p>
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
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">Upsell Suggestions</h3>
                  </div>
                  {isAiLoading ? (
                    <div className="space-y-2">
                      <div className="h-4 bg-primary/10 rounded animate-pulse w-full" />
                    </div>
                  ) : aiSuggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {aiSuggestions.map((suggestion, idx) => (
                        <div key={idx} className="px-2 py-1 bg-background border border-primary/30 rounded-md text-[10px] font-medium text-foreground flex items-center gap-1.5">
                          <Tag className="size-3 text-primary" />
                          {suggestion}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-muted-foreground italic">Add items for AI ideas.</p>
                  )}
                </div>
              )}

              <div className="p-6 bg-secondary/10">
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between text-sm text-muted-foreground"><span>Subtotal</span><span>₱{subtotal.toLocaleString()}</span></div>
                  <div className="flex justify-between text-lg font-bold"><span>Total Due</span><span className="text-primary">₱{total.toLocaleString()}</span></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Button className="h-12 gap-2 font-bold" disabled={cart.length === 0} onClick={() => handleCheckout('Cash')}><Banknote className="size-4" />Cash</Button>
                  <Button variant="outline" className="h-12 gap-2 font-bold border-primary/50 text-primary" disabled={cart.length === 0} onClick={() => handleCheckout('Card')}><CreditCard className="size-4" />Other</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[650px] bg-card border-white/10 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">Edit Product Details</DialogTitle>
            <DialogDescription className="text-muted-foreground">Modify core inventory and visual data.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-name" className="text-white">Product Name</Label>
                  <Input 
                    id="edit-name" 
                    value={editingProduct.name} 
                    onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})}
                    className="bg-background border-white/10"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-sku" className="text-white">SKU Number</Label>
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
                    <Label htmlFor="edit-category" className="text-white">Category</Label>
                    <Select value={editingProduct.category} onValueChange={(val: ProductCategory) => setEditingProduct({...editingProduct, category: val})}>
                      <SelectTrigger className="bg-background border-white/10"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card">
                        {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-size" className="text-white">Size</Label>
                    <Select value={editingProduct.size} onValueChange={(val) => setEditingProduct({...editingProduct, size: val})}>
                      <SelectTrigger className="bg-background border-white/10"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-card">
                        {SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-color" className="text-white">Color</Label>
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
                    <Label htmlFor="edit-price" className="text-white">Price (₱)</Label>
                    <Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-stock" className="text-white">Stock</Label>
                    <Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label className="text-white">Product Image</Label>
                  <Input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileChange} />
                  <Button variant="outline" className="w-full border-white/10 bg-background gap-2" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="size-4" /> Change Photo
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
                  <Label htmlFor="edit-desc" className="text-white">Description</Label>
                  <Textarea 
                    id="edit-desc" 
                    value={editingProduct.description || ''} 
                    onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})}
                    className="bg-background border-white/10 min-h-[100px]"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdateProduct} className="bg-primary text-black font-bold w-full h-11">Save Product Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}