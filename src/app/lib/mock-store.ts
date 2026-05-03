import { Product, Sale } from '../types';

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'HadriCo Essential White Tee',
    category: 'Tops',
    price: 450,
    stock: 25,
    size: 'M',
    imageUrl: 'https://picsum.photos/seed/hadr-1/400/400'
  },
  {
    id: '2',
    name: 'Vintage Blue Slim Jeans',
    category: 'Bottoms',
    price: 1200,
    stock: 12,
    size: '32',
    imageUrl: 'https://picsum.photos/seed/hadr-2/400/400'
  },
  {
    id: '3',
    name: 'Sage Linen Summer Shirt',
    category: 'Tops',
    price: 850,
    stock: 18,
    size: 'L',
    imageUrl: 'https://picsum.photos/seed/hadr-3/400/400'
  },
  {
    id: '4',
    name: 'Midnight Oversized Hoodie',
    category: 'Outerwear',
    price: 1500,
    stock: 8,
    size: 'XL',
    imageUrl: 'https://picsum.photos/seed/hadr-4/400/400'
  },
  {
    id: '5',
    name: 'Classic HadriCo Cap',
    category: 'Accessories',
    price: 350,
    stock: 30,
    size: 'OS',
    imageUrl: 'https://picsum.photos/seed/hadr-5/400/400'
  }
];

export const MOCK_SALES: Sale[] = [
  {
    id: 'S-001',
    timestamp: new Date(Date.now() - 86400000),
    items: [
      { ...INITIAL_PRODUCTS[0], quantity: 2 }
    ],
    subtotal: 900,
    discount: 0,
    total: 900,
    paymentMethod: 'Cash'
  }
];