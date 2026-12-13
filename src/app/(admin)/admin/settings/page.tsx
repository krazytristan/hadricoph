'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Save, Sparkles, Upload } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFirestore } from '@/firebase';
import { StoreSettings } from '@/app/types';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { initializeStarterStore, logActivity } from '@/lib/commerce-service';
import { compressImageFile } from '@/lib/image-utils';
import { useToast } from '@/hooks/use-toast';

export default function AdminStoreSettingsPage() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const { userEmail, role, permissions } = useStaffAccess();
  const { toast } = useToast();

  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      await setDoc(
        doc(db, 'storeSettings', 'default'),
        {
          ...form,
          id: 'default',
          updatedAt: nowIso,
          updatedBy: userEmail,
        },
        { merge: true }
      );
      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: 'Updated Store Settings',
        module: 'Settings',
        targetId: 'default',
        targetLabel: form.storeName,
      });
      toast({ title: 'Store Settings Saved', description: 'Changes are live across Storefront & POS.' });
    } catch {
      toast({ variant: 'destructive', title: 'Save Failed', description: 'Check admin permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const handleInitialize = async () => {
    setSeeding(true);
    try {
      const res = await initializeStarterStore(db, userEmail, role);
      toast({
        title: 'Store Initialized',
        description: `Created ${res.categoriesAdded} categories and ${res.productsAdded} starter products.`,
      });
    } finally {
      setSeeding(false);
    }
  };

  if (!permissions.canManageSettings) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Admin privileges are required to edit Store Settings.
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Store Settings</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Configure branding, currency (PHP ₱), Asia/Manila timezone, shipping, taxes, receipts &amp; policies
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={seeding}
            onClick={handleInitialize}
            className="bg-white rounded-full text-xs"
          >
            <Sparkles className="size-3.5 mr-1.5" />
            {seeding ? 'Seeding...' : 'Initialize Starter Catalog'}
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#111111] text-white px-6 text-xs"
          >
            {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : <Save className="size-4 mr-2" />}
            Save Settings
          </Button>
        </div>
      </div>

      {/* Store Identity */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader><CardTitle className="text-base">Brand &amp; Contact Details</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs">Store Name</Label>
            <Input
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Tagline</Label>
            <Input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Store Logo (URL or Upload)</Label>
            <div className="flex gap-2">
              <Input
                value={form.logoUrl || ''}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="https://..."
              />
              <label className="inline-flex items-center px-4 border rounded-md cursor-pointer text-xs hover:bg-[#F5F5F3]">
                <Upload className="size-4 mr-1.5" /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const url = await compressImageFile(f, 400, 0.8);
                    setForm({ ...form, logoUrl: url });
                  }}
                />
              </label>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Street Address</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">City</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Province</Label>
              <Input
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Email</Label>
            <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      {/* Currency, Shipping & Tax */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader><CardTitle className="text-base">Shipping, Tax &amp; Locale</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <Label className="text-xs">Currency</Label>
            <Input
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Time Zone</Label>
            <Input
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Default Low-Stock Threshold</Label>
            <Input
              type="number"
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Standard Shipping Fee (₱)</Label>
            <Input
              type="number"
              value={form.standardShippingFee}
              onChange={(e) => setForm({ ...form, standardShippingFee: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Express Shipping Fee (₱)</Label>
            <Input
              type="number"
              value={form.expressShippingFee}
              onChange={(e) => setForm({ ...form, expressShippingFee: Number(e.target.value) })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Free Shipping Threshold (₱)</Label>
            <Input
              type="number"
              value={form.freeShippingThreshold}
              onChange={(e) => setForm({ ...form, freeShippingThreshold: Number(e.target.value) })}
            />
          </div>

          <div className="sm:col-span-3 flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.taxEnabled}
                onCheckedChange={(v) => setForm({ ...form, taxEnabled: v })}
              />
              Enable Tax ({form.taxRate}%)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.taxInclusive}
                onCheckedChange={(v) => setForm({ ...form, taxInclusive: v })}
              />
              Tax-Inclusive Pricing
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.restockOnCancel}
                onCheckedChange={(v) => setForm({ ...form, restockOnCancel: v })}
              />
              Restock Inventory on Cancellation
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.restockOnRefund}
                onCheckedChange={(v) => setForm({ ...form, restockOnRefund: v })}
              />
              Restock Inventory on Refund
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Payment Methods */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader><CardTitle className="text-base">Payment Channels</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.paymentMethods.codEnabled}
                onCheckedChange={(v) =>
                  setForm({ ...form, paymentMethods: { ...form.paymentMethods, codEnabled: v } })
                }
              />
              Cash on Delivery (COD)
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.paymentMethods.gcashEnabled}
                onCheckedChange={(v) =>
                  setForm({ ...form, paymentMethods: { ...form.paymentMethods, gcashEnabled: v } })
                }
              />
              GCash
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.paymentMethods.bankTransferEnabled}
                onCheckedChange={(v) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, bankTransferEnabled: v },
                  })
                }
              />
              Bank Transfer
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <Switch
                checked={form.paymentMethods.mayaEnabled}
                onCheckedChange={(v) =>
                  setForm({ ...form, paymentMethods: { ...form.paymentMethods, mayaEnabled: v } })
                }
              />
              Maya
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">GCash Account Name</Label>
              <Input
                value={form.paymentMethods.gcashAccountName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, gcashAccountName: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">GCash Number</Label>
              <Input
                value={form.paymentMethods.gcashNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, gcashNumber: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Bank Name &amp; Account Name</Label>
              <Input
                value={form.paymentMethods.bankName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, bankName: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Bank Account Number</Label>
              <Input
                value={form.paymentMethods.bankAccountNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentMethods: { ...form.paymentMethods, bankAccountNumber: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Receipts & Policies */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader><CardTitle className="text-base">Numbering, Receipts &amp; Policies</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs">Online Invoice Prefix</Label>
            <Input
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">POS Receipt Prefix</Label>
            <Input
              value={form.posPrefix}
              onChange={(e) => setForm({ ...form, posPrefix: e.target.value.toUpperCase() })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Thermal Receipt Footer</Label>
            <Textarea
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Order Policy</Label>
            <Textarea
              value={form.orderPolicy}
              onChange={(e) => setForm({ ...form, orderPolicy: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Return &amp; Refund Policy</Label>
            <Textarea
              value={form.returnPolicy}
              onChange={(e) => setForm({ ...form, returnPolicy: e.target.value })}
            />
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
