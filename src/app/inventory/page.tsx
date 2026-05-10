"use client";

import React, { useState, useRef, useMemo } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter,
  DialogDescription
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Plus, 
  Edit, 
  Trash2, 
  Search, 
  Download, 
  Loader2, 
  Database, 
  ImageIcon, 
  Upload, 
  Star, 
  StarOff,
  ChevronDown,
  Tag
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Product, ProductCategory, StaffMember } from '../types';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { INITIAL_PRODUCTS } from '../lib/mock-store';
import { cn } from '@/lib/utils';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];
const SIZES = ['Small', 'Medium', 'Large', 'XL', '2XL', '3XL', '4XL'];

export default function InventoryPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Tops' as ProductCategory,
    size: 'Medium',
    color: '',
    description: '',
    price: '',
    compareAtPrice: '',
    stock: '',
    imageUrl: '',
    featured: false
  });

  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  
  const { data: products, isLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = products?.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.sku?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Image must be under 1MB." });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      if (isEdit && editingProduct) {
        setEditingProduct({ ...editingProduct, imageUrl: base64String });
      } else {
        setFormData({ ...formData, imageUrl: base64String });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddProduct = (productData?: any) => {
    const data = productData || {
      ...formData,
      price: Number(formData.price),
      compareAtPrice: formData.compareAtPrice ? Number(formData.compareAtPrice) : null,
      stock: Number(formData.stock),
      createdAt: new Date().toISOString()
    };
    if (!data.name || !data.price) {
      toast({ variant: "destructive", title: "Missing Info", description: "Please fill in product details." });
      return;
    }
    const colRef = collection(db, 'products');
    addDocumentNonBlocking(colRef, data);
    if (!productData) {
      toast({ title: "Product Added", description: `${formData.name} is now in inventory.` });
      setIsAdding(false);
      setFormData({ name: '', sku: '', category: 'Tops', size: 'Medium', color: '', description: '', price: '', compareAtPrice: '', stock: '', imageUrl: '', featured: false });
    }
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
    toast({ title: "Product Updated", description: `${editingProduct.name} saved.` });
    setEditingProduct(null);
  };

  const toggleFeatured = (product: Product) => {
    if (!isAdmin) return;
    const prodRef = doc(db, 'products', product.id);
    updateDocumentNonBlocking(prodRef, { featured: !product.featured });
    toast({ 
      title: product.featured ? "Removed from Showcase" : "Added to Showcase", 
      description: `${product.name} featured status updated.` 
    });
  };

  const seedStore = () => {
    INITIAL_PRODUCTS.forEach(p => handleAddProduct(p));
    toast({ title: "Database Seeded", description: "Initial HadriCo inventory uploaded." });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Permanently remove this piece from studio records?')) return;
    const docRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Product Removed", description: "Item deleted from inventory." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Inventory Management</h1>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground opacity-60">Studio Stock & Public Collections</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (products?.length === 0 || !products) && (
              <Button variant="outline" className="gap-2 border-primary/50 text-primary uppercase text-[9px] font-bold h-10 px-4 rounded-full" onClick={seedStore}>
                <Database className="size-3.5" />
                Seed Store
              </Button>
            )}
            <Button variant="outline" className="gap-2 text-[9px] font-bold uppercase border-white/10 h-10 px-4 rounded-full">
              <Download className="size-3.5" />
              Export
            </Button>
            {isAdmin && (
              <Dialog open={isAdding} onOpenChange={setIsAdding}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-primary text-black font-bold uppercase text-[9px] tracking-widest px-6 h-10 rounded-full shadow-lg">
                    <Plus className="size-4" />
                    New Product
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[750px] bg-card border-white/10 max-h-[95vh] overflow-y-auto scrollbar-hide rounded-[2rem] p-0 overflow-hidden shadow-3xl">
                  <DialogHeader className="p-8 pb-0">
                    <DialogTitle className="text-white font-headline uppercase text-xl">Add Studio Piece</DialogTitle>
                    <DialogDescription className="text-muted-foreground text-xs italic">Establish a new item in your live boutique inventory.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8">
                    <div className="space-y-5">
                      <div className="space-y-2">
                        <Label htmlFor="name" className="text-white text-[10px] font-bold uppercase tracking-widest">Product Name</Label>
                        <Input id="name" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sku" className="text-white text-[10px] font-bold uppercase tracking-widest">SKU Identifier</Label>
                        <Input id="sku" value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" placeholder="e.g. HC-T-001" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Category</Label>
                          <Select value={formData.category} onValueChange={(val: ProductCategory) => setFormData({...formData, category: val})}>
                            <SelectTrigger className="bg-background border-white/10 text-white h-12 rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-card border-white/10">{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Size</Label>
                          <Select value={formData.size} onValueChange={(val: string) => setFormData({...formData, size: val})}>
                            <SelectTrigger className="bg-background border-white/10 text-white h-12 rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-card border-white/10">{SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Selling Price (₱)</Label>
                          <Input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Original Price (₱)</Label>
                          <Input type="number" placeholder="Optional" value={formData.compareAtPrice} onChange={(e) => setFormData({...formData, compareAtPrice: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="color" className="text-white text-[10px] font-bold uppercase tracking-widest">Color Variant</Label>
                          <Input id="color" value={formData.color} onChange={(e) => setFormData({...formData, color: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" placeholder="Midnight Black" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Stock Level</Label>
                          <Input type="number" value={formData.stock} onChange={(e) => setFormData({...formData, stock: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-4 rounded-xl border border-primary/20 bg-primary/5">
                        <input 
                          type="checkbox" 
                          id="featured-check"
                          checked={formData.featured}
                          onChange={(e) => setFormData({...formData, featured: e.target.checked})}
                          className="size-4 accent-primary"
                        />
                        <Label htmlFor="featured-check" className="text-[10px] font-bold uppercase text-primary tracking-widest leading-none">Add to Signature Showcase</Label>
                      </div>
                    </div>
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Product Image</Label>
                        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e)} />
                        <Button variant="outline" className="w-full h-12 border-white/10 bg-background hover:bg-white/5 gap-2 rounded-xl text-[10px] font-bold uppercase tracking-widest" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" />{formData.imageUrl ? 'Replace Selection' : 'Upload Image'}</Button>
                      </div>
                      <div className="aspect-square w-full rounded-2xl border border-white/5 bg-secondary/20 flex flex-col items-center justify-center overflow-hidden shadow-inner">
                        {formData.imageUrl ? <img src={formData.imageUrl} className="object-cover w-full h-full" alt="Preview" /> : <ImageIcon className="size-10 opacity-10" />}
                      </div>
                      <div className="space-y-2">
                        <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Studio Description</Label>
                        <Textarea 
                          value={formData.description} 
                          onChange={(e) => setFormData({...formData, description: e.target.value})} 
                          className="bg-background border-white/10 min-h-[140px] rounded-xl text-xs italic p-4 text-white" 
                          placeholder="Describe the fit and artisanal quality..."
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter className="p-8 pt-0"><Button onClick={() => handleAddProduct()} className="bg-primary text-black font-bold w-full h-14 rounded-full uppercase tracking-[0.2em] text-xs shadow-xl">Publish to Studio Registry</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card className="border-white/5 bg-card/50 backdrop-blur-xl shadow-2xl rounded-[2rem] overflow-hidden">
          <CardHeader className="p-6 md:p-8 flex flex-col md:flex-row items-center justify-between bg-white/[0.02] border-b border-white/5 gap-6">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search inventory ledger..." className="pl-11 h-11 bg-background border-white/10 text-white rounded-full text-xs" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
               <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hidden sm:inline">Active Filter:</span>
               <Badge variant="secondary" className="bg-white/5 text-white border-white/10 uppercase text-[9px] font-bold h-7 px-4 rounded-full">All Pieces <ChevronDown className="size-3 ml-2 opacity-40" /></Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 gap-4"><Loader2 className="size-10 animate-spin text-primary" /><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground opacity-60">Syncing Database...</p></div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-white/[0.03]">
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="w-[100px] text-muted-foreground font-bold uppercase text-[9px] tracking-widest px-8 py-5">Image</TableHead>
                      <TableHead className="text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Identity</TableHead>
                      <TableHead className="text-muted-foreground font-bold uppercase text-[9px] tracking-widest hidden lg:table-cell">Details</TableHead>
                      <TableHead className="text-muted-foreground font-bold uppercase text-[9px] tracking-widest text-center">Showcase</TableHead>
                      <TableHead className="text-right text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Price</TableHead>
                      <TableHead className="text-center text-muted-foreground font-bold uppercase text-[9px] tracking-widest">Stock</TableHead>
                      {isAdmin && <TableHead className="text-right text-muted-foreground font-bold uppercase text-[9px] tracking-widest px-8">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProducts?.map((product) => {
                      const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                      return (
                        <TableRow key={product.id} className="border-white/5 hover:bg-white/[0.01] group transition-colors">
                          <TableCell className="px-8">
                            <div className="size-14 rounded-xl bg-secondary overflow-hidden border border-white/5 shadow-lg relative flex items-center justify-center">
                              {product.imageUrl ? (
                                <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-500" />
                              ) : (
                                <ImageIcon className="size-6 text-white/10" />
                              )}
                              {hasDiscount && (
                                <div className="absolute top-0 right-0 bg-red-600 text-white text-[7px] font-bold uppercase px-1 rounded-bl-md">Sale</div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="font-bold text-white">
                            <div className="flex flex-col">
                              <span className="truncate max-w-[150px] md:max-w-[200px] text-sm uppercase tracking-tight">{product.name}</span>
                              <span className="text-[9px] text-primary font-bold uppercase tracking-widest opacity-60">{product.sku || 'N/A'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell">
                             <div className="flex flex-col">
                               <span className="text-[10px] text-muted-foreground font-bold uppercase">{product.category}</span>
                               <span className="text-[9px] text-muted-foreground/40 font-medium uppercase italic">{product.size} {product.color ? `• ${product.color}` : ''}</span>
                             </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className={cn("size-9 transition-all rounded-full", product.featured ? "text-primary bg-primary/10 shadow-[0_0_15px_rgba(212,175,55,0.1)]" : "text-muted-foreground/20 hover:text-primary/40")}
                              onClick={() => toggleFeatured(product)}
                              disabled={!isAdmin}
                            >
                              {product.featured ? <Star className="size-4 fill-current" /> : <StarOff className="size-4" />}
                            </Button>
                          </TableCell>
                          <TableCell className="text-right font-bold text-white font-headline">
                            <div className="flex flex-col items-end">
                              <span className={cn(hasDiscount ? "text-primary" : "text-white")}>₱{product.price.toLocaleString()}</span>
                              {hasDiscount && (
                                <span className="text-[9px] text-muted-foreground line-through opacity-50">₱{product.compareAtPrice?.toLocaleString()}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge variant={product.stock < 10 ? "destructive" : "secondary"} className="font-bold text-[10px] uppercase rounded-md h-7 px-3">
                              {product.stock}
                            </Badge>
                          </TableCell>
                          {isAdmin && (
                            <TableCell className="text-right px-8">
                              <div className="flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="icon" className="size-9 text-primary hover:bg-primary/10 rounded-full" onClick={() => setEditingProduct(product)}><Edit className="size-4" /></Button>
                                <Button variant="ghost" size="icon" className="size-9 text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleDelete(product.id)}><Trash2 className="size-4" /></Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[750px] bg-card border-white/10 max-h-[95vh] overflow-y-auto scrollbar-hide rounded-[2rem] p-0 overflow-hidden shadow-3xl">
          <DialogHeader className="p-8 pb-0">
            <DialogTitle className="text-white font-headline uppercase text-xl">Edit Studio Record</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic">Synchronize details for this premium piece.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8">
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Product Name</Label>
                  <Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                </div>
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">SKU Number</Label>
                  <Input value={editingProduct.sku || ''} onChange={(e) => setEditingProduct({...editingProduct, sku: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Selling Price (₱)</Label>
                    <Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Original Price (₱)</Label>
                    <Input type="number" placeholder="Optional" value={editingProduct.compareAtPrice || ''} onChange={(e) => setEditingProduct({...editingProduct, compareAtPrice: Number(e.target.value)})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Stock</Label>
                    <Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Color Variant</Label>
                    <Input value={editingProduct.color || ''} onChange={(e) => setEditingProduct({...editingProduct, color: e.target.value})} className="bg-background border-white/10 h-12 rounded-xl text-white" />
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 rounded-xl border border-primary/20 bg-primary/5">
                  <input 
                    type="checkbox" 
                    id="edit-featured-check"
                    checked={editingProduct.featured}
                    onChange={(e) => setEditingProduct({...editingProduct, featured: e.target.checked})}
                    className="size-4 accent-primary"
                  />
                  <Label htmlFor="edit-featured-check" className="text-[10px] font-bold uppercase text-primary tracking-widest leading-none">In Signature Showcase</Label>
                </div>
              </div>
              <div className="space-y-6">
                <div className="aspect-square w-full rounded-2xl overflow-hidden border border-white/5 bg-secondary/20 shadow-inner flex items-center justify-center">
                  {editingProduct.imageUrl ? (
                    <img src={editingProduct.imageUrl} alt="Preview" className="object-cover w-full h-full" />
                  ) : (
                    <ImageIcon className="size-10 text-white/10" />
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Studio Description</Label>
                  <Textarea 
                    value={editingProduct.description || ''} 
                    onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})} 
                    className="bg-background border-white/10 min-h-[140px] rounded-xl text-xs italic p-4 text-white" 
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="p-8 pt-0"><Button onClick={handleUpdateProduct} className="bg-primary text-black font-bold w-full h-14 rounded-full uppercase tracking-[0.2em] text-xs shadow-xl">Apply Studio Adjustments</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
