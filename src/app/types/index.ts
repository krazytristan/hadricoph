export type ProductCategory = 'Tops' | 'Bottoms' | 'Accessories' | 'Outerwear' | 'Footwear';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  size: string;
  imageUrl: string;
  createdAt?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface SalesTransaction {
  id: string;
  transactionDateTime: string;
  staffMemberId: string;
  customerId?: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentType: 'Cash' | 'Card';
  status: 'Completed' | 'Pending' | 'Refunded';
}

export interface SalesItem {
  id: string;
  salesTransactionId: string;
  productVariantId: string;
  productName: string;
  variantDetails: string;
  quantity: number;
  unitPrice: number;
  itemDiscountAmount: number;
  itemTotal: number;
  staffMemberId: string; // Denormalized for security rules
  customerId?: string;   // Denormalized for security rules
}

export interface Sale extends SalesTransaction {
  items: CartItem[]; // For UI convenience
}
