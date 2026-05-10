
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
  Filter, 
  Download, 
  Loader2, 
  Database, 
  ShoppingBag, 
  Hash, 
  Palette, 
  ImageIcon, 
  Upload, 
  Star, 
  StarOff,
  Info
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
      setFormData({ name: '', sku: '', category: 'Tops', size: 'Medium', color: '', description: '', price: '', stock: '', imageUrl: '', featured: false });
    }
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
    const docRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Product Removed", description: "Item deleted from inventory." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Inventory Management</h1>
            <p className="text-sm text-muted-foreground font-medium">Control your premium stock and public collections</p>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (products?.length === 0 || !products) && (
              <Button variant="outline" className="gap-2 border-primary/50 text-primary uppercase text-[10px] font-bold" onClick={seedStore}>
                <Database className="size-4" />
                Seed Store
              </Button>
            )}
            <Button variant="outline" className="gap-2 text-[10px] font-bold uppercase border-white/10">
              <Download className="size-4" />
              Export
            </Button>
            {isAdmin && (
              <Dialog open={isAdding} onOpenChange={setIsAdding}>
                <DialogTrigger asChild>
                  <Button className="gap-2 bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-6">
                    <Plus className="size-4" />
                    New Product
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[750px] bg-card border-white/10 max-h-[95vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="text-white">Add New Product</DialogTitle>
                    <DialogDescription>Create a new item for your live boutique inventory and signature showcase.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-4">
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label htmlFor="name" className="text-white">Product Name</Label>
                        <Input id="name" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="bg-background border-white/10" />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="sku" className="text-white">SKU / ID Number</Label>
                        <Input id="sku" value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} className="bg-background border-white/10" placeholder="e.g. HC-T-001" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label className="text-white">Category</Label>
                          <Select value={formData.category} onValueChange={(val: ProductCategory) => setFormData({...formData, category: val})}>
                            <SelectTrigger className="bg-background border-white/10 text-white"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-card">{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-white">Size</Label>
                          <Select value={formData.size} onValueChange={(val: string) => setFormData({...formData, size: val})}>
                            <SelectTrigger className="bg-background border-white/10 text-white"><SelectValue /></SelectTrigger>
                            <SelectContent className="bg-card">{SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="color" className="text-white">Color Variant</Label>
                        <Input id="color" value={formData.color} onChange={(e) => setFormData({...formData, color: e.target.value})} className="bg-background border-white/10" placeholder="e.g. Midnight Black" />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="grid gap-2">
                          <Label className="text-white">Price (₱)</Label>
                          <Input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} className="bg-background border-white/10" />
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-white">Stock</Label>
                          <Input type="number" value={formData.stock} onChange={(e) => setFormData({...formData, stock: e.target.value})} className="bg-background border-white/10" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3 p-3 rounded-lg border border-primary/20 bg-primary/5">
                        <input 
                          type="checkbox" 
                          id="featured-check"
                          checked={formData.featured}
                          onChange={(e) => setFormData({...formData, featured: e.target.checked})}
                          className="size-4 accent-primary"
                        />
                        <Label htmlFor="featured-check" className="text-xs font-bold uppercase text-primary">Add to Signature Showcase (Landing Page)</Label>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div className="grid gap-2">
                        <Label className="text-white">Product Image</Label>
                        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e)} />
                        <Button variant="outline" className="w-full border-white/10 bg-background hover:bg-white/5 gap-2" onClick={() => fileInputRef.current?.click()}><Upload className="size-4" />{formData.imageUrl ? 'Change Photo' : 'Select Image'}</Button>
                      </div>
                      <div className="aspect-square w-full rounded-lg border border-white/10 bg-secondary/20 flex flex-col items-center justify-center overflow-hidden">
                        {formData.imageUrl ? <img src={formData.imageUrl} className="object-cover w-full h-full" alt="Preview" /> : <ImageIcon className="size-8 opacity-20" />}
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-white">Artisanal Description</Label>
                        <Textarea 
                          value={formData.description} 
                          onChange={(e) => setFormData({...formData, description: e.target.value})} 
                          className="bg-background border-white/10 min-h-[120px]" 
                          placeholder="Describe the quality and fit..."
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter><Button onClick={() => handleAddProduct()} className="bg-primary text-black font-bold w-full h-11">Publish to Inventory</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card className="border-white/5 bg-card shadow-xl overflow-hidden">
          <CardHeader className="pb-3 flex flex-row items-center justify-between bg-white/[0.02] border-b border-white/5">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search inventory..." className="pl-10 bg-background border-white/10 text-white" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <Button variant="ghost" size="icon" className="text-muted-foreground"><Filter className="size-4" /></Button>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4"><Loader2 className="size-10 animate-spin text-primary" /><p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Syncing Database...</p></div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 bg-white/[0.02]">
                    <TableHead className="w-[80px] text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Image</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Product</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Category</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Showcase</TableHead>
                    <TableHead className="text-right text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Price</TableHead>
                    <TableHead className="text-center text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Stock</TableHead>
                    {isAdmin && <TableHead className="text-right text-muted-foreground font-bold uppercase text-[10px] tracking-widest">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts?.map((product) => (
                    <TableRow key={product.id} className="border-white/5 hover:bg-white/[0.02] group">
                      <TableCell>
                        <div className="size-12 rounded-md bg-secondary overflow-hidden border border-white/5">
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" />
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-white">
                        <div className="flex flex-col">
                          <span className="truncate max-w-[200px]">{product.name}</span>
                          <span className="text-[10px] text-muted-foreground font-mono">{product.sku || '---'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs uppercase font-bold tracking-tighter">{product.category}</TableCell>
                      <TableCell>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className={cn("size-8 transition-colors", product.featured ? "text-primary" : "text-muted-foreground/30 hover:text-primary/50")}
                          onClick={() => toggleFeatured(product)}
                          disabled={!isAdmin}
                        >
                          {product.featured ? <Star className="size-4 fill-current" /> : <StarOff className="size-4" />}
                        </Button>
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">₱{product.price.toLocaleString()}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={product.stock < 10 ? "destructive" : "secondary"} className="font-bold text-[10px]">
                          {product.stock}
                        </Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" className="size-8 text-primary hover:bg-primary/10" onClick={() => setEditingProduct(product)}><Edit className="size-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(product.id)}><Trash2 className="size-4" /></Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[750px] bg-card border-white/10 max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">Edit Product</DialogTitle>
            <DialogDescription>Update inventory and showcase settings for this premium piece.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-4">
              <div className="space-y-4">
                <div className="grid gap-2">
                  <Label className="text-white">Product Name</Label>
                  <Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-white">SKU Number</Label>
                  <Input value={editingProduct.sku || ''} onChange={(e) => setEditingProduct({...editingProduct, sku: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label className="text-white">Price (₱)</Label>
                    <Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-white">Stock</Label>
                    <Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="bg-background border-white/10" />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label className="text-white">Color Variant</Label>
                  <Input value={editingProduct.color || ''} onChange={(e) => setEditingProduct({...editingProduct, color: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg border border-primary/20 bg-primary/5">
                  <input 
                    type="checkbox" 
                    id="edit-featured-check"
                    checked={editingProduct.featured}
                    onChange={(e) => setEditingProduct({...editingProduct, featured: e.target.checked})}
                    className="size-4 accent-primary"
                  />
                  <Label htmlFor="edit-featured-check" className="text-xs font-bold uppercase text-primary">In Signature Showcase</Label>
                </div>
              </div>
              <div className="space-y-4">
                <div className="aspect-square w-full rounded-lg overflow-hidden border border-white/10 bg-secondary/20">
                  <img src={editingProduct.imageUrl} alt="Preview" className="object-cover w-full h-full" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-white">Artisanal Description</Label>
                  <Textarea 
                    value={editingProduct.description || ''} 
                    onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})} 
                    className="bg-background border-white/10 min-h-[120px]" 
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={handleUpdateProduct} className="bg-primary text-black font-bold w-full h-11">Save Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
