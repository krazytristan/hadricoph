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
  Package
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
      toast({ variant: "destructive", title: "Missing Data", description: "Name and Price are mandatory." });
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
    toast({ title: "Product Created", description: `${formData.name} added to catalog.` });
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
    toast({ title: "Update Success", description: "Product data synchronized." });
    setEditingProduct(null);
  };

  const toggleFeatured = (product: Product) => {
    if (!isAdmin) return;
    updateDocumentNonBlocking(doc(db, 'products', product.id), { featured: !product.featured });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Confirm permanent removal from database?')) return;
    deleteDocumentNonBlocking(doc(db, 'products', id));
    toast({ title: "Item Removed", description: "Record deleted." });
  };

  return (
    <Shell>
      <div className="space-y-8 h-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold uppercase tracking-tighter flex items-center gap-3">
              <Package className="size-8 text-primary" /> Inventory Ledger
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold opacity-60">Studio Stock Records & Assets</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" size="sm" className="rounded-xl uppercase text-[10px] font-bold h-11 px-8 border-border bg-white shadow-sm"><Download className="size-4 mr-3" /> Export Audit</Button>
            {isAdmin && (
              <Dialog open={isAdding} onOpenChange={setIsAdding}>
                <DialogTrigger asChild>
                  <Button size="sm" className="bg-black text-white hover:bg-primary hover:text-black rounded-xl uppercase text-[10px] font-bold h-11 px-10 shadow-xl shadow-black/10 transition-all">
                    <Plus className="size-4 mr-3" /> New Provision
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-2xl bg-white max-h-[90vh] overflow-y-auto rounded-none border-none shadow-2xl p-10">
                  <DialogHeader>
                    <DialogTitle className="uppercase font-bold tracking-[0.2em] text-xl border-b border-black pb-8">Inventory Entry</DialogTitle>
                  </DialogHeader>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10 py-10">
                    <div className="space-y-6">
                      <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Item Title</Label><Input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                      <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">SKU Reference</Label><Input value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Category</Label><Select value={formData.category} onValueChange={(v: ProductCategory) => setFormData({...formData, category: v})}><SelectTrigger className="rounded-none h-12 bg-muted/20 border-none"><SelectValue /></SelectTrigger><SelectContent className="rounded-none">{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                        <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Size Spec</Label><Select value={formData.size} onValueChange={(v) => setFormData({...formData, size: v})}><SelectTrigger className="rounded-none h-12 bg-muted/20 border-none"><SelectValue /></SelectTrigger><SelectContent className="rounded-none">{SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Price (₱)</Label><Input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                        <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Initial Stock</Label><Input type="number" value={formData.stock} onChange={(e) => setFormData({...formData, stock: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                      </div>
                    </div>
                    <div className="space-y-6">
                      <Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Asset Visualization</Label>
                      <div className="aspect-square bg-muted rounded-none flex items-center justify-center overflow-hidden border border-dashed relative group border-black/10">
                        {formData.imageUrl ? (
                          <img src={formData.imageUrl} className="object-cover w-full h-full" />
                        ) : (
                          <ImageIcon className="size-12 text-muted-foreground/10" />
                        )}
                        <input type="file" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e)} />
                        <Button variant="secondary" className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 text-white font-bold uppercase text-[10px] rounded-none tracking-widest" onClick={() => fileInputRef.current?.click()}>Upload Visual Asset</Button>
                      </div>
                      <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Notes & Description</Label><Textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="text-xs min-h-[120px] rounded-none bg-muted/20 border-none italic" /></div>
                    </div>
                  </div>
                  <DialogFooter><Button onClick={handleAddProduct} className="w-full bg-black text-white font-bold uppercase text-[11px] h-16 rounded-none shadow-2xl tracking-[0.2em] hover:bg-primary hover:text-black transition-all">Synchronize Database Entry</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        <Card className="rounded-2xl border shadow-lg overflow-hidden bg-white">
          <CardHeader className="p-8 bg-white border-b border-muted flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40" />
              <Input placeholder="SEARCH LEDGER BY NAME, SKU, OR CATEGORY..." className="pl-12 h-12 bg-muted/20 border-none rounded-xl text-[10px] font-bold uppercase tracking-widest focus-visible:ring-primary/20" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="h-8 rounded-full border-primary/20 bg-primary/5 text-primary text-[9px] font-bold uppercase tracking-widest px-4">{products?.length || 0} Assets Record</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="py-48 text-center flex flex-col items-center gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Ledger...</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-6 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Studio Asset</TableHead>
                    <TableHead className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Specifications</TableHead>
                    <TableHead className="text-center text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Featured</TableHead>
                    <TableHead className="text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Valuation</TableHead>
                    <TableHead className="text-center text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Inventory</TableHead>
                    {isAdmin && <TableHead className="text-right px-8 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Audit</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts?.map((product) => (
                    <TableRow key={product.id} className="hover:bg-muted/5 transition-colors group border-b last:border-0">
                      <TableCell className="px-8 py-5">
                        <div className="flex items-center gap-5">
                          <div className="size-14 rounded-xl bg-muted overflow-hidden border border-border/30 shadow-sm shrink-0">
                            {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" /> : <ImageIcon className="size-5 m-auto text-muted-foreground/10" />}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs uppercase tracking-tight text-black truncate max-w-[250px]">{product.name}</span>
                            <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-[0.2em] mt-1">{product.sku || 'REF-N/A'}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-[10px] font-bold uppercase text-black">{product.category}</span>
                          <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest bg-muted/50 w-fit px-1.5 rounded">Size {product.size}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <button onClick={() => toggleFeatured(product)} className={cn("transition-all duration-300", product.featured ? "text-primary scale-125" : "text-muted-foreground/10 hover:text-primary/20")}>
                          <Star className={cn("size-5", product.featured ? "fill-current" : "")} />
                        </button>
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs font-mono text-black">
                        ₱{product.price.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={product.stock < 10 ? "destructive" : "secondary"} className="text-[10px] font-bold rounded-full border-none px-3 h-6">
                          {product.stock} Units
                        </Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right px-8">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-4 group-hover:translate-x-0">
                            <Button variant="ghost" size="icon" className="size-10 text-primary hover:bg-primary/10 rounded-full" onClick={() => setEditingProduct(product)}><Edit className="size-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-10 text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleDelete(product.id)}><Trash2 className="size-4" /></Button>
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

      <Dialog open={!!editingProduct} onOpenChange={(o) => !o && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-2xl bg-white rounded-none border-none shadow-3xl p-10">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.2em] text-xl border-b border-black pb-8 text-black">Modify Rercord</DialogTitle></DialogHeader>
          {editingProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 py-10">
              <div className="space-y-6">
                <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Asset Label</Label><Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Valuation (₱)</Label><Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                  <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Units Available</Label><Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                </div>
              </div>
              <div className="space-y-6 text-center">
                <Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 block text-left">Modify Visual</Label>
                <div className="aspect-square bg-muted rounded-none border border-black/10 overflow-hidden relative group">
                  {editingProduct.imageUrl ? <img src={editingProduct.imageUrl} className="object-cover w-full h-full" /> : <ImageIcon className="size-12 m-auto text-muted-foreground/10" />}
                  <input type="file" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e, true)} />
                  <Button variant="secondary" className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 text-white font-bold uppercase text-[10px] rounded-none tracking-widest" onClick={() => fileInputRef.current?.click()}>Update Photo Asset</Button>
                </div>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={handleUpdateProduct} className="w-full bg-black text-white font-bold uppercase text-[11px] h-16 rounded-none shadow-2xl tracking-[0.2em] hover:bg-primary hover:text-black transition-all">Synchronize Rercord</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
