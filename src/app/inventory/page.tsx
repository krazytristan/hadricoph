
"use client";

import React, { useState } from 'react';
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
import { Plus, Edit, Trash2, Search, Filter, Download, Loader2, Database, ShoppingBag, Hash, Palette } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Product, ProductCategory } from '../types';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { INITIAL_PRODUCTS } from '../lib/mock-store';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];
const SIZES = ['Small', 'Medium', 'Large', 'XL', '2XL', '3XL', '4XL'];

export default function InventoryPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Tops' as ProductCategory,
    size: 'Medium',
    color: '',
    description: '',
    price: '',
    stock: '',
    imageUrl: 'https://picsum.photos/seed/hadr-new/400/400'
  });

  // Guard the query with authentication state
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
      setFormData({ 
        name: '', 
        sku: '',
        category: 'Tops', 
        size: 'Medium', 
        color: '',
        description: '',
        price: '', 
        stock: '', 
        imageUrl: 'https://picsum.photos/seed/hadr-new/400/400' 
      });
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
    toast({ title: "Product Updated", description: `${editingProduct.name} changes saved.` });
    setEditingProduct(null);
  };

  const seedStore = () => {
    INITIAL_PRODUCTS.forEach(p => handleAddProduct(p));
    toast({ title: "Database Seeded", description: "Initial HadriCo inventory has been uploaded." });
  };

  const handleDelete = (id: string) => {
    const docRef = doc(db, 'products', id);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Product Removed", description: "Item has been deleted from inventory." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white">Inventory Management</h1>
            <p className="text-sm text-muted-foreground">Manage your stock levels and product details</p>
          </div>
          <div className="flex items-center gap-2">
            {user?.email === 'admin@hadrico.ph' && (products?.length === 0 || !products) && (
              <Button variant="outline" className="gap-2 border-primary/50 text-primary" onClick={seedStore}>
                <Database className="size-4" />
                Seed Store
              </Button>
            )}
            <Button variant="outline" className="gap-2">
              <Download className="size-4" />
              Export
            </Button>
            <Dialog open={isAdding} onOpenChange={setIsAdding}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-primary text-black font-bold">
                  <Plus className="size-4" />
                  Add New Product
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] bg-card border-white/10 max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="text-white">Add New Product</DialogTitle>
                  <DialogDescription>Enter detailed product information for your live inventory.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="name" className="text-white">Product Name</Label>
                      <Input 
                        id="name" 
                        placeholder="e.g. Sage Green Oversized Shirt" 
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="bg-background border-white/10"
                      />
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="sku" className="text-white">SKU Number</Label>
                      <div className="relative">
                        <Hash className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                        <Input 
                          id="sku" 
                          placeholder="HD-12345" 
                          value={formData.sku}
                          onChange={(e) => setFormData({...formData, sku: e.target.value})}
                          className="bg-background border-white/10 pl-9"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="category" className="text-white">Category</Label>
                      <Select 
                        value={formData.category} 
                        onValueChange={(val: ProductCategory) => setFormData({...formData, category: val})}
                      >
                        <SelectTrigger id="category" className="bg-background border-white/10">
                          <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent className="bg-card">
                          {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid gap-2">
                      <Label htmlFor="size" className="text-white">Size</Label>
                      <Select 
                        value={formData.size} 
                        onValueChange={(val: string) => setFormData({...formData, size: val})}
                      >
                        <SelectTrigger id="size" className="bg-background border-white/10">
                          <SelectValue placeholder="Select Size" />
                        </SelectTrigger>
                        <SelectContent className="bg-card">
                          {SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label htmlFor="color" className="text-white">Color</Label>
                      <div className="relative">
                        <Palette className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                        <Input 
                          id="color" 
                          placeholder="e.g. Sage Green" 
                          value={formData.color}
                          onChange={(e) => setFormData({...formData, color: e.target.value})}
                          className="bg-background border-white/10 pl-9"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid gap-2">
                        <Label htmlFor="price" className="text-white">Price (₱)</Label>
                        <Input 
                          id="price" 
                          type="number" 
                          placeholder="0.00" 
                          value={formData.price}
                          onChange={(e) => setFormData({...formData, price: e.target.value})}
                          className="bg-background border-white/10"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="stock" className="text-white">Stock</Label>
                        <Input 
                          id="stock" 
                          type="number" 
                          placeholder="0" 
                          value={formData.stock}
                          onChange={(e) => setFormData({...formData, stock: e.target.value})}
                          className="bg-background border-white/10"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="description" className="text-white">Description</Label>
                    <Textarea 
                      id="description" 
                      placeholder="Enter product details, material info, etc." 
                      value={formData.description}
                      onChange={(e) => setFormData({...formData, description: e.target.value})}
                      className="bg-background border-white/10 min-h-[100px]"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={() => handleAddProduct()} className="bg-primary text-black font-bold w-full">Save Product to Inventory</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Card className="border-white/5 bg-card shadow-xl overflow-hidden">
          <CardHeader className="pb-3 flex flex-row items-center justify-between space-y-0 bg-white/[0.02] border-b border-white/5">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input 
                placeholder="Search inventory (name, category, sku)..." 
                className="pl-10 bg-background border-white/10 text-white"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-white">
              <Filter className="size-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Syncing products...</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="w-[80px] text-muted-foreground">Image</TableHead>
                    <TableHead className="text-muted-foreground">Product</TableHead>
                    <TableHead className="text-muted-foreground">SKU</TableHead>
                    <TableHead className="text-muted-foreground">Category</TableHead>
                    <TableHead className="text-muted-foreground">Specs</TableHead>
                    <TableHead className="text-right text-muted-foreground">Price</TableHead>
                    <TableHead className="text-center text-muted-foreground">Stock</TableHead>
                    <TableHead className="text-right text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts?.map((product) => (
                    <TableRow key={product.id} className="border-white/5 hover:bg-white/[0.02]">
                      <TableCell>
                        <div className="size-10 rounded-md bg-secondary overflow-hidden">
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full" />
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-white">
                        <div className="flex flex-col">
                          <span>{product.name}</span>
                          {product.color && <span className="text-[10px] text-muted-foreground">{product.color}</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">{product.sku || 'N/A'}</TableCell>
                      <TableCell className="text-muted-foreground">{product.category}</TableCell>
                      <TableCell className="text-muted-foreground text-[10px] uppercase">
                        Size {product.size}
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">₱{product.price.toLocaleString()}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={product.stock < 10 ? "destructive" : "secondary"} className="font-bold">
                          {product.stock}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-8 text-primary hover:bg-primary/10"
                            onClick={() => setEditingProduct(product)}
                          >
                            <Edit className="size-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-8 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDelete(product.id)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!isLoading && filteredProducts?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={8} className="h-48 text-center text-muted-foreground">
                        <div className="flex flex-col items-center gap-3">
                          <ShoppingBag className="size-8 opacity-20" />
                          <p>No products found in inventory.</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingProduct} onOpenChange={(open) => !open && setEditingProduct(null)}>
        <DialogContent className="sm:max-w-[600px] bg-card border-white/10 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white">Edit Product</DialogTitle>
            <DialogDescription>Update inventory details for this item.</DialogDescription>
          </DialogHeader>
          {editingProduct && (
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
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
                  <Input 
                    id="edit-sku" 
                    value={editingProduct.sku || ''}
                    onChange={(e) => setEditingProduct({...editingProduct, sku: e.target.value})}
                    className="bg-background border-white/10"
                  />
                </div>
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
                  <Select 
                    value={editingProduct.size} 
                    onValueChange={(val: string) => setEditingProduct({...editingProduct, size: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card">
                      {SIZES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-color" className="text-white">Color</Label>
                  <Input 
                    id="edit-color" 
                    value={editingProduct.color || ''}
                    onChange={(e) => setEditingProduct({...editingProduct, color: e.target.value})}
                    className="bg-background border-white/10"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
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
              <div className="grid gap-2">
                <Label htmlFor="edit-description" className="text-white">Description</Label>
                <Textarea 
                  id="edit-description" 
                  value={editingProduct.description || ''}
                  onChange={(e) => setEditingProduct({...editingProduct, description: e.target.value})}
                  className="bg-background border-white/10 min-h-[100px]"
                />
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
