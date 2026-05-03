
"use client";

import React, { useState, useEffect } from 'react';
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
  Ticket
} from 'lucide-react';
import { Product, CartItem, ProductCategory } from '../types';
import { useToast } from '@/hooks/use-toast';
import { getUpsellSuggestions } from '@/ai/flows/ai-upsell-suggestions';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function DashboardPage() {
  const db = useFirestore();
  const { user } = useUser();
  
  // Guard the query with authentication state to prevent "auth: null" errors
  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<{id: string, name: string, email: string} | null>(null);
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  const { toast } = useToast();

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  const addToCart = (product: Product) => {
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
      toast({ title: "Discount Applied", description: "10% VIP discount added to transaction." });
    } else {
      toast({ variant: "destructive", title: "Invalid Code", description: "This discount code is not active." });
    }
  };

  const handleCheckout = (method: 'Cash' | 'Card') => {
    if (cart.length === 0 || !user) return;

    const transactionId = `TX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    const txRef = doc(db, 'salesTransactions', transactionId);

    const transactionData = {
      id: transactionId,
      transactionDateTime: new Date().toISOString(),
      staffMemberId: user.email || user.uid,
      customerId: selectedCustomer?.id || null,
      subtotalAmount: subtotal,
      discountAmount: appliedDiscount,
      totalAmount: total,
      paymentType: method,
      status: 'Completed'
    };

    setDocumentNonBlocking(txRef, transactionData, { merge: true });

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

    toast({
      title: "Transaction Successful",
      description: `Order ${transactionId} total ₱${total.toLocaleString()} paid via ${method}.`,
    });

    setCart([]);
    setSelectedCustomer(null);
    setAppliedDiscount(0);
    setDiscountCode('');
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
            <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
              <Button 
                variant={activeCategory === 'All' ? 'default' : 'secondary'} 
                size="sm"
                onClick={() => setActiveCategory('All')}
                className="rounded-full"
              >
                All
              </Button>
              {CATEGORIES.map(cat => (
                <Button 
                  key={cat}
                  variant={activeCategory === cat ? 'default' : 'secondary'} 
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full whitespace-nowrap"
                >
                  {cat}
                </Button>
              ))}
            </div>
          </div>

          {isProductsLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <Loader2 className="size-10 animate-spin text-primary" />
              <p className="text-muted-foreground font-medium">Loading store inventory...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProducts?.map(product => (
                <Card 
                  key={product.id} 
                  className="group overflow-hidden border-none shadow-sm hover:shadow-md transition-all cursor-pointer bg-card"
                  onClick={() => product.stock > 0 && addToCart(product)}
                >
                  <div className="aspect-square relative overflow-hidden bg-secondary/50">
                    <img 
                      src={product.imageUrl} 
                      alt={product.name}
                      className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <Button size="icon" className="rounded-full opacity-0 group-hover:opacity-100 transition-opacity" disabled={product.stock === 0}>
                        <Plus className="size-5" />
                      </Button>
                    </div>
                    {product.stock === 0 && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Badge variant="destructive" className="uppercase tracking-widest font-bold">Out of Stock</Badge>
                      </div>
                    )}
                    <Badge className="absolute top-2 right-2 bg-primary text-primary-foreground font-bold">₱{product.price}</Badge>
                  </div>
                  <CardContent className="p-3">
                    <p className="text-[10px] text-primary font-bold uppercase tracking-tighter mb-1">{product.category}</p>
                    <h3 className="font-semibold text-sm line-clamp-1 leading-tight text-foreground">{product.name}</h3>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] font-bold text-muted-foreground">SIZE {product.size}</span>
                      <span className={`text-[10px] font-bold ${product.stock < 10 ? 'text-destructive' : 'text-primary'}`}>
                        {product.stock} IN STOCK
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {!isProductsLoading && filteredProducts?.length === 0 && (
                <div className="col-span-full py-12 text-center text-muted-foreground">
                  No products found in this category.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4 sticky top-8 h-fit">
          <Card className="border-none shadow-xl bg-card overflow-hidden">
            <div className="p-4 bg-primary text-primary-foreground flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="size-5" />
                <h2 className="font-headline font-bold">Checkout</h2>
              </div>
              <Badge variant="secondary" className="bg-black/20 text-white border-none">{cart.length} items</Badge>
            </div>
            
            <CardContent className="p-0">
              <div className="p-4 bg-secondary/20 border-b border-border/50">
                {selectedCustomer ? (
                  <div className="flex items-center justify-between bg-background p-2 rounded-lg border border-primary/20 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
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
                      placeholder="Find customer..." 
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
                      <p className="text-xs">Add items from the store to begin</p>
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
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">Stylist Suggestions</h3>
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
                    <p className="text-[10px] text-muted-foreground italic">Add items for AI suggestions.</p>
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
    </Shell>
  );
}
