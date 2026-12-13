'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Edit,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { collection, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Product, ProductVariant } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useDebounce } from '@/hooks/use-debounce';
import { logActivity } from '@/lib/commerce-service';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import { formatPHP } from '@/lib/format';
import { compressImageFile } from '@/lib/image-utils';
import { generateSKU, getTotalVariantStock } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';

interface ProductFormState {
  id?: string;
  name: string;
  sku: string;
  barcode: string;
  category: string;
  collectionTag: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  lowStockThreshold: string;
  description: string;
  materialCare: string;
  images: string[];
  featured: boolean;
  newArrival: boolean;
  bestSeller: boolean;
  trending: boolean;
  isVisible: boolean;
  status: 'Active' | 'Draft' | 'Archived';
  variants: ProductVariant[];
}

const PAGE_SIZE = 20;

const emptyVariant = (baseSku = 'HDR'): ProductVariant => ({
  id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  size: 'M',
  color: 'Obsidian Black',
  sku: `${baseSku}-M-BLK`,
  stock: 10,
});

const createEmptyForm = (): ProductFormState => ({
  name: '',
  sku: '',
  barcode: '',
  category: 'Tops',
  collectionTag: 'Core Essentials',
  price: '',
  compareAtPrice: '',
  costPrice: '',
  lowStockThreshold: '5',
  description: '',
  materialCare: '',
  images: [],
  featured: false,
  newArrival: true,
  bestSeller: false,
  trending: false,
  isVisible: true,
  status: 'Active',
  variants: [emptyVariant('HDR')],
});

