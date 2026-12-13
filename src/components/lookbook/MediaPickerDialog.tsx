'use client';

import React, { useMemo, useState } from 'react';
import { Check, Image as ImageIcon, Link2, Loader2, Search, Upload } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { LookbookMedia } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { processImageUpload, measureImageUrl } from '@/lib/image-utils';
import { saveLookbookMedia } from '@/lib/lookbook-service';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface MediaPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mediaList: LookbookMedia[];
  selectedUrl?: string;
  onSelectUrl: (url: string, mediaId?: string) => void;
  title?: string;
  campaignId?: string;
}

export function MediaPickerDialog({
  open,
  onOpenChange,
  mediaList,
  selectedUrl,
  onSelectUrl,
  title = 'Select Editorial Image',
  campaignId = '',
}: MediaPickerDialogProps) {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { toast } = useToast();

  const [tab, setTab] = useState<'library' | 'upload' | 'url'>('library');
  const [search, setSearch] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mediaList.filter((m) => {
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.altText || '').toLowerCase().includes(q) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [mediaList, search]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadPct(5);
    try {
      const processed = await processImageUpload(file, {
        maxDimension: 1440,
        quality: 0.82,
        onProgress: setUploadPct,
      });

      const saved = await saveLookbookMedia(
        db,
        {
          title: customTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
          imageUrl: processed.dataUrl,
          width: processed.width,
          height: processed.height,
          sizeBytes: processed.sizeBytes,
          mimeType: processed.mimeType,
          campaignId,
          tags: ['Editorial Upload'],
        },
        userEmail,
        role
      );

      toast({ title: 'Image Uploaded & Saved to Media Library' });
      onSelectUrl(saved.imageUrl, saved.id);
      setCustomTitle('');
      onOpenChange(false);
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Could not upload image.',
      });
    } finally {
      setUploading(false);
      setUploadPct(0);
    }
  };

  const handleUseExternalUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = externalUrl.trim();
    if (!cleaned) return;
    setUploading(true);
    try {
      const dims = await measureImageUrl(cleaned);
      const saved = await saveLookbookMedia(
        db,
        {
          title: customTitle.trim() || 'Editorial URL Asset',
          imageUrl: cleaned,
          width: dims.width,
          height: dims.height,
          sizeBytes: 0,
          mimeType: 'image/jpeg',
          campaignId,
          tags: ['External URL'],
        },
        userEmail,
        role
      );
      onSelectUrl(saved.imageUrl, saved.id);
      setExternalUrl('');
      setCustomTitle('');
      onOpenChange(false);
    } catch {
      onSelectUrl(cleaned);
      onOpenChange(false);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl bg-white max-h-[88vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-xs">
            Choose from the Studio Lookbook Media Library, upload a high-res photo, or link an image URL.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as 'library' | 'upload' | 'url')} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="library" className="text-xs">
              <ImageIcon className="size-3.5 mr-1.5" /> Library ({mediaList.length})
            </TabsTrigger>
            <TabsTrigger value="upload" className="text-xs">
              <Upload className="size-3.5 mr-1.5" /> Upload File
            </TabsTrigger>
            <TabsTrigger value="url" className="text-xs">
              <Link2 className="size-3.5 mr-1.5" /> Paste URL
            </TabsTrigger>
          </TabsList>

          <TabsContent value="library" className="flex-1 overflow-hidden flex flex-col space-y-3 pt-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search uploaded assets..."
                className="pl-9 bg-[#F5F5F3] border-none text-xs"
              />
            </div>

            {filteredMedia.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#292929]/60 border border-dashed rounded-xl">
                No media assets found. Upload a new photograph in the Upload tab.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 overflow-y-auto pr-1 py-1">
                {filteredMedia.map((m) => {
                  const isPicked = selectedUrl === m.imageUrl;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        onSelectUrl(m.imageUrl, m.id);
                        onOpenChange(false);
                      }}
                      className={cn(
                        'group relative aspect-[3/4] rounded-xl overflow-hidden border-2 bg-[#F5F5F3] text-left transition-all',
                        isPicked ? 'border-[#111111] ring-2 ring-[#C6B293]' : 'border-transparent hover:border-[#111111]/40'
                      )}
                    >
                      <img
                        src={m.imageUrl}
                        alt={m.altText || m.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      {isPicked && (
                        <span className="absolute top-2 right-2 size-6 rounded-full bg-[#111111] text-white flex items-center justify-center">
                          <Check className="size-3.5" />
                        </span>
                      )}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                        <p className="text-[10px] font-medium text-white truncate">{m.title}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="upload" className="pt-4 space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Asset Title (optional)</Label>
              <Input
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Look 04 Streetwear Courtyard"
              />
            </div>

            <label className="flex flex-col items-center justify-center gap-3 p-10 rounded-2xl border-2 border-dashed border-[#111111]/20 bg-[#F5F5F3]/60 hover:bg-[#F5F5F3] cursor-pointer transition-colors">
              {uploading ? (
                <Loader2 className="size-8 animate-spin text-[#9B8463]" />
              ) : (
                <Upload className="size-8 text-[#9B8463]" />
              )}
              <div className="text-center space-y-1">
                <p className="text-xs font-semibold text-[#111111]">
                  {uploading ? 'Optimizing & registering photo...' : 'Click to upload JPG / PNG / WebP'}
                </p>
                <p className="text-[11px] text-[#292929]/60">
                  Auto-optimized up to 1440px for fast responsive storefront loading
                </p>
              </div>
              <input
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>

            {uploading && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span>Processing image</span>
                  <span>{uploadPct}%</span>
                </div>
                <Progress value={uploadPct} />
              </div>
            )}
          </TabsContent>

          <TabsContent value="url" className="pt-4">
            <form onSubmit={handleUseExternalUrl} className="space-y-4">
              <div className="space-y-1">
                <Label className="text-xs">Asset Title</Label>
                <Input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Campaign editorial shot"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">HTTPS Image URL *</Label>
                <Input
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                />
              </div>
              <Button type="submit" disabled={uploading} className="w-full bg-[#111111] text-white">
                {uploading ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                Register &amp; Use Image
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
