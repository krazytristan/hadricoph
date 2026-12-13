'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { doc, setDoc } from 'firebase/firestore';
import { Facebook, Instagram, Loader2, Mail, MapPin, Phone } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function Footer() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      toast({ variant: 'destructive', title: 'Invalid Email', description: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    try {
      await setDoc(
        doc(db, 'newsletterSubscribers', cleaned),
        {
          id: cleaned,
          email: cleaned,
          subscribedAt: new Date().toISOString(),
          source: 'footer',
        },
        { merge: true }
      );
      toast({ title: 'Welcome to HadriCo', description: 'You are now subscribed to studio releases & private drops.' });
      setEmail('');
    } catch {
      toast({ variant: 'destructive', title: 'Subscription Failed', description: 'Please try again shortly.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#111111] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-white/10">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-5 space-y-6">
            <Link href="/" className="flex items-center gap-3 w-fit">
              <div className="w-10 h-10 rounded bg-[#C6B293] text-[#111111] flex items-center justify-center font-bold text-xl">
                H
              </div>
              <div>
                <p className="font-bold text-base uppercase tracking-[0.2em]">{settings.storeName}</p>
                <p className="text-[10px] text-[#C6B293] uppercase tracking-[0.28em]">
                  {settings.city}, {settings.province}
                </p>
              </div>
            </Link>
            <p className="text-sm text-white/60 max-w-md leading-relaxed">
              {settings.tagline}. Thoughtfully designed silhouettes crafted in limited batches for modern daily wear.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2.5 max-w-md">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C6B293]">
                Studio Dispatch Newsletter
              </p>
              <div className="flex gap-2">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="bg-white/10 border-white/15 text-white placeholder:text-white/40 h-11 rounded-full px-5"
                />
                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-6 rounded-full bg-[#C6B293] text-[#111111] hover:bg-white font-semibold text-xs uppercase tracking-widest shrink-0"
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" /> : 'Subscribe'}
                </Button>
              </div>
            </form>
          </div>

          {/* Shop Links */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6B293]">Shop</h4>
            <nav className="flex flex-col gap-3 text-sm text-white/70">
              <Link href="/collections" className="hover:text-white transition-colors">All Pieces</Link>
              <Link href="/lookbook" className="hover:text-white transition-colors">Studio Lookbook</Link>
              <Link href="/collections?filter=new" className="hover:text-white transition-colors">New Arrivals</Link>
              <Link href="/collections?filter=bestseller" className="hover:text-white transition-colors">Best Sellers</Link>
              <Link href="/collections?filter=sale" className="hover:text-white transition-colors">Archive Sale</Link>
            </nav>
          </div>

          {/* Customer Care */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6B293]">Client Care</h4>
            <nav className="flex flex-col gap-3 text-sm text-white/70">
              <Link href="/account" className="hover:text-white transition-colors">My Account</Link>
              <Link href="/orders" className="hover:text-white transition-colors">Order Tracking</Link>
              <Link href="/cart" className="hover:text-white transition-colors">Shopping Bag</Link>
              <Link href="/login" className="hover:text-white transition-colors">Staff & Member Login</Link>
            </nav>
          </div>

          {/* Studio Contact */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#C6B293]">Flagship Studio</h4>
            <div className="space-y-3 text-sm text-white/70">
              <p className="flex items-start gap-2.5">
                <MapPin className="size-4 text-[#C6B293] shrink-0 mt-0.5" />
                <span>{settings.address}, {settings.city}, {settings.province}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="size-4 text-[#C6B293] shrink-0" />
                <span>{settings.phone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="size-4 text-[#C6B293] shrink-0" />
                <span>{settings.email}</span>
              </p>
              <div className="flex items-center gap-4 pt-2">
                <a
                  href={`https://instagram.com/${settings.instagramHandle.replace('@', '')}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Instagram"
                  className="p-2 rounded-full bg-white/5 hover:bg-[#C6B293] hover:text-[#111111] transition-colors"
                >
                  <Instagram className="size-4" />
                </a>
                <a
                  href={`https://facebook.com`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Facebook"
                  className="p-2 rounded-full bg-white/5 hover:bg-[#C6B293] hover:text-[#111111] transition-colors"
                >
                  <Facebook className="size-4" />
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/40">
          <p>© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</p>
          <p className="text-[11px] uppercase tracking-[0.2em]">
            Currency: {settings.currency} ({settings.currencySymbol}) · Timezone: {settings.timezone}
          </p>
        </div>
      </div>
    </footer>
  );
}
