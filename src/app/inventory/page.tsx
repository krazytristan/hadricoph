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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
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
  ImageIcon, 
  Upload, 
  Star, 
  StarOff,
  Tag
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Product, ProductCategory, StaffMember } from '../types';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];
const SIZES = ['S', 'M', 'L', 'XL', '2XL', '3XL', 'OS'];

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
    size: 'M',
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

  const handleAddProduct = () => {
    if (!formData.name || !formData.price) {
      toast({ variant: "destructive", title: "Error", description: "Name and Price are required." });
      return;
    }
    const data = {
      ...formData,
      price: Number(formData.price),
      compareAtPrice: formData.compareAtPrice ? Number(formData.compareAtPrice) : null,
      stock: Number(formData.stock),
      createdAt: new Date().toISOString()
    };
    addDocumentNonBlocking(collection(db, 'products'), data);
    toast({ title: "Product Created", description: `${formData.name} added to database.` });
    setIsAdding(false);
    setFormData({ name: '', sku: '', category: 'Tops', size: 'M', color: '', description: '', price: '', compareAtPrice: '', stock: '', imageUrl: '', featured: false });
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
    toast({ title: "Update Success", description: "Changes saved to database." });
    setEditingProduct(null);
  };

  const toggleFeatured = (product: Product) => {
    if (!isAdmin) return;
    updateDocumentNonBlocking(doc(db, 'products', product.id), { featured: !product.featured });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Permanently delete this product?')) return;
    deleteDocumentNonBlocking(doc(db, 'products', id));
    toast({ title: "Removed", description: "Item deleted." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight">Inventory Management</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">Manage boutique stock records</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="rounded uppercase text-[10px] font-bold"><Download className="size-3.5 mr-2" /> Export</Button>
            {isAdmin && (
              <Dialog open={isAdding} onOpenChange={setIsAdding}>
                <DialogTrigger asChild><Button size="sm" className="bg-black text-white hover:bg-primary uppercase text-[10px] font-bold px-6"><Plus className="size-3.5 mr-2" /> New Entry</Button></DialogTrigger>
                <DialogContent className="sm:max-w-2xl bg-white max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="uppercase font-bold">Add New Product</DialogTitle>
                    <DialogDescription className="text-xs">Create a new entry in the boutique database.</DialogDescription>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                    <div className="space-y-4">
                      <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Product Name</Label><Input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} /></div>
                      <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">SKU (Internal Code)</Label><Input value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} /></div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Category</Label><Select value={formData.category} onValueChange={(v: ProductCategory) => setFormData({...formData, category: v})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                        <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Size</Label><Select value={formData.size} onValueChange={(v) => setFormData({...formData, size: v})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Price (₱)</Label><Input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} /></div>
                        <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Compare Price (₱)</Label><Input type="number" value={formData.compareAtPrice} onChange={(e) => setFormData({...formData, compareAtPrice: e.target.value})} /></div>
                      </div>
                      <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Initial Stock</Label><Input type="number" value={formData.stock} onChange={(e) => setFormData({...formData, stock: e.target.value})} /></div>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Product Image</Label><input type="file" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e)} /><Button variant="outline" className="w-full text-[10px] font-bold uppercase h-10" onClick={() => fileInputRef.current?.click()}><Upload className="size-3.5 mr-2" /> {formData.imageUrl ? 'Change Image' : 'Select Image'}</Button></div>
                      <div className="aspect-square bg-muted rounded flex items-center justify-center overflow-hidden border">{formData.imageUrl ? <img src={formData.imageUrl} className="object-cover w-full h-full" /> : <ImageIcon className="size-8 text-muted-foreground/20" />}</div>
                      <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Description</Label><Textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="text-xs min-h-[80px]" /></div>
                    </div>
                  </div>
                  <DialogFooter><Button onClick={handleAddProduct} className="w-full bg-black text-white font-bold uppercase text-[10px]">Create Entry</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card className="rounded-lg shadow-sm">
          <CardHeader className="p-6 bg-muted/20 border-b flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input placeholder="Search inventory ledger..." className="pl-10 h-10 bg-white" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="py-24 text-center"><Loader2 className="size-8 animate-spin text-primary mx-auto" /></div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="px-6 text-[9px] uppercase font-bold">Image</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold">Product</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold hidden md:table-cell">Details</TableHead>
                    <TableHead className="text-center text-[9px] uppercase font-bold">Featured</TableHead>
                    <TableHead className="text-right text-[9px] uppercase font-bold">Price</TableHead>
                    <TableHead className="text-center text-[9px] uppercase font-bold">Stock</TableHead>
                    {isAdmin && <TableHead className="text-right px-6 text-[9px] uppercase font-bold">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts?.map((product) => (
                    <TableRow key={product.id} className="hover:bg-muted/30 transition-colors group">
                      <TableCell className="px-6">
                        <div className="size-12 rounded bg-muted overflow-hidden border shadow-sm">
                          {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-4 m-auto text-muted-foreground/20" />}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-bold text-sm uppercase truncate max-w-[150px]">{product.name}</span>
                          <span className="text-[9px] text-muted-foreground font-bold uppercase">{product.sku || 'No SKU'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold uppercase">{product.category}</span>
                          <span className="text-[9px] text-muted-foreground font-medium uppercase">Size {product.size}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <button onClick={() => toggleFeatured(product)} className={cn("transition-colors", product.featured ? "text-primary" : "text-muted-foreground/20")}>{product.featured ? <Star className="size-4 fill-current" /> : <StarOff className="size-4" />}</button>
                      </TableCell>
                      <TableCell className="text-right font-bold text-sm">
                        ₱{product.price.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={product.stock < 10 ? "destructive" : "secondary"} className="text-[9px] font-bold rounded-sm">{product.stock}</Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right px-6">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="size-8 text-primary" onClick={() => setEditingProduct(product)}><Edit className="size-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="size-8 text-destructive" onClick={() => handleDelete(product.id)}><Trash2 className="size-3.5" /></Button>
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

      {/* Edit Dialog simplified */}
      <Dialog open={!!editingProduct} onOpenChange={(o) => !o && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-2xl bg-white">
          <DialogHeader><DialogTitle className="uppercase font-bold">Edit Product Entry</DialogTitle></DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
              <div className="space-y-4">
                <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Product Name</Label><Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Price (₱)</Label><Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} /></div>
                  <div className="space-y-1.5"><Label className="text-[10px] uppercase font-bold text-muted-foreground">Stock</Label><Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} /></div>
                </div>
              </div>
              <div className="space-y-4 text-center">
                <div className="aspect-square bg-muted rounded border overflow-hidden">{editingProduct.imageUrl ? <img src={editingProduct.imageUrl} className="object-cover w-full h-full" /> : <ImageIcon className="size-8 m-auto text-muted-foreground/20" />}</div>
                <Button variant="outline" className="w-full text-[10px] font-bold uppercase" onClick={() => fileInputRef.current?.click()}>Update Photo</Button>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={handleUpdateProduct} className="w-full bg-black text-white font-bold uppercase text-[10px]">Save Database Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}