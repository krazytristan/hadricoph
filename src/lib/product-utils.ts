import { Product, ProductVariant, StoreSettings } from '@/app/types';

export function getProductVariants(product: Product): ProductVariant[] {
  if (product.variants && product.variants.length > 0) {
    return product.variants.map((v) => ({
      ...v,
      color: v.color || product.color || 'Default',
      sku: v.sku || `${product.sku || 'HDR'}-${v.size}`,
      stock: Number(v.stock) || 0,
    }));
  }
  return [
    {
      id: `default-${product.id}`,
      size: product.size || 'OS',
      color: product.color || 'Standard',
      sku: product.sku || `HDR-${product.id.slice(0, 6).toUpperCase()}`,
      stock: Number(product.stock) || 0,
      costPrice: product.costPrice,
    },
  ];
}

export function getTotalVariantStock(variants: ProductVariant[]): number {
  return variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0);
}

export function getVariantStock(product: Product, variantId?: string): number {
  if (!variantId) return Math.max(0, Number(product.stock) || 0);
  const variants = getProductVariants(product);
  const match = variants.find((v) => v.id === variantId);
  return match ? Math.max(0, Number(match.stock) || 0) : Math.max(0, Number(product.stock) || 0);
}

export function getUniqueSizes(product: Product): string[] {
  const variants = getProductVariants(product);
  const set = new Set<string>(variants.map((v) => v.size).filter(Boolean));
  if (set.size === 0 && product.sizes?.length) {
    product.sizes.forEach((s) => set.add(s));
  }
  if (set.size === 0 && product.size) {
    set.add(product.size);
  }
  return Array.from(set);
}

export function getUniqueColors(product: Product): string[] {
  const variants = getProductVariants(product);
  const set = new Set<string>(variants.map((v) => v.color).filter(Boolean));
  if (set.size === 0 && product.colors?.length) {
    product.colors.forEach((c) => set.add(c));
  }
  if (set.size === 0 && product.color) {
    set.add(product.color);
  }
  return Array.from(set);
}

export function getProductImages(product?: Product | null): string[] {
  if (!product) return [];
  const list = [
    ...(product.imageUrl ? [product.imageUrl] : []),
    ...(product.images || []),
  ].filter(Boolean);
  return Array.from(new Set(list));
}

export function isProductVisible(product: Product): boolean {
  if (product.isVisible === false) return false;
  if (product.status === 'Archived' || product.status === 'Draft') return false;
  return true;
}

export function getLowStockThreshold(product: Product, settings?: StoreSettings): number {
  return product.lowStockThreshold ?? settings?.lowStockThreshold ?? 5;
}

export function generateSKU(category: string, name: string, suffix?: string): string {
  const catCode = (category || 'GEN').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'GEN';
  const nameCode = (name || 'ITEM')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 4)
    .toUpperCase() || 'ITEM';
  const rand = suffix || Math.floor(100 + Math.random() * 900).toString();
  return `HDR-${catCode}-${nameCode}-${rand}`;
}
