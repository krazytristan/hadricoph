
"use client";

import React, { useState, useEffect, useMemo } from 'react';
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
  PlusCircle
} from 'lucide-react';
import { Product, CartItem, ProductCategory } from '../types';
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { StaffMember } from '../types';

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
  const [selectedCustomer, setSelectedCustomer] = useState<{id: string, name: string, email: string} | null>(null);
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Auth & Profile Check
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    return user?.email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  // Product Query
  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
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

  const applyDiscount = () => {
    if (discountCode.toUpperCase() === 'HADRI10') {
      const discount = subtotal * 0.1;
      setAppliedDiscount(discount);
      toast({ title: "Discount Applied", description: "10% VIP discount added." });
    } else {
      toast({ variant: "destructive", title: "Invalid Code", description: "Code not active." });
    }
  };

  const handleCheckout = (method: 'Cash' | 'Card') => {
    if (cart.length === 0 || !user) return;

    const transactionId = `TX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const txRef = doc(db, 'salesTransactions', transactionId);

    setDocumentNonBlocking(txRef, {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      customerId: selectedCustomer?.id || null,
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
        customerId: selectedCustomer?.id || null,
      }, { merge: true });

      const productRef = doc(db, 'products', item.id);
      updateDocumentNonBlocking(productRef, {
        stock: Math.max(0, item.stock - item.quantity)
      });
    });

    toast({ title: "Success", description: `Transaction ${transactionId} completed.` });
    setCart([]);
    setSelectedCustomer(null);
    setAppliedDiscount(0);
    setDiscountCode('');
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

  return (
    <Shell>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full items-start">
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-96">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search products..." 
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
                          <div className="size-10 rounded-md overflow-hidden bg-secondary/50">
                            <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-sm text-white">{product.name}</span>
                            <span className="text-[10px] text-primary uppercase font-bold tracking-tighter">{product.category}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-medium uppercase">
                          Size {product.size}
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">₱{product.price.toLocaleString()}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={product.stock <= 0 ? "destructive" : "secondary"} className="font-bold text-[10px]">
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
                    {!isProductsLoading && filteredProducts?.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="h-32 text-center text-muted-foreground italic text-sm">
                          No matching products in this category.
                        </TableCell>
                      </TableRow>
                    )}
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
                        {selectedCustomer.name[0]}
                      </div>
                      <div>
                        <p className="text-xs font-bold leading-none">{selectedCustomer.name}</p>
                        <p className="text-[10px] text-muted-foreground">{selectedCustomer.email}</p>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="size-6" onClick={() => setSelectedCustomer(null)}>
                      <Minus className="size-3" />
                    </Button>
                  </div>
                ) : (
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                    <Input 
                      placeholder="Identify Customer..." 
                      className="pl-9 h-9 text-xs bg-background"
                      readOnly
                      onClick={() => setSelectedCustomer({ id: 'CUST-001', name: 'Juan Dela Cruz', email: 'juan@example.ph' })}
                    />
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
                      <p className="text-xs">Add items from the store inventory</p>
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
                          <p className="text-[10px] text-muted-foreground">₱{item.price} • Size {item.size}</p>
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
                      <div className="h-4 bg-primary/10 rounded animate-pulse w-3/4" />
                    </div>
                  ) : aiSuggestions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {aiSuggestions.map((suggestion, idx) => (
                        <div key={idx} className="px-2 py-1 bg-background border border-primary/30 rounded-md text-[10px] font-medium text-foreground flex items-center gap-1.5 shadow-sm">
                          <Tag className="size-3 text-primary" />
                          {suggestion}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10px] text-muted-foreground italic">Add items for AI cross-sell ideas.</p>
                  )}
                </div>
              )}

              {cart.length > 0 && (
                <div className="px-4 py-3 bg-background border-b border-border/50 flex gap-2">
                  <div className="relative flex-1">
                    <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                    <Input 
                      placeholder="Promo Code" 
                      className="pl-9 h-9 text-xs bg-secondary/20" 
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                    />
                  </div>
                  <Button variant="secondary" size="sm" className="h-9 px-4 font-bold" onClick={applyDiscount}>Apply</Button>
                </div>
              )}

              <div className="p-6 bg-secondary/10">
                <div className="space-y-2 mb-6">
                  <div className="flex justify-between text-sm text-muted-foreground"><span>Subtotal</span><span>₱{subtotal.toLocaleString()}</span></div>
                  {appliedDiscount > 0 && (
                    <div className="flex justify-between text-sm font-bold text-primary"><span>Promo Discount</span><span>- ₱{appliedDiscount.toLocaleString()}</span></div>
                  )}
                  <Separator className="my-2 border-primary/20" />
                  <div className="flex justify-between text-lg font-bold"><span>Total Due</span><span className="text-primary">₱{total.toLocaleString()}</span></div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Button className="h-12 gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold" disabled={cart.length === 0} onClick={() => handleCheckout('Cash')}><Banknote className="size-4" />Cash</Button>
                  <Button variant="outline" className="h-12 gap-2 border-primary/50 text-primary hover:bg-primary/10 font-bold" disabled={cart.length === 0} onClick={() => handleCheckout('Card')}><CreditCard className="size-4" />Other</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Product Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[450px] bg-card border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">Edit Product</DialogTitle>
            <DialogDescription className="text-muted-foreground">Modify inventory details for {editingProduct?.name}.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-name" className="text-white">Product Name</Label>
                <Input 
                  id="edit-name" 
                  value={editingProduct.name} 
                  onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})}
                  className="bg-background border-white/10"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-category" className="text-white">Category</Label>
                  <Select 
                    value={editingProduct.category} 
                    onValueChange={(val: ProductCategory) => setEditingProduct({...editingProduct, category: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card">
                      {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-size" className="text-white">Size</Label>
                  <Input 
                    id="edit-size" 
                    value={editingProduct.size} 
                    onChange={(e) => setEditingProduct({...editingProduct, size: e.target.value})}
                    className="bg-background border-white/10"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-price" className="text-white">Price (₱)</Label>
                  <Input 
                    id="edit-price" 
                    type="number"
                    value={editingProduct.price} 
                    onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})}
                    className="bg-background border-white/10"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-stock" className="text-white">Stock</Label>
                  <Input 
                    id="edit-stock" 
                    type="number"
                    value={editingProduct.stock} 
                    onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})}
                    className="bg-background border-white/10"
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdateProduct} className="bg-primary text-black font-bold">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
