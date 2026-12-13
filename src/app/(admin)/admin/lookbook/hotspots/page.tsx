'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Crosshair,
  Eye,
  Loader2,
  MousePointerClick,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { saveHotspotsForLookImage } from '@/lib/lookbook-service';
import { HotspotPinStyle, Product } from '@/app/types';
import { LookbookHotspotPin } from '@/components/lookbook/LookbookHotspotPin';
import { LookbookViewerModal } from '@/components/lookbook/LookbookViewerModal';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatPHP } from '@/lib/format';
import { getProductImages } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface DraftHotspot {
  localKey: string;
  productId: string;
  xPercent: number;
  yPercent: number;
  pinStyle: HotspotPinStyle;
  label: string;
  pulseEnabled: boolean;
  isActive: boolean;
}

function HotspotEditorInner() {
  const searchParams = useSearchParams();
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { products } = useAdminData();
  const {
    looks,
    campaigns,
    collections,
    hotspots,
    lookProducts,
    settings,
    isLoading,
  } = useAdminLookbookData();
  const { toast } = useToast();

  const [selectedLookId, setSelectedLookId] = useState<string>('');
  const [imageIndex, setImageIndex] = useState<number>(0);
  const [drafts, setDrafts] = useState<DraftHotspot[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'place' | 'move' | 'preview'>('place');
  const [alsoSyncOutfit, setAlsoSyncOutfit] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewerPreviewOpen, setViewerPreviewOpen] = useState(false);
  const [productQuery, setProductQuery] = useState('');

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const draggingKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const paramLook = searchParams.get('lookId');
    if (paramLook && looks.some((l) => l.id === paramLook)) {
      setSelectedLookId(paramLook);
      return;
    }
    if (!selectedLookId && looks[0]) {
      setSelectedLookId(looks[0].id);
    }
  }, [searchParams, looks, selectedLookId]);

  const activeLook = useMemo(
    () => looks.find((l) => l.id === selectedLookId) || null,
    [looks, selectedLookId]
  );

  const lookImages = useMemo(() => {
    if (!activeLook) return [];
    return Array.from(
      new Set([activeLook.primaryImageUrl, ...(activeLook.images || [])].filter(Boolean))
    );
  }, [activeLook]);

  useEffect(() => {
    setImageIndex(0);
  }, [selectedLookId]);

  // Populate drafts for active (lookId, imageIndex)
  useEffect(() => {
    if (!activeLook) {
      setDrafts([]);
      setSelectedKey(null);
      return;
    }
    const existing = hotspots
      .filter((h) => h.lookId === activeLook.id && (h.imageIndex ?? 0) === imageIndex)
      .map((h) => ({
        localKey: h.id,
        productId: h.productId,
        xPercent: h.xPercent,
        yPercent: h.yPercent,
        pinStyle: h.pinStyle || settings.defaultPinStyle || 'pulse-dot',
        label: h.label || '',
        pulseEnabled: h.pulseEnabled !== false,
        isActive: h.isActive !== false,
      }));
    setDrafts(existing);
    setSelectedKey(existing[0]?.localKey || null);
  }, [activeLook?.id, imageIndex, hotspots]); // eslint-disable-line react-hooks/exhaustive-deps

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const filteredCatalog = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, productQuery]);

  const selectedDraft = useMemo(
    () => drafts.find((d) => d.localKey === selectedKey) || null,
    [drafts, selectedKey]
  );

  const computeCoords = (clientX: number, clientY: number) => {
    if (!canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const xPercent = Math.min(98, Math.max(2, Number((((clientX - rect.left) / rect.width) * 100).toFixed(1))));
    const yPercent = Math.min(98, Math.max(2, Number((((clientY - rect.top) / rect.height) * 100).toFixed(1))));
    return { xPercent, yPercent };
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (editorMode === 'preview') return;
    const coords = computeCoords(e.clientX, e.clientY);
    if (!coords) return;

    if (editorMode === 'move' && selectedDraft) {
      setDrafts((prev) =>
        prev.map((d) =>
          d.localKey === selectedDraft.localKey
            ? { ...d, xPercent: coords.xPercent, yPercent: coords.yPercent }
            : d
        )
      );
      return;
    }

    // Place mode -> add a new hotspot on click
    const defaultProduct = products[0]?.id || '';
    const newKey = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nextDraft: DraftHotspot = {
      localKey: newKey,
      productId: defaultProduct,
      xPercent: coords.xPercent,
      yPercent: coords.yPercent,
      pinStyle: settings.defaultPinStyle || 'pulse-dot',
      label: '',
      pulseEnabled: true,
      isActive: true,
    };
    setDrafts((prev) => [...prev, nextDraft]);
    setSelectedKey(newKey);
  };

  const handlePinPointerDown = (localKey: string, e: React.PointerEvent) => {
    e.stopPropagation();
    setSelectedKey(localKey);
    if (editorMode !== 'preview') {
      draggingKeyRef.current = localKey;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!draggingKeyRef.current || editorMode === 'preview') return;
    const coords = computeCoords(e.clientX, e.clientY);
    if (!coords) return;
    const key = draggingKeyRef.current;
    setDrafts((prev) =>
      prev.map((d) =>
        d.localKey === key ? { ...d, xPercent: coords.xPercent, yPercent: coords.yPercent } : d
      )
    );
  };

  const handleCanvasPointerUp = () => {
    draggingKeyRef.current = null;
  };

  const updateSelected = (patch: Partial<DraftHotspot>) => {
    if (!selectedKey) return;
    setDrafts((prev) => prev.map((d) => (d.localKey === selectedKey ? { ...d, ...patch } : d)));
  };

  const removeHotspot = (key: string) => {
    setDrafts((prev) => {
      const next = prev.filter((d) => d.localKey !== key);
      if (selectedKey === key) {
        setSelectedKey(next[0]?.localKey || null);
      }
      return next;
    });
  };

  const handleSaveHotspots = async () => {
    if (!activeLook) return;
    const missingProduct = drafts.some((d) => !d.productId);
    if (missingProduct) {
      toast({
        variant: 'destructive',
        title: 'Product Required',
        description: 'Every hotspot pin must link to a real HADRICO catalog product.',
      });
      return;
    }

    setSaving(true);
    try {
      await saveHotspotsForLookImage(
        db,
        activeLook.id,
        imageIndex,
        drafts,
        userEmail,
        role,
        alsoSyncOutfit
      );
      toast({
        title: 'Hotspots Saved',
        description: `Updated ${drafts.length} interactive hotspot(s) for frame #${imageIndex + 1}.`,
      });
    } catch {
      toast({ variant: 'destructive', title: 'Save Failed', description: 'Could not save hotspots.' });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <TablePageSkeleton columns={4} rows={5} />;
  }

  const selectedProduct = selectedDraft ? productMap.get(selectedDraft.productId) : null;
  const activeFrameUrl = lookImages[imageIndex] || activeLook?.primaryImageUrl || '';
  const activeLookIndex = looks.findIndex((l) => l.id === activeLook?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Crosshair className="size-7 text-[#9B8463]" /> Interactive Hotspot Editor
          </h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Click or drag on any fashion photograph to pin real HADRICO products with responsive normalized coordinates
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLook && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewerPreviewOpen(true)}
              className="rounded-full bg-white text-xs"
            >
              <Eye className="size-3.5 mr-1.5" /> Test Fullscreen Viewer
            </Button>
          )}
          <Button
            type="button"
            disabled={!activeLook || saving}
            onClick={handleSaveHotspots}
            className="rounded-full bg-[#111111] text-white text-xs px-6"
          >
            {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : <Save className="size-4 mr-2" />}
            Save Hotspots ({drafts.length})
          </Button>
        </div>
      </div>

      {/* Look + Mode Toolbar */}
      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="w-full sm:w-72">
            <Label className="text-[10px] uppercase tracking-wider text-[#292929]/60 block mb-1">
              Target Look
            </Label>
            <Select value={selectedLookId} onValueChange={setSelectedLookId}>
              <SelectTrigger><SelectValue placeholder="Choose a look" /></SelectTrigger>
              <SelectContent>
                {looks.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    #{String(l.lookNumber || 1).padStart(2, '0')} · {l.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {lookImages.length > 1 && (
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-[#292929]/60 block mb-1">
                Frame Angle
              </Label>
              <div className="flex gap-1.5">
                {lookImages.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setImageIndex(idx)}
                    className={cn(
                      'size-9 rounded-lg overflow-hidden border-2',
                      imageIndex === idx ? 'border-[#111111]' : 'border-transparent opacity-55'
                    )}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#F5F5F3] p-1 rounded-full">
          <button
            type="button"
            onClick={() => setEditorMode('place')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5',
              editorMode === 'place' ? 'bg-[#111111] text-white' : 'text-[#292929]'
            )}
          >
            <Plus className="size-3.5" /> Add Pin on Click
          </button>
          <button
            type="button"
            onClick={() => setEditorMode('move')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5',
              editorMode === 'move' ? 'bg-[#111111] text-white' : 'text-[#292929]'
            )}
          >
            <MousePointerClick className="size-3.5" /> Move Selected
          </button>
          <button
            type="button"
            onClick={() => setEditorMode('preview')}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5',
              editorMode === 'preview' ? 'bg-[#C6B293] text-[#111111]' : 'text-[#292929]'
            )}
          >
            <Eye className="size-3.5" /> Preview
          </button>
        </div>
      </Card>

      {!activeLook ? (
        <Card className="p-16 text-center bg-white text-xs text-[#292929]/60">
          No Looks available. Create a Look first under Studio Lookbook → Looks.
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Photograph Canvas */}
          <Card className="lg:col-span-7 bg-[#111111] border-[#111111]/10 p-4 sm:p-6 flex flex-col items-center justify-center">
            <div
              ref={canvasRef}
              onClick={handleCanvasClick}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerLeave={handleCanvasPointerUp}
              className={cn(
                'relative inline-block max-w-full overflow-hidden rounded-xl select-none touch-none',
                editorMode === 'preview' ? 'cursor-default' : 'cursor-crosshair'
              )}
            >
              <img
                src={activeFrameUrl}
                alt={activeLook.title}
                draggable={false}
                className="block max-h-[68vh] w-auto max-w-full object-contain"
              />

              {drafts.map((spot, idx) => {
                const p = productMap.get(spot.productId);
                return (
                  <LookbookHotspotPin
                    key={spot.localKey}
                    xPercent={spot.xPercent}
                    yPercent={spot.yPercent}
                    index={idx}
                    pinStyle={spot.pinStyle}
                    label={spot.label || p?.name || 'Select Product'}
                    priceLabel={p ? formatPHP(p.price) : undefined}
                    pulseEnabled={spot.pulseEnabled}
                    isSelected={selectedKey === spot.localKey}
                    onPointerDown={(e) => handlePinPointerDown(spot.localKey, e)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedKey(spot.localKey);
                    }}
                  />
                );
              })}
            </div>
            <p className="text-[11px] text-white/60 mt-3 text-center">
              {editorMode === 'place'
                ? 'Click anywhere on the photograph to place a new hotspot pin, or drag any existing pin.'
                : editorMode === 'move'
                  ? 'Click anywhere on the photo to reposition the selected hotspot, or drag it smoothly.'
                  : 'Preview Mode: Hover or tap hotspot pins to inspect live catalog item overlay.'}
            </p>
          </Card>

          {/* Right Configurator Panel */}
          <Card className="lg:col-span-5 bg-white border-[#111111]/10">
            <CardHeader className="border-b border-[#111111]/10 pb-4">
              <CardTitle className="text-base">
                {editorMode === 'preview'
                  ? 'Live Customer Card Preview'
                  : selectedDraft
                    ? 'Configure Selected Hotspot'
                    : 'Hotspot Inspector'}
              </CardTitle>
            </CardHeader>

            <CardContent className="p-5 space-y-5">
              {/* Pin List Pills */}
              {drafts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {drafts.map((d, idx) => {
                    const p = productMap.get(d.productId);
                    return (
                      <button
                        key={d.localKey}
                        type="button"
                        onClick={() => setSelectedKey(d.localKey)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors',
                          selectedKey === d.localKey
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#F5F5F3] text-[#111111] border-transparent'
                        )}
                      >
                        #{idx + 1} · {d.label || p?.name || 'Unlinked'}
                      </button>
                    );
                  })}
                </div>
              )}

              {!selectedDraft ? (
                <div className="py-12 text-center text-xs text-[#292929]/60 border border-dashed rounded-xl">
                  Click anywhere on the photograph to place your first shoppable product hotspot.
                </div>
              ) : editorMode === 'preview' && selectedProduct ? (
                <div className="rounded-xl bg-[#F5F5F3] p-4 space-y-3">
                  <div className="flex gap-3">
                    {getProductImages(selectedProduct)[0] && (
                      <img
                        src={getProductImages(selectedProduct)[0]}
                        alt={selectedProduct.name}
                        className="size-16 rounded-lg object-cover bg-white"
                      />
                    )}
                    <div>
                      <Badge variant="outline" className="text-[10px]">
                        {selectedProduct.category}
                      </Badge>
                      <p className="font-bold text-sm mt-1">{selectedProduct.name}</p>
                      <p className="text-sm font-bold text-[#9B8463]">
                        {formatPHP(selectedProduct.price)}
                      </p>
                      <p className="text-[11px] text-[#292929]/65">
                        Available stock: {selectedProduct.stock} · Coordinates: ({selectedDraft.xPercent}%,{' '}
                        {selectedDraft.yPercent}%)
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Real Product Picker */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Linked HADRICO Product *</Label>
                    <Input
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Filter catalog products by name or SKU..."
                      className="h-8 text-xs bg-[#F5F5F3] border-none mb-2"
                    />
                    <Select
                      value={selectedDraft.productId}
                      onValueChange={(v) => {
                        const chosen = productMap.get(v);
                        updateSelected({
                          productId: v,
                          label: selectedDraft.label || chosen?.name || '',
                        });
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Choose product from catalog" /></SelectTrigger>
                      <SelectContent>
                        {filteredCatalog.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} · {formatPHP(p.price)} (Stock: {p.stock})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Pin Appearance & Custom Label */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Pin Style</Label>
                      <Select
                        value={selectedDraft.pinStyle}
                        onValueChange={(v) =>
                          updateSelected({ pinStyle: v as HotspotPinStyle })
                        }
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pulse-dot">Pulse Dot</SelectItem>
                          <SelectItem value="minimal-ring">Minimal Ring</SelectItem>
                          <SelectItem value="numbered">Numbered Pin</SelectItem>
                          <SelectItem value="plus">Editorial Plus</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Display Label</Label>
                      <Input
                        value={selectedDraft.label}
                        onChange={(e) => updateSelected({ label: e.target.value })}
                        placeholder={selectedProduct?.name || 'Optional tag label'}
                      />
                    </div>
                  </div>

                  {/* Normalized Coordinate Sliders */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs font-mono">X Coordinate ({selectedDraft.xPercent}%)</Label>
                      <Input
                        type="range"
                        min={2}
                        max={98}
                        step={0.5}
                        value={selectedDraft.xPercent}
                        onChange={(e) => updateSelected({ xPercent: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs font-mono">Y Coordinate ({selectedDraft.yPercent}%)</Label>
                      <Input
                        type="range"
                        min={2}
                        max={98}
                        step={0.5}
                        value={selectedDraft.yPercent}
                        onChange={(e) => updateSelected({ yPercent: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-5 pt-1">
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <Switch
                        checked={selectedDraft.pulseEnabled}
                        onCheckedChange={(v) => updateSelected({ pulseEnabled: v })}
                      />
                      Pulse Effect
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <Switch
                        checked={selectedDraft.isActive}
                        onCheckedChange={(v) => updateSelected({ isActive: v })}
                      />
                      Active Pin
                    </label>
                  </div>

                  <div className="pt-2 border-t border-[#111111]/10 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-[11px] text-[#292929]/75 cursor-pointer">
                      <Switch checked={alsoSyncOutfit} onCheckedChange={setAlsoSyncOutfit} />
                      Sync to Shop-the-Look
                    </label>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removeHotspot(selectedDraft.localKey)}
                      className="text-red-600 hover:bg-red-50 text-xs"
                    >
                      <Trash2 className="size-3.5 mr-1" /> Remove Pin
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <LookbookViewerModal
        open={viewerPreviewOpen}
        onOpenChange={setViewerPreviewOpen}
        looks={looks}
        currentIndex={activeLookIndex >= 0 ? activeLookIndex : 0}
        onSelectIndex={(idx) => {
          const nextLook = looks[idx];
          if (nextLook) setSelectedLookId(nextLook.id);
        }}
        campaigns={campaigns}
        collections={collections}
        hotspots={hotspots}
        lookProducts={lookProducts}
        products={products}
        isAdminPreview
      />
    </div>
  );
}

export default function AdminLookbookHotspotsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton columns={4} rows={5} />}>
      <HotspotEditorInner />
    </Suspense>
  );
}
