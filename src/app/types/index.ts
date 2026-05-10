
export type ProductCategory = 'Tops' | 'Bottoms' | 'Accessories' | 'Outerwear' | 'Footwear';
export type UserRole = 'Admin' | 'Manager' | 'Sales Associate' | 'Customer';
export type OrderStatus = 'Completed' | 'Pending' | 'Processing' | 'Refunded' | 'Cancelled';

export interface Product {
  id: string;
  name: string;
  sku?: string;
  category: ProductCategory;
  price: number; // Current selling price
  compareAtPrice?: number; // Original price before discount
  stock: number;
  size: string;
  color?: string;
  description?: string;
  imageUrl: string;
  featured?: boolean;
  createdAt?: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  status: 'Active' | 'Inactive';
  requiresPasswordReset?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SalesTransaction {
  id: string;
  transactionDateTime: string;
  staffMemberId: string;
  customerId?: string; // Linked Society Member
  customerName?: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  totalQuantity: number;
  paymentType: 'Cash' | 'Card' | 'GCash' | 'Maya' | 'Online';
  status: OrderStatus;
  amountTendered?: number;
  changeDue?: number;
  referenceNumber?: string;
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
  staffMemberId: string;
  customerId?: string;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  location: string;
  role: string;
  customerId?: string;
  createdAt: string;
}

export interface Sale extends SalesTransaction {
  items: CartItem[];
}