export default function AdminProductsPage() {
  const db = useFirestore();
  const { userEmail, role, permissions } = useStaffAccess();
  const { products, categories: dbCategories, isProductsLoading } = useAdminData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [form, setForm] = useState<ProductFormState>(createEmptyForm());

  const categoriesList = useMemo(() => {
    const names = dbCategories.map((c) => c.name);
    return names.length > 0 ? names : DEFAULT_CATEGORIES.map((c) => c.name);
  }, [dbCategories]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, debouncedSearch, categoryFilter]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter]);

  const paginatedProducts = useMemo(
    () => filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredProducts, page]
  );

  const openCreateModal = () => {
    setForm(createEmptyForm());
    setImageUrlInput('');
    setDialogOpen(true);
  };

  const openEditModal = (p: Product) => {
    const existingImages = Array.from(
      new Set([...(p.imageUrl ? [p.imageUrl] : []), ...(p.images || [])].filter(Boolean))
    );
    const existingVariants: ProductVariant[] =
      p.variants && p.variants.length > 0
        ? p.variants
        : [
            {
              id: `default-${p.id}`,
              size: p.size || 'OS',
              color: p.color || 'Standard',
              sku: p.sku || `${p.id.slice(0, 6).toUpperCase()}-STD`,
              stock: p.stock || 0,
              costPrice: p.costPrice,
            },
          ];

    setForm({
      id: p.id,
      name: p.name,
      sku: p.sku || '',
      barcode: p.barcode || '',
      category: p.category || 'Tops',
      collectionTag: p.collectionTag || '',
      price: String(p.price ?? ''),
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      costPrice: p.costPrice !== undefined ? String(p.costPrice) : '',
      lowStockThreshold: String(p.lowStockThreshold ?? 5),
      description: p.description || '',
      materialCare: p.materialCare || '',
      images: existingImages,
      featured: Boolean(p.featured),
      newArrival: Boolean(p.newArrival),
      bestSeller: Boolean(p.bestSeller),
      trending: Boolean(p.trending),
      isVisible: p.isVisible !== false,
      status: p.status || 'Active',
      variants: existingVariants,
    });
    setImageUrlInput('');
    setDialogOpen(true);
  };

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      const compressed = await Promise.all(
        files.slice(0, 5).map((f) => compressImageFile(f, 960, 0.78))
      );
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...compressed].slice(0, 8),
      }));
    } catch {
      toast({ variant: 'destructive', title: 'Upload Failed', description: 'Invalid image file.' });
    }
  };

  const handleAddImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, imageUrlInput.trim()].slice(0, 8),
    }));
    setImageUrlInput('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.name.trim() || !form.price) {
      toast({ variant: 'destructive', title: 'Missing Fields', description: 'Name and price are required.' });
      return;
    }
    if (form.variants.length === 0) {
      toast({ variant: 'destructive', title: 'Variants Required', description: 'Add at least one size/color variant.' });
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const baseSku = form.sku.trim() || generateSKU(form.category, form.name);
      const normalizedVariants = form.variants.map((v, i) => ({
        ...v,
        id: v.id || `var-${Date.now()}-${i}`,
        size: v.size.trim() || 'OS',
        color: v.color.trim() || 'Standard',
        sku: v.sku.trim() || `${baseSku}-${(v.size || 'OS').toUpperCase()}-${i + 1}`,
        stock: Math.max(0, Number(v.stock) || 0),
        costPrice: Number(form.costPrice) || v.costPrice || 0,
      }));

      const totalStock = getTotalVariantStock(normalizedVariants);
      const uniqueSizes = Array.from(new Set(normalizedVariants.map((v) => v.size)));
      const uniqueColors = Array.from(new Set(normalizedVariants.map((v) => v.color)));

      const docRef = form.id
        ? doc(db, 'products', form.id)
        : doc(collection(db, 'products'));

      const payload: Partial<Product> = {
        id: docRef.id,
        name: form.name.trim(),
        sku: baseSku,
        barcode: form.barcode.trim(),
        category: form.category,
        collectionTag: form.collectionTag.trim(),
        price: Number(form.price) || 0,
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        costPrice: Number(form.costPrice) || 0,
        stock: totalStock,
        lowStockThreshold: Math.max(0, Number(form.lowStockThreshold) || 5),
        size: normalizedVariants[0]?.size || 'OS',
        color: normalizedVariants[0]?.color || 'Standard',
        sizes: uniqueSizes,
        colors: uniqueColors,
        description: form.description.trim(),
        materialCare: form.materialCare.trim(),
        imageUrl: form.images[0] || '',
        images: form.images,
        featured: form.featured,
        newArrival: form.newArrival,
        bestSeller: form.bestSeller,
        trending: form.trending,
        isVisible: form.isVisible,
        status: form.status,
        variants: normalizedVariants,
        updatedAt: nowIso,
        ...(form.id ? {} : { createdAt: nowIso, salesCount: 0 }),
      };

      await setDoc(docRef, payload, { merge: true });

      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: form.id ? 'Updated Product' : 'Created Product',
        module: 'Products',
        targetId: docRef.id,
        targetLabel: form.name.trim(),
        details: `${normalizedVariants.length} variants · Total Stock: ${totalStock}`,
      });

      toast({
        title: form.id ? 'Product Updated' : 'Product Created',
        description: `${form.name} saved with ${normalizedVariants.length} variant(s).`,
      });
      setDialogOpen(false);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Verify permissions or image size.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (p: Product) => {
    const next = !(p.isVisible !== false);
    await updateDoc(doc(db, 'products', p.id), {
      isVisible: next,
      updatedAt: new Date().toISOString(),
    });
    toast({ title: next ? 'Product Visible' : 'Product Hidden' });
  };

  const handleArchiveProduct = async (p: Product) => {
    const nextStatus = p.status === 'Archived' ? 'Active' : 'Archived';
    await updateDoc(doc(db, 'products', p.id), {
      status: nextStatus,
      isVisible: nextStatus === 'Active',
      updatedAt: new Date().toISOString(),
    });
    toast({ title: nextStatus === 'Archived' ? 'Product Archived' : 'Product Restored' });
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!confirm(`Permanently delete "${p.name}"?`)) return;
    await deleteDoc(doc(db, 'products', p.id));
    await logActivity(db, {
      actorEmail: userEmail,
      actorRole: role,
      action: 'Deleted Product',
      module: 'Products',
      targetId: p.id,
      targetLabel: p.name,
    });
    toast({ title: 'Product Deleted' });
  };

  if (!permissions.canManageProducts) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to manage products.
      </div>
    );
  }

  if (isProductsLoading && products.length === 0) {
    return <TablePageSkeleton columns={6} rows={8} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Products Catalog</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Manage variants, pricing, cost of goods, images, and merchandising tags
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className="rounded-full bg-[#111111] text-white hover:bg-[#292929] h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> Add Product
        </Button>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by product name, SKU, or barcode..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Categories</SelectItem>
            {categoriesList.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      <Card className="bg-white border-[#111111]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F5F5F3]">
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Variants</TableHead>
                <TableHead className="text-right">Price / Cost</TableHead>
                <TableHead className="text-center">Total Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-xs text-[#292929]/60">
                    No products found.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedProducts.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <img
                          src={p.imageUrl || 'https://placehold.co/80x80?text=H'}
                          alt={p.name}
                          loading="lazy"
                          className="size-12 rounded-lg object-cover bg-[#F5F5F3] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm truncate max-w-[220px]">{p.name}</p>
                          <p className="text-[11px] font-mono text-[#292929]/55">
                            {p.sku || 'NO-SKU'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs font-medium">{p.category}</TableCell>
                    <TableCell className="text-xs">
                      {p.variants?.length || 1} variant(s)
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      <p className="font-bold">{formatPHP(p.price)}</p>
                      <p className="text-[#292929]/55">Cost: {formatPHP(p.costPrice || 0)}</p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        className={
                          p.stock <= 0
                            ? 'bg-red-100 text-red-700'
                            : p.stock <= (p.lowStockThreshold ?? 5)
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }
                      >
                        {p.stock}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge
                          variant={p.isVisible !== false ? 'default' : 'secondary'}
                          className="text-[10px]"
                        >
                          {p.status === 'Archived'
                            ? 'Archived'
                            : p.isVisible !== false
                              ? 'Visible'
                              : 'Hidden'}
                        </Badge>
                        {p.featured && (
                          <Star className="size-3.5 text-[#C6B293] fill-current inline" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Toggle visibility"
                          onClick={() => handleToggleVisibility(p)}
                        >
                          {p.isVisible !== false ? (
                            <Eye className="size-4" />
                          ) : (
                            <EyeOff className="size-4 text-[#292929]/40" />
                          )}
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => openEditModal(p)}>
                          <Edit className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Archive / Unarchive"
                          onClick={() => handleArchiveProduct(p)}
                        >
                          <Archive className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteProduct(p)}
                          className="text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <PaginationControls
          page={page}
          totalItems={filteredProducts.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-4xl bg-white max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Product' : 'Add New Product'}</DialogTitle>
            <DialogDescription className="text-xs">
              Configure pricing, COGS, multi-image gallery, and variant inventory.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveProduct} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Product Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="HadriCo Heavyweight Tee"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoriesList.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Base SKU</Label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, sku: generateSKU(form.category, form.name) })
                    }
                    className="text-[11px] font-semibold text-[#9B8463] hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="size-3" /> Auto-Generate
                  </button>
                </div>
                <Input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                  placeholder="HDR-TOP-001"
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Barcode (Optional)</Label>
                <Input
                  value={form.barcode}
                  onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  placeholder="480001001001"
                  className="font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Selling Price (₱) *</Label>
                <Input
                  type="number"
                  required
                  min="0"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Compare-At / Regular (₱)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.compareAtPrice}
                  onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Cost Price / COGS (₱)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Low Stock Threshold</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <Label className="text-xs">Product Images (First image is primary)</Label>
              <div className="flex flex-wrap gap-3">
                {form.images.map((img, idx) => (
                  <div key={idx} className="relative size-20 rounded-xl overflow-hidden border">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          images: form.images.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-1 right-1 size-5 rounded-full bg-black/75 text-white flex items-center justify-center"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                <label className="size-20 rounded-xl border border-dashed border-[#111111]/25 flex flex-col items-center justify-center cursor-pointer hover:bg-[#F5F5F3] text-[10px] font-medium text-center p-1">
                  <Upload className="size-4 mb-1" />
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleUploadImages}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Input
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste HTTPS image URL..."
                  className="text-xs"
                />
                <Button type="button" variant="outline" onClick={handleAddImageUrl}>
                  Add URL
                </Button>
              </div>
            </div>

            <div className="space-y-3 p-4 rounded-xl bg-[#F5F5F3]">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Variant Inventory (Size &amp; Color)
                  </h3>
                  <p className="text-[11px] text-[#292929]/65">
                    Each size &amp; color combination maintains its own stock count.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      variants: [...form.variants, emptyVariant(form.sku || 'HDR')],
                    })
                  }
                  className="bg-white text-xs"
                >
                  <Plus className="size-3.5 mr-1" /> Add Variant
                </Button>
              </div>

              <div className="space-y-2">
                {form.variants.map((v, idx) => (
                  <div
                    key={v.id}
                    className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-lg"
                  >
                    <div className="col-span-3">
                      <Input
                        placeholder="Size (S/M/L)"
                        value={v.size}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, size: e.target.value };
                          setForm({ ...form, variants: next });
                        }}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        placeholder="Color"
                        value={v.color}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, color: e.target.value };
                          setForm({ ...form, variants: next });
                        }}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        placeholder="Variant SKU"
                        value={v.sku}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, sku: e.target.value.toUpperCase() };
                          setForm({ ...form, variants: next });
                        }}
                        className="h-9 text-xs font-mono"
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={v.stock}
                        onChange={(e) => {
                          const next = [...form.variants];
                          next[idx] = { ...v, stock: Math.max(0, Number(e.target.value)) };
                          setForm({ ...form, variants: next });
                        }}
                        className="h-9 text-xs font-bold"
                      />
                    </div>
                    <div className="col-span-1 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={form.variants.length === 1}
                        onClick={() =>
                          setForm({
                            ...form,
                            variants: form.variants.filter((_, i) => i !== idx),
                          })
                        }
                        className="size-8 text-red-600"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Product Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="min-h-[85px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Material &amp; Care</Label>
                <Textarea
                  value={form.materialCare}
                  onChange={(e) => setForm({ ...form, materialCare: e.target.value })}
                  className="min-h-[85px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-xl border border-[#111111]/10">
              {[
                { key: 'isVisible', label: 'Storefront Visible' },
                { key: 'featured', label: 'Featured' },
                { key: 'newArrival', label: 'New Arrival' },
                { key: 'bestSeller', label: 'Best Seller' },
                { key: 'trending', label: 'Trending' },
              ].map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center gap-2 text-xs font-medium cursor-pointer"
                >
                  <Switch
                    checked={Boolean(form[toggle.key as keyof ProductFormState])}
                    onCheckedChange={(checked) =>
                      setForm({ ...form, [toggle.key]: checked })
                    }
                  />
                  {toggle.label}
                </label>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#111111] text-white hover:bg-[#292929] px-8"
              >
                {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                {form.id ? 'Update Product' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
