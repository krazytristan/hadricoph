export type ProductCategory = 'Tops' | 'Bottoms' | 'Accessories' | 'Outerwear' | 'Footwear' | (string & {});

export type StaffRole = 'Admin' | 'Manager' | 'Cashier' | 'Sales Associate' | 'Inventory Staff';
export type UserRole = StaffRole | 'Customer';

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
  | 'Completed'; // POS completed transactions

export type PaymentMethod = 'Cash' | 'Card' | 'GCash' | 'Maya' | 'Bank Transfer' | 'COD';
export type PaymentStatus = 'Unpaid' | 'Pending Verification' | 'Paid' | 'Rejected' | 'Refunded';
export type OrderChannel = 'Online' | 'POS';

export interface ProductVariant {
  id: string;
  size: string;
  color: string;
  sku: string;
  stock: number;
  price?: number; // Optional variant override price
  costPrice?: number;
}

export interface Product {
  id: string;
  name: string;
  slug?: string;
  sku?: string;
  barcode?: string;
  category: ProductCategory;
  categoryId?: string;
  collectionTag?: string;
  price: number;
  compareAtPrice?: number | null;
  costPrice?: number;
  stock: number; // Global stock or sum of all variant stocks
  lowStockThreshold?: number;
  size: string;
  color?: string;
  sizes?: string[];
  colors?: string[];
  description?: string;
  materialCare?: string;
  imageUrl: string;
  images?: string[];
  featured?: boolean;
  newArrival?: boolean;
  bestSeller?: boolean;
  trending?: boolean;
  isVisible?: boolean;
  status?: 'Active' | 'Draft' | 'Archived';
  variants?: ProductVariant[];
  salesCount?: number;
  ratingAverage?: number;
  reviewCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CartItem {
  cartItemId: string; // `${productId}__${variantId || 'default'}`
  id: string; // productId (kept as `id` for backward compatibility)
  productId: string;
  variantId?: string;
  name: string;
  sku?: string;
  category: ProductCategory;
  price: number;
  compareAtPrice?: number | null;
  costPrice?: number;
  stock: number; // Available stock for the chosen variant/product
  size: string;
  color?: string;
  imageUrl: string;
  quantity: number;
  selectedVariantId?: string;
}

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  role: StaffRole;
  status: 'Active' | 'Inactive';
  requiresPasswordReset?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingInfo {
  id?: string;
  label?: string;
  firstName: string;
  lastName: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  province: string;
  postalCode: string;
  phoneNumber: string;
  deliveryInstructions?: string;
  isDefault?: boolean;
}

export interface Customer {
  id: string; // lowercase email
  uid?: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  totalSpent?: number;
  orderCount?: number;
  lastOrderAt?: string;
  addresses?: ShippingInfo[];
  status?: 'Active' | 'Pending' | 'Suspended' | 'Disabled';
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserAccount {
  id: string; // uid
  uid: string;
  firstName?: string;
  lastName?: string;
  email: string;
  displayName?: string;
  phoneNumber?: string;
  photoURL?: string;
  address?: ShippingInfo | null;
  addresses?: ShippingInfo[];
  role: UserRole;
  accountStatus?: 'Active' | 'Pending' | 'Suspended' | 'Disabled';
  customerId?: string;
  staffId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStatusHistoryEntry {
  status: OrderStatus;
  note?: string;
  updatedBy: string;
  timestamp: string;
}

export interface SalesItem {
  id: string;
  salesTransactionId: string;
  productId?: string;
  productVariantId: string;
  productName: string;
  sku?: string;
  category?: string;
  imageUrl?: string;
  variantDetails: string;
  size?: string;
  color?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  itemDiscountAmount: number;
  itemTotal: number;
  staffMemberId?: string;
}

export interface SalesTransaction {
  id: string;
  orderNumber?: string;
  type: OrderChannel;
  transactionDateTime: string;
  updatedAt?: string;
  staffMemberId?: string;
  staffName?: string;
  customerId?: string | null;
  customerUid?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount?: number;
  shippingFee?: number;
  shippingMethod?: 'Standard' | 'Express' | 'Store Pickup';
  trackingNumber?: string | null;
  totalAmount: number;
  totalCost?: number;
  refundedAmount?: number;
  totalQuantity: number;
  paymentType: PaymentMethod;
  paymentStatus?: PaymentStatus;
  status: OrderStatus;
  amountTendered?: number;
  changeDue?: number;
  referenceNumber?: string | null;
  proofOfPaymentId?: string | null;
  proofOfPaymentUrl?: string | null;
  voucherApplied?: string | null;
  discountId?: string | null;
  shippingInfo?: ShippingInfo;
  notes?: string;
  items?: SalesItem[];
  statusHistory?: OrderStatusHistoryEntry[];
  restockedOnCancel?: boolean;
  sourceCollection?: 'orders' | 'salesTransactions';
}

export interface PaymentVerificationHistoryEntry {
  status: PaymentStatus | 'Awaiting Proof' | 'Pending Collection';
  note: string;
  actor: string;
  timestamp: string;
}

export interface PaymentRecord {
  id: string; // orderId
  orderId: string;
  orderNumber: string;
  customerUid?: string | null;
  customerEmail: string;
  method: PaymentMethod;
  expectedAmount: number;
  verifiedAmount: number;
  status: PaymentStatus | 'Awaiting Proof' | 'Pending Collection';
  referenceNumber?: string | null;
  proofOfPaymentId?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  rejectionReason?: string | null;
  verificationHistory: PaymentVerificationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentProof {
  id: string; // orderId
  orderId: string;
  orderNumber: string;
  customerEmail: string;
  method: PaymentMethod;
  referenceNumber: string;
  proofImageDataUrl?: string;
  notes?: string;
  status: 'Pending' | 'Verified' | 'Rejected';
  rejectionReason?: string;
  submittedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface OrderTracking {
  id: string; // orderNumber
  orderNumber: string;
  orderId: string;
  maskedEmail: string;
  status: OrderStatus;
  paymentType: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingMethod?: string;
  trackingNumber?: string | null;
  totalAmount: number;
  itemCount: number;
  itemsSummary: Array<{
    productName: string;
    variantDetails: string;
    quantity: number;
    itemTotal: number;
  }>;
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type InventoryMovementType =
  | 'Restock'
  | 'Online Sale'
  | 'POS Sale'
  | 'Adjustment'
  | 'Return'
  | 'Damaged'
  | 'Cancellation Restock'
  | 'Initial Stock';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  variantId?: string;
  variantLabel?: string;
  sku?: string;
  type: InventoryMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  reason?: string;
  performedBy: string;
  createdAt: string;
}

export interface Discount {
  id: string;
  code: string;
  name: string;
  description?: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  startsAt?: string;
  expiresAt?: string | null;
  isActive: boolean;
  channel: 'all' | 'online' | 'pos';
  createdAt: string;
  updatedAt?: string;
}

export type ExpenseCategory =
  | 'Inventory Purchase'
  | 'Rent & Utilities'
  | 'Staff Payroll'
  | 'Marketing & Shoot'
  | 'Packaging & Logistics'
  | 'Equipment & POS'
  | 'Other';

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentMethod: string;
  vendor?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  transactionId: string;
  orderNumber?: string;
  channel: OrderChannel;
  amount: number;
  reason: string;
  restockItems: boolean;
  items?: Array<{
    productId: string;
    variantId?: string;
    productName: string;
    variantDetails: string;
    quantity: number;
    amount: number;
  }>;
  processedBy: string;
  approvedBy?: string;
  status: 'Completed' | 'Approved';
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  module:
    | 'Auth'
    | 'Products'
    | 'Categories'
    | 'Inventory'
    | 'POS'
    | 'Orders'
    | 'Customers'
    | 'Discounts'
    | 'Expenses'
    | 'Refunds'
    | 'Staff'
    | 'Settings'
    | 'Testimonials'
    | 'Lookbook'
    | 'Homepage';
  targetId?: string;
  targetLabel?: string;
  details?: string;
  createdAt: string;
}

export interface StoreSettings {
  id: string; // 'default'
  storeName: string;
  tagline: string;
  logoUrl?: string;
  address: string;
  city: string;
  province: string;
  phone: string;
  email: string;
  instagramHandle: string;
  facebookHandle: string;
  tiktokHandle: string;
  currency: string;
  currencySymbol: string;
  timezone: string;
  standardShippingFee: number;
  expressShippingFee: number;
  freeShippingThreshold: number;
  taxEnabled: boolean;
  taxRate: number; // e.g., 12 for 12% VAT
  taxInclusive: boolean;
  receiptHeader: string;
  receiptFooter: string;
  invoicePrefix: string;
  posPrefix: string;
  lowStockThreshold: number;
  allowGuestCheckout: boolean;
  restockOnCancel: boolean;
  restockOnRefund: boolean;
  orderPolicy: string;
  returnPolicy: string;
  paymentMethods: {
    codEnabled: boolean;
    gcashEnabled: boolean;
    gcashAccountName: string;
    gcashNumber: string;
    bankTransferEnabled: boolean;
    bankName: string;
    bankAccountName: string;
    bankAccountNumber: string;
    mayaEnabled: boolean;
    cardEnabled: boolean;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerEmail: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase?: boolean;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  location: string;
  role: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
  source?: string;
}

export type LookbookPublishStatus = 'Draft' | 'Scheduled' | 'Published' | 'Archived';
export type LookbookLayoutType = 'editorial' | 'portrait' | 'landscape' | 'fullwidth' | 'asymmetrical';
export type LookbookAspectRatio = '3/4' | '4/5' | '16/9' | '1/1' | '2/3';
export type HotspotPinStyle = 'pulse-dot' | 'minimal-ring' | 'numbered' | 'plus';
export type LookbookGalleryMode = 'editorial-mix' | 'masonry' | 'clean-grid';

export interface LookbookCampaign {
  id: string;
  title: string;
  slug: string;
  subtitle?: string;
  description?: string;
  season?: string;
  collectionId?: string;
  coverImageUrl: string;
  heroTagline?: string;
  featuredProductIds?: string[];
  status: LookbookPublishStatus;
  publishedAt?: string | null;
  scheduledAt?: string | null;
  isFeatured: boolean;
  isVisible: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface LookbookCollection {
  id: string;
  name: string;
  slug: string;
  description?: string;
  coverImageUrl?: string;
  categoryId?: string;
  filterTag?: string;
  status: 'Draft' | 'Published' | 'Archived';
  isFeatured: boolean;
  isVisible: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface LookbookLook {
  id: string;
  title: string;
  slug: string;
  lookNumber: number;
  subtitle?: string;
  description?: string;
  stylistNotes?: string;
  campaignId: string;
  collectionId?: string;
  primaryImageUrl: string;
  images: string[];
  mediaIds?: string[];
  layoutType: LookbookLayoutType;
  aspectRatio?: LookbookAspectRatio;
  status: LookbookPublishStatus;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  isFeatured: boolean;
  isVisible: boolean;
  displayOrder: number;
  tags?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface LookbookMedia {
  id: string;
  title: string;
  altText?: string;
  imageUrl: string;
  mimeType?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  campaignId?: string;
  lookId?: string;
  tags?: string[];
  uploadedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface LookbookHotspot {
  id: string;
  lookId: string;
  imageIndex: number;
  productId: string;
  xPercent: number;
  yPercent: number;
  pinStyle: HotspotPinStyle;
  label?: string;
  pulseEnabled: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface LookbookLookProduct {
  id: string;
  lookId: string;
  productId: string;
  roleLabel?: string;
  displayOrder: number;
  isRequiredInOutfit?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface LookbookDisplaySettings {
  id: string; // 'default'
  heroTitle: string;
  heroTagline?: string;
  heroSubtitle: string;
  heroIntro?: string;
  heroSeasonLabel: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  featuredCampaignId?: string;
  heroCategoryOrder?: string[];
  heroHotspotProductIds?: string[];
  showParallax: boolean;
  showScrollIndicator: boolean;
  galleryLayout: LookbookGalleryMode;
  enableHotspots: boolean;
  enableShopTheLook: boolean;
  defaultPinStyle: HotspotPinStyle;
  animationIntensity: 'subtle' | 'editorial' | 'minimal';
  itemsPerPage: number;
  updatedAt?: string;
  updatedBy?: string;
}

export type HomepageHeroImageRole =
  | 'Main Campaign'
  | 'Fashion Details'
  | 'Streetwear'
  | 'Collection Details'
  | 'Lifestyle'
  | 'Seasonal Campaign';

export type HomepageImageFocalPoint = 'center' | 'top' | 'bottom' | 'left' | 'right';

export interface HomepageHeroImage {
  id: string;
  roleLabel: HomepageHeroImageRole;
  url: string;
  alt: string;
  focalPoint?: HomepageImageFocalPoint;
  href?: string;
  displayOrder: number;
}

export interface HomepageHeroHotspot {
  id: string;
  imageIndex: number;
  productId: string;
  xPercent: number;
  yPercent: number;
  pinStyle: HotspotPinStyle;
  label?: string;
}

export interface HomepageCampaignSlide {
  id: string;
  title: string;
  seasonLabel: string;
  headline: string;
  headlineAccent?: string;
  description: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  featuredCollection?: string;
  backgroundImageUrl?: string;
  backgroundAlt?: string;
  images: HomepageHeroImage[];
  hotspots: HomepageHeroHotspot[];
  status: LookbookPublishStatus;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  isEnabled: boolean;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface HomepageHeroSettings {
  id: string; // 'default'
  autoplay: boolean;
  autoplayIntervalMs: number;
  enableParallax: boolean;
  enableHotspots: boolean;
  showCampaignCounter: boolean;
  showScrollIndicator: boolean;
  updatedAt?: string;
  updatedBy?: string;
}
