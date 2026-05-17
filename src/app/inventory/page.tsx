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
import { Card, CardContent } from '@/components/ui/card';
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
  Star, 
  Package,
  Boxes,
  TrendingUp,
  ShieldCheck,
  MoreVertical,
  AlertCircle
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Product, ProductCategory, StaffMember } from '../types';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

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

  const stats = useMemo(() => {
    if (!products) return { totalValuation: 0, totalUnits: 0, criticalStock: 0 };
    return products.reduce((acc, p) => ({
      totalValuation: acc.totalValuation + (p.price * p.stock),
      totalUnits: acc.totalUnits + p.stock,
      criticalStock: acc.criticalStock + (p.stock < 10 ? 1 : 0)
    }), { totalValuation: 0, totalUnits: 0, criticalStock: 0 });
  }, [products]);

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
    toast({ title: "Provisioned", description: `${formData.name} added to studio catalog.` });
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
    toast({ title: "Audit Synchronized", description: "Record updated successfully." });
    setEditingProduct(null);
  };

  const toggleFeatured = (product: Product) => {
    if (!isAdmin) return;
    updateDocumentNonBlocking(doc(db, 'products', product.id), { featured: !product.featured });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Permanently remove this artisanal piece from the ledger? This cannot be undone.')) return;
    deleteDocumentNonBlocking(doc(db, 'products', id));
    toast({ title: "Archived", description: "Asset removed from active inventory." });
  };

  return (
    <Shell>
      <div className="space-y-10 h-full flex flex-col pb-20">
        {/* Header & Stats Banner */}
        <div className="flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold uppercase tracking-tighter flex items-center gap-3">
                <Package className="size-8 text-primary" /> Inventory Ledger
              </h1>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold opacity-60">Studio Asset Registry & Provision Management</p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" size="sm" className="rounded-xl uppercase text-[9px] font-bold h-11 px-8 border-border bg-white shadow-sm"><Download className="size-3.5 mr-3" /> Export Audit</Button>
              {isAdmin && (
                <Dialog open={isAdding} onOpenChange={setIsAdding}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="bg-black text-white hover:bg-primary hover:text-black rounded-xl uppercase text-[9px] font-bold h-11 px-10 shadow-xl transition-all">
                      <Plus className="size-3.5 mr-3" /> New Provision
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-2xl bg-white max-h-[90vh] overflow-y-auto rounded-none border-none shadow-2xl p-0">
                    <div className="bg-black text-white p-10 flex items-center justify-between">
                       <DialogHeader>
                         <DialogTitle className="uppercase font-bold tracking-[0.3em] text-xl text-primary">Provision Entry</DialogTitle>
                         <DialogDescription className="text-white/40 text-[9px] uppercase tracking-widest">Authorized Studio Intake Record</DialogDescription>
                       </DialogHeader>
                       <ShieldCheck className="size-8 text-primary/50" />
                    </div>
                    <div className="p-10 space-y-10">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                        <div className="space-y-6">
                          <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Item Label</Label><Input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="h-12 bg-muted/20 border-none rounded-lg text-xs font-bold uppercase" placeholder="e.g., LIPA MINIMALIST TEE" /></div>
                          <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">SKU Identity</Label><Input value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} className="h-12 bg-muted/20 border-none rounded-lg text-xs font-mono" placeholder="HAD-LIP-001" /></div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Category</Label><Select value={formData.category} onValueChange={(v: ProductCategory) => setFormData({...formData, category: v})}><SelectTrigger className="rounded-lg h-12 bg-muted/20 border-none text-[10px] font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-lg border-none shadow-2xl">{CATEGORIES.map(c => <SelectItem key={c} value={c} className="text-[10px] uppercase font-bold">{c}</SelectItem>)}</SelectContent></Select></div>
                            <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Size Spec</Label><Select value={formData.size} onValueChange={(v) => setFormData({...formData, size: v})}><SelectTrigger className="rounded-lg h-12 bg-muted/20 border-none text-[10px] font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-lg border-none shadow-2xl">{SIZES.map(s => <SelectItem key={s} value={s} className="text-[10px] font-bold uppercase">{s}</SelectItem>)}</SelectContent></Select></div>
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Unit Price (₱)</Label><Input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} className="h-12 bg-muted/20 border-none rounded-lg text-sm font-bold" /></div>
                            <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Stock Units</Label><Input type="number" value={formData.stock} onChange={(e) => setFormData({...formData, stock: e.target.value})} className="h-12 bg-muted/20 border-none rounded-lg text-sm font-bold" /></div>
                          </div>
                        </div>
                        <div className="space-y-8">
                          <Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Visual Evidence</Label>
                          <div className="aspect-square bg-muted rounded-2xl flex items-center justify-center overflow-hidden border border-dashed relative group border-black/10 transition-all hover:bg-muted/50">
                            {formData.imageUrl ? (
                              <img src={formData.imageUrl} className="object-cover w-full h-full" />
                            ) : (
                              <ImageIcon className="size-12 text-muted-foreground/10" />
                            )}
                            <input type="file" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e)} />
                            <Button variant="secondary" className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 text-white font-bold uppercase text-[9px] rounded-none tracking-widest" onClick={() => fileInputRef.current?.click()}>Upload Studio Shot</Button>
                          </div>
                          <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Narrative & Notes</Label><Textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="text-xs min-h-[120px] rounded-lg bg-muted/20 border-none italic leading-relaxed" placeholder="Craftsmanship details, material composition..." /></div>
                        </div>
                      </div>
                    </div>
                    <DialogFooter className="bg-muted/30 p-10 mt-0">
                      <Button onClick={handleAddProduct} className="w-full bg-black text-white font-bold uppercase text-[11px] h-16 rounded-xl shadow-2xl tracking-[0.3em] hover:bg-primary transition-all">Authorize Provision</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
             <StatMini label="Registry Value" value={`₱${stats.totalValuation.toLocaleString()}`} icon={TrendingUp} subtitle="Total Liquidity Projection" />
             <StatMini label="Asset Density" value={stats.totalUnits.toString()} icon={Boxes} subtitle="Units Across All Categories" />
             <StatMini label="Critical Assets" value={stats.criticalStock.toString()} icon={AlertCircle} subtitle="Below 10-Unit Threshold" status={stats.criticalStock > 0 ? 'alert' : 'ok'} />
             <StatMini label="Unique Catalog" value={products?.length.toString() || '0'} icon={Package} subtitle="Individual Studio SKUs" />
          </div>
        </div>

        {/* Ledger Table */}
        <Card className="rounded-2xl border shadow-xl overflow-hidden bg-white flex-1 flex flex-col">
          <div className="p-8 bg-muted/5 border-b border-muted flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/30" />
              <Input placeholder="SEARCH LEDGER BY NAME, SKU, OR CATEGORY..." className="pl-12 h-12 bg-muted/20 border-none rounded-xl text-[10px] font-bold uppercase tracking-widest focus-visible:ring-primary/20 placeholder:opacity-40" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="h-8 rounded-full border-primary/20 bg-primary/5 text-primary text-[9px] font-bold uppercase tracking-widest px-6 shadow-sm">Verified Audit State</Badge>
            </div>
          </div>
          
          <div className="flex-1 overflow-x-auto">
            {isLoading ? (
              <div className="py-48 text-center flex flex-col items-center gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Ledger Documents...</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10 sticky top-0 z-10 border-b">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-6 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Artisanal Identity</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Specifications</TableHead>
                    <TableHead className="text-center text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Featured</TableHead>
                    <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Unit Valuation</TableHead>
                    <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Global Value</TableHead>
                    <TableHead className="text-center text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Inventory</TableHead>
                    {isAdmin && <TableHead className="text-right px-8 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Audit</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts?.map((product) => (
                    <TableRow key={product.id} className="hover:bg-muted/5 transition-all group border-b last:border-0">
                      <TableCell className="px-8 py-5">
                        <div className="flex items-center gap-5">
                          <div className="size-14 rounded-xl bg-muted overflow-hidden border border-border/30 shadow-sm shrink-0">
                            {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-500" /> : <ImageIcon className="size-5 m-auto text-muted-foreground/10" />}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs uppercase tracking-tight text-black truncate max-w-[250px] leading-none">{product.name}</span>
                            <span className="text-[8px] text-muted-foreground font-bold uppercase tracking-[0.25em] mt-2 bg-muted/40 w-fit px-1.5 py-0.5 rounded leading-none">{product.sku || 'REF-TBD'}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[9px] font-bold uppercase text-black tracking-tight">{product.category}</span>
                          <span className="text-[8px] text-muted-foreground font-bold uppercase tracking-widest bg-muted/60 w-fit px-2 py-0.5 rounded">Size {product.size}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <button onClick={() => toggleFeatured(product)} className={cn("transition-all duration-300", product.featured ? "text-primary scale-125" : "text-muted-foreground/10 hover:text-primary/30")}>
                          <Star className={cn("size-4", product.featured ? "fill-current" : "")} />
                        </button>
                      </TableCell>
                      <TableCell className="text-right font-bold text-[11px] font-mono text-black">
                        ₱{product.price.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                         <span className="text-[11px] font-bold text-primary font-mono">₱{(product.price * product.stock).toLocaleString()}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge 
                          variant={product.stock < 10 ? "destructive" : "secondary"} 
                          className={cn(
                            "text-[8px] font-bold rounded-full border-none px-4 h-6 tracking-widest transition-all",
                            product.stock < 10 && product.stock > 0 && "animate-pulse"
                          )}
                        >
                          {product.stock <= 0 ? 'DEPLETED' : `${product.stock} UNITS`}
                        </Badge>
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right px-8">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                            <Button variant="ghost" size="icon" className="size-10 text-black hover:bg-muted rounded-full" onClick={() => setEditingProduct(product)}><Edit className="size-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-10 text-destructive hover:bg-destructive/10 rounded-full" onClick={() => handleDelete(product.id)}><Trash2 className="size-4" /></Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(o) => !o && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-2xl bg-white rounded-none border-none shadow-3xl p-0">
          <div className="bg-black text-white p-10 flex items-center justify-between">
             <DialogHeader>
               <DialogTitle className="uppercase font-bold tracking-[0.3em] text-xl text-primary">Modify Ledger</DialogTitle>
               <DialogDescription className="text-white/40 text-[9px] uppercase tracking-widest">Archival Record Refinement</DialogDescription>
             </DialogHeader>
             <MoreVertical className="size-6 text-primary/30" />
          </div>
          {editingProduct && (
            <div className="p-10 space-y-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div className="space-y-6">
                  <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Asset Label</Label><Input value={editingProduct.name} onChange={(e) => setEditingProduct({...editingProduct, name: e.target.value})} className="h-12 bg-muted/20 border-none rounded-lg text-xs font-bold uppercase" /></div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Valuation (₱)</Label><Input type="number" value={editingProduct.price} onChange={(e) => setEditingProduct({...editingProduct, price: Number(e.target.value)})} className="h-12 bg-muted/20 border-none rounded-lg text-sm font-bold" /></div>
                    <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Available Assets</Label><Input type="number" value={editingProduct.stock} onChange={(e) => setEditingProduct({...editingProduct, stock: Number(e.target.value)})} className="h-12 bg-muted/20 border-none rounded-lg text-sm font-bold" /></div>
                  </div>
                  <div className="space-y-2"><Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest">Condition Details</Label><Textarea value={editingProduct.description || ''} onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})} className="text-xs min-h-[120px] rounded-lg bg-muted/20 border-none italic leading-relaxed" /></div>
                </div>
                <div className="space-y-6">
                  <Label className="text-[10px] uppercase font-bold text-muted-foreground opacity-50 tracking-widest block">Update Visuals</Label>
                  <div className="aspect-square bg-muted rounded-2xl border border-black/10 overflow-hidden relative group">
                    {editingProduct.imageUrl ? <img src={editingProduct.imageUrl} className="object-cover w-full h-full" /> : <ImageIcon className="size-12 m-auto text-muted-foreground/10" />}
                    <input type="file" className="hidden" ref={fileInputRef} onChange={(e) => handleFileChange(e, true)} />
                    <Button variant="secondary" className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity bg-black/80 text-white font-bold uppercase text-[9px] rounded-none tracking-widest" onClick={() => fileInputRef.current?.click()}>Modify Asset Photo</Button>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="bg-muted/30 p-10 mt-0">
            <Button onClick={handleUpdateProduct} className="w-full bg-black text-white font-bold uppercase text-[11px] h-16 rounded-xl shadow-2xl tracking-[0.3em] hover:bg-primary transition-all">Synchronize Rercord</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );

  function StatMini({ label, value, icon: Icon, subtitle, status }: any) {
    return (
      <Card className="rounded-2xl border border-black/5 shadow-md bg-white hover:border-primary/20 transition-all duration-300 overflow-hidden group">
        <CardContent className="p-6 flex items-center gap-6">
          <div className={cn(
            "size-12 rounded-xl flex items-center justify-center shrink-0 transition-colors",
            status === 'alert' ? "bg-red-50 text-red-500" : "bg-muted text-primary/40 group-hover:bg-primary group-hover:text-white"
          )}>
            <Icon className="size-6" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[8px] font-bold uppercase tracking-[0.3em] text-muted-foreground/60">{label}</p>
            <p className={cn("text-xl font-bold tracking-tighter", status === 'alert' ? "text-red-600" : "text-black")}>{value}</p>
            <p className="text-[7px] font-bold text-muted-foreground/40 uppercase tracking-widest truncate">{subtitle}</p>
          </div>
        </CardContent>
      </Card>
    );
  }
}
