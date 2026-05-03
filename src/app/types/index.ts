export type ProductCategory = 'Tops' | 'Bottoms' | 'Accessories' | 'Outerwear' | 'Footwear';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  size: string;
  imageUrl: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Sale {
  id: string;
  timestamp: Date;
  items: CartItem[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'Cash' | 'Card';
}