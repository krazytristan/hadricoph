import { Product } from '../types';

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: '1',
    name: 'HadriCo Essential White Tee',
    category: 'Tops',
    price: 450,
    stock: 25,
    size: 'M',
    imageUrl: 'https://picsum.photos/seed/hadr-1/600/600',
    featured: true
  },
  {
    id: '2',
    name: 'Vintage Blue Slim Jeans',
    category: 'Bottoms',
    price: 1200,
    stock: 12,
    size: '32',
    imageUrl: 'https://picsum.photos/seed/hadr-2/600/600',
    featured: true
  },
  {
    id: '3',
    name: 'Sage Linen Summer Shirt',
    category: 'Tops',
    price: 850,
    stock: 18,
    size: 'L',
    imageUrl: 'https://picsum.photos/seed/hadr-3/600/600',
    featured: false
  },
  {
    id: '4',
    name: 'Midnight Oversized Hoodie',
    category: 'Outerwear',
    price: 1500,
    stock: 8,
    size: 'XL',
    imageUrl: 'https://picsum.photos/seed/hadr-4/600/600',
    featured: true
  },
  {
    id: '5',
    name: 'Classic HadriCo Cap',
    category: 'Accessories',
    price: 350,
    stock: 30,
    size: 'OS',
    imageUrl: 'https://picsum.photos/seed/hadr-5/600/600',
    featured: false
  }
];
