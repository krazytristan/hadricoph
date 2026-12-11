export type ProductCategory = 'Tops' | 'Bottoms' | 'Accessories' | 'Outerwear' | 'Footwear';
export type UserRole = 'Admin' | 'Manager' | 'Sales Associate' | 'Inventory Staff' | 'Customer';
export type OrderStatus = 
  | 'Pending' 
  | 'Awaiting Payment' 
  | 'Payment Verification' 
  | 'Confirmed' 
  | 'Processing' 
  | 'Ready to Ship' 
  | 'Shipped' 
  | 'Delivered' 
  | 'Cancelled' 
  | 'Refunded' 
  | 'Completed'; // For POS

export interface ProductVariant {
  id: string;
  size: string;
  color?: string;
  stock: number;
  sku?: string;
}

export interface Product {
  id: string;
  name: string;
  sku?: string; // Base SKU
  category: ProductCategory;
  price: number;
  compareAtPrice?: number;
  stock: number; // Global stock or sum of variants
  size: string; // Default or representative size
  color?: string;
  description?: string;
  imageUrl: string;
  images?: string[]; // Multiple images for premium detail
  featured?: boolean;
  newArrival?: boolean;
  bestSeller?: boolean;
  trending?: boolean;
  variants?: ProductVariant[];
  createdAt?: string;
}

export interface CartItem extends Product {
  quantity: number;
  selectedVariantId?: string;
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
  totalSpent?: number;
  orderCount?: number;
  addresses?: ShippingInfo[];
  createdAt: string;
}

export interface ShippingInfo {
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  province: string;
  postalCode: string;
  phoneNumber: string;
}

export interface SalesTransaction {
  id: string;
  type: 'Online' | 'POS';
  transactionDateTime: string;
  staffMemberId?: string; // For POS
  customerId?: string; // Email or ID
  subtotalAmount: number;
  discountAmount: number;
  shippingFee?: number;
  totalAmount: number;
  totalQuantity: number;
  paymentType: 'Cash' | 'Card' | 'GCash' | 'Maya' | 'Bank Transfer' | 'COD';
  status: OrderStatus;
  amountTendered?: number;
  changeDue?: number;
  referenceNumber?: string;
  proofOfPaymentUrl?: string; // For transfers
  voucherApplied?: string;
  shippingInfo?: ShippingInfo;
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
  staffMemberId?: string;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  location: string;
  role: string;
  createdAt: string;
}
