import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  HotspotPinStyle,
  LookbookCampaign,
  LookbookCollection,
  LookbookDisplaySettings,
  LookbookHotspot,
  LookbookLook,
  LookbookLookProduct,
  LookbookMedia,
  Product,
} from '@/app/types';
import { DEFAULT_LOOKBOOK_SETTINGS } from './constants';
import { logActivity } from './commerce-service';
import { getProductImages, isProductVisible } from './product-utils';

export function slugifyText(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`
  );
}

export function formatLookNumber(num: number): string {
  return `Look ${String(Math.max(1, num)).padStart(2, '0')}`;
}

export function getMediaUsage(
  imageUrl: string,
  campaigns: LookbookCampaign[],
  collections: LookbookCollection[],
  looks: LookbookLook[],
  settings?: LookbookDisplaySettings
): Array<{ type: 'Campaign' | 'Collection' | 'Look' | 'Hero'; id: string; label: string }> {
  const usages: Array<{ type: 'Campaign' | 'Collection' | 'Look' | 'Hero'; id: string; label: string }> =
    [];
  if (!imageUrl) return usages;

  campaigns.forEach((c) => {
    if (c.coverImageUrl === imageUrl) {
      usages.push({ type: 'Campaign', id: c.id, label: c.title });
    }
  });
  collections.forEach((col) => {
    if (col.coverImageUrl === imageUrl) {
      usages.push({ type: 'Collection', id: col.id, label: col.name });
    }
  });
  looks.forEach((look) => {
    const imgs = [look.primaryImageUrl, ...(look.images || [])].filter(Boolean);
    if (imgs.includes(imageUrl)) {
      usages.push({ type: 'Look', id: look.id, label: look.title });
    }
  });
  if (settings?.heroImageUrl === imageUrl) {
    usages.push({ type: 'Hero', id: 'default', label: 'Studio Lookbook Hero Banner' });
  }
  return usages;
}

export async function saveLookbookCampaign(
  db: Firestore,
  payload: Partial<LookbookCampaign> & { title: string; coverImageUrl: string },
  actorEmail: string,
  actorRole: string
): Promise<string> {
  const nowIso = new Date().toISOString();
  const ref = payload.id
    ? doc(db, 'lookbookCampaigns', payload.id)
    : doc(collection(db, 'lookbookCampaigns'));
  const status = payload.status || 'Draft';
  const publishedAt =
    status === 'Published' ? payload.publishedAt || nowIso : payload.publishedAt || null;

  await setDoc(
    ref,
    {
      id: ref.id,
      title: payload.title.trim(),
      slug: payload.slug?.trim() || slugifyText(payload.title),
      subtitle: payload.subtitle?.trim() || '',
      description: payload.description?.trim() || '',
      season: payload.season?.trim() || '',
      collectionId: payload.collectionId || '',
      coverImageUrl: payload.coverImageUrl.trim(),
      heroTagline: payload.heroTagline?.trim() || '',
      featuredProductIds: Array.isArray(payload.featuredProductIds)
        ? payload.featuredProductIds.filter(Boolean)
        : [],
      status,
      publishedAt,
      scheduledAt: status === 'Scheduled' ? payload.scheduledAt || null : null,
      isFeatured: Boolean(payload.isFeatured),
      isVisible: payload.isVisible !== false,
      displayOrder: Number(payload.displayOrder ?? 1),
      updatedAt: nowIso,
      ...(payload.id ? {} : { createdAt: nowIso, createdBy: actorEmail }),
    },
    { merge: true }
  );

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: payload.id ? `Updated Lookbook Campaign (${status})` : `Created Lookbook Campaign (${status})`,
    module: 'Lookbook',
    targetId: ref.id,
    targetLabel: payload.title.trim(),
  });

  return ref.id;
}

export async function deleteLookbookCampaign(
  db: Firestore,
  campaign: LookbookCampaign,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  await deleteDoc(doc(db, 'lookbookCampaigns', campaign.id));
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Deleted Lookbook Campaign',
    module: 'Lookbook',
    targetId: campaign.id,
    targetLabel: campaign.title,
  });
}

export async function saveLookbookCollection(
  db: Firestore,
  payload: Partial<LookbookCollection> & { name: string },
  actorEmail: string,
  actorRole: string
): Promise<string> {
  const nowIso = new Date().toISOString();
  const ref = payload.id
    ? doc(db, 'lookbookCollections', payload.id)
    : doc(collection(db, 'lookbookCollections'));

  await setDoc(
    ref,
    {
      id: ref.id,
      name: payload.name.trim(),
      slug: payload.slug?.trim() || slugifyText(payload.name),
      description: payload.description?.trim() || '',
      coverImageUrl: payload.coverImageUrl?.trim() || '',
      categoryId: payload.categoryId || '',
      filterTag: payload.filterTag?.trim() || payload.name.trim(),
      status: payload.status || 'Published',
      isFeatured: Boolean(payload.isFeatured),
      isVisible: payload.isVisible !== false,
      displayOrder: Number(payload.displayOrder ?? 1),
      updatedAt: nowIso,
      ...(payload.id ? {} : { createdAt: nowIso }),
    },
    { merge: true }
  );

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: payload.id ? 'Updated Lookbook Collection' : 'Created Lookbook Collection',
    module: 'Lookbook',
    targetId: ref.id,
    targetLabel: payload.name.trim(),
  });

  return ref.id;
}

export async function deleteLookbookCollection(
  db: Firestore,
  item: LookbookCollection,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  await deleteDoc(doc(db, 'lookbookCollections', item.id));
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Deleted Lookbook Collection',
    module: 'Lookbook',
    targetId: item.id,
    targetLabel: item.name,
  });
}

export async function saveLookbookLook(
  db: Firestore,
  payload: Partial<LookbookLook> & {
    title: string;
    campaignId: string;
    primaryImageUrl: string;
  },
  linkedProductIds: string[],
  actorEmail: string,
  actorRole: string
): Promise<string> {
  const nowIso = new Date().toISOString();
  const ref = payload.id
    ? doc(db, 'lookbookLooks', payload.id)
    : doc(collection(db, 'lookbookLooks'));
  const status = payload.status || 'Draft';
  const cleanImages = Array.from(
    new Set([payload.primaryImageUrl, ...(payload.images || [])].filter(Boolean))
  );

  await setDoc(
    ref,
    {
      id: ref.id,
      title: payload.title.trim(),
      slug: payload.slug?.trim() || slugifyText(payload.title),
      lookNumber: Number(payload.lookNumber || payload.displayOrder || 1),
      subtitle: payload.subtitle?.trim() || '',
      description: payload.description?.trim() || '',
      stylistNotes: payload.stylistNotes?.trim() || '',
      campaignId: payload.campaignId,
      collectionId: payload.collectionId || '',
      primaryImageUrl: cleanImages[0] || payload.primaryImageUrl,
      images: cleanImages,
      mediaIds: payload.mediaIds || [],
      layoutType: payload.layoutType || 'editorial',
      aspectRatio: payload.aspectRatio || '3/4',
      status,
      scheduledAt: status === 'Scheduled' ? payload.scheduledAt || null : null,
      publishedAt:
        status === 'Published' ? payload.publishedAt || nowIso : payload.publishedAt || null,
      isFeatured: Boolean(payload.isFeatured),
      isVisible: payload.isVisible !== false,
      displayOrder: Number(payload.displayOrder ?? 1),
      tags: payload.tags || [],
      updatedAt: nowIso,
      ...(payload.id ? {} : { createdAt: nowIso }),
    },
    { merge: true }
  );

  await syncLookProducts(db, ref.id, linkedProductIds);

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: payload.id ? `Updated Look (${status})` : `Created Look (${status})`,
    module: 'Lookbook',
    targetId: ref.id,
    targetLabel: payload.title.trim(),
    details: `${linkedProductIds.length} linked product(s)`,
  });

  return ref.id;
}

export async function reorderLookbookLooks(
  db: Firestore,
  orderedLooks: LookbookLook[],
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  orderedLooks.forEach((look, index) => {
    const orderNum = index + 1;
    batch.update(doc(db, 'lookbookLooks', look.id), {
      displayOrder: orderNum,
      lookNumber: orderNum,
      updatedAt: nowIso,
    });
  });

  await batch.commit();
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Reordered Lookbook Looks',
    module: 'Lookbook',
    details: `Updated order for ${orderedLooks.length} look(s).`,
  });
}

export async function deleteLookbookLook(
  db: Firestore,
  look: LookbookLook,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'lookbookLooks', look.id));

  const hotspotSnap = await getDocs(
    query(collection(db, 'lookbookHotspots'), where('lookId', '==', look.id))
  );
  hotspotSnap.forEach((h) => batch.delete(h.ref));

  const productLinkSnap = await getDocs(
    query(collection(db, 'lookbookLookProducts'), where('lookId', '==', look.id))
  );
  productLinkSnap.forEach((lp) => batch.delete(lp.ref));

  await batch.commit();

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Deleted Lookbook Look',
    module: 'Lookbook',
    targetId: look.id,
    targetLabel: look.title,
  });
}

export async function syncLookProducts(
  db: Firestore,
  lookId: string,
  productIds: string[]
): Promise<void> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  const existingSnap = await getDocs(
    query(collection(db, 'lookbookLookProducts'), where('lookId', '==', lookId))
  );

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  existingSnap.forEach((d) => {
    batch.delete(d.ref);
  });

  uniqueIds.forEach((productId, idx) => {
    const linkRef = doc(collection(db, 'lookbookLookProducts'));
    const data: LookbookLookProduct = {
      id: linkRef.id,
      lookId,
      productId,
      displayOrder: idx + 1,
      isRequiredInOutfit: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    batch.set(linkRef, data);
  });

  await batch.commit();
}

export async function saveHotspotsForLookImage(
  db: Firestore,
  lookId: string,
  imageIndex: number,
  drafts: Array<{
    id?: string;
    productId: string;
    xPercent: number;
    yPercent: number;
    pinStyle: HotspotPinStyle;
    label?: string;
    pulseEnabled: boolean;
    isActive: boolean;
  }>,
  actorEmail: string,
  actorRole: string,
  alsoSyncOutfitProducts = true
): Promise<void> {
  const existingSnap = await getDocs(
    query(collection(db, 'lookbookHotspots'), where('lookId', '==', lookId))
  );

  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  existingSnap.forEach((d) => {
    const h = d.data() as LookbookHotspot;
    if ((h.imageIndex ?? 0) === imageIndex) {
      batch.delete(d.ref);
    }
  });

  const savedProductIds = new Set<string>();
  drafts.forEach((item, idx) => {
    if (!item.productId) return;
    savedProductIds.add(item.productId);
    const ref = doc(collection(db, 'lookbookHotspots'));
    const hotspotPayload: LookbookHotspot = {
      id: ref.id,
      lookId,
      imageIndex,
      productId: item.productId,
      xPercent: Math.min(98, Math.max(2, Number(item.xPercent.toFixed(1)))),
      yPercent: Math.min(98, Math.max(2, Number(item.yPercent.toFixed(1)))),
      pinStyle: item.pinStyle || 'pulse-dot',
      label: item.label?.trim() || '',
      pulseEnabled: item.pulseEnabled !== false,
      isActive: item.isActive !== false,
      displayOrder: idx + 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    batch.set(ref, hotspotPayload);
  });

  await batch.commit();

  if (alsoSyncOutfitProducts && savedProductIds.size > 0) {
    const linkSnap = await getDocs(
      query(collection(db, 'lookbookLookProducts'), where('lookId', '==', lookId))
    );
    const existingProductIds = new Set<string>();
    linkSnap.forEach((d) => {
      const lp = d.data() as LookbookLookProduct;
      if (lp.productId) existingProductIds.add(lp.productId);
    });
    const mergedIds = Array.from(new Set([...existingProductIds, ...savedProductIds]));
    await syncLookProducts(db, lookId, mergedIds);
  }

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Updated Look Hotspots',
    module: 'Lookbook',
    targetId: lookId,
    details: `Saved ${drafts.length} hotspot(s) for frame #${imageIndex + 1}`,
  });
}

export async function saveLookbookMedia(
  db: Firestore,
  payload: Partial<LookbookMedia> & { title: string; imageUrl: string },
  actorEmail: string,
  actorRole: string
): Promise<LookbookMedia> {
  const nowIso = new Date().toISOString();
  const ref = payload.id
    ? doc(db, 'lookbookMedia', payload.id)
    : doc(collection(db, 'lookbookMedia'));

  const record: LookbookMedia = {
    id: ref.id,
    title: payload.title.trim(),
    altText: payload.altText?.trim() || payload.title.trim(),
    imageUrl: payload.imageUrl,
    mimeType: payload.mimeType || 'image/jpeg',
    width: payload.width || 1200,
    height: payload.height || 1600,
    sizeBytes: payload.sizeBytes || 0,
    campaignId: payload.campaignId || '',
    lookId: payload.lookId || '',
    tags: payload.tags || [],
    uploadedBy: payload.uploadedBy || actorEmail,
    createdAt: payload.createdAt || nowIso,
    updatedAt: nowIso,
  };

  await setDoc(ref, record, { merge: true });

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: payload.id ? 'Updated Lookbook Media' : 'Uploaded Lookbook Media',
    module: 'Lookbook',
    targetId: ref.id,
    targetLabel: record.title,
  });

  return record;
}

export async function replaceLookbookMediaImage(
  db: Firestore,
  media: LookbookMedia,
  nextData: { imageUrl: string; width: number; height: number; sizeBytes: number; mimeType: string },
  campaigns: LookbookCampaign[],
  collections: LookbookCollection[],
  looks: LookbookLook[],
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const oldUrl = media.imageUrl;
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  batch.update(doc(db, 'lookbookMedia', media.id), {
    ...nextData,
    updatedAt: nowIso,
  });

  campaigns.forEach((c) => {
    if (c.coverImageUrl === oldUrl) {
      batch.update(doc(db, 'lookbookCampaigns', c.id), {
        coverImageUrl: nextData.imageUrl,
        updatedAt: nowIso,
      });
    }
  });

  collections.forEach((col) => {
    if (col.coverImageUrl === oldUrl) {
      batch.update(doc(db, 'lookbookCollections', col.id), {
        coverImageUrl: nextData.imageUrl,
        updatedAt: nowIso,
      });
    }
  });

  looks.forEach((look) => {
    const hadPrimary = look.primaryImageUrl === oldUrl;
    const hadInImages = (look.images || []).includes(oldUrl);
    if (hadPrimary || hadInImages) {
      const nextImages = (look.images || []).map((u) => (u === oldUrl ? nextData.imageUrl : u));
      batch.update(doc(db, 'lookbookLooks', look.id), {
        primaryImageUrl: hadPrimary ? nextData.imageUrl : look.primaryImageUrl,
        images: nextImages,
        updatedAt: nowIso,
      });
    }
  });

  await batch.commit();

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Replaced Lookbook Media Asset',
    module: 'Lookbook',
    targetId: media.id,
    targetLabel: media.title,
  });
}

export async function deleteLookbookMedia(
  db: Firestore,
  media: LookbookMedia,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  await deleteDoc(doc(db, 'lookbookMedia', media.id));
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Deleted Lookbook Media Asset',
    module: 'Lookbook',
    targetId: media.id,
    targetLabel: media.title,
  });
}

export async function saveLookbookSettings(
  db: Firestore,
  settings: LookbookDisplaySettings,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  await setDoc(
    doc(db, 'lookbookSettings', 'default'),
    {
      ...settings,
      id: 'default',
      updatedAt: nowIso,
      updatedBy: actorEmail,
    },
    { merge: true }
  );
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Updated Lookbook Display Settings',
    module: 'Lookbook',
    targetId: 'default',
    targetLabel: settings.heroTitle,
  });
}

export async function syncScheduledLookbookPublications(
  db: Firestore,
  campaigns: LookbookCampaign[],
  looks: LookbookLook[]
): Promise<number> {
  const nowMs = Date.now();
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  let updated = 0;

  campaigns.forEach((c) => {
    if (c.status === 'Scheduled' && c.scheduledAt && Date.parse(c.scheduledAt) <= nowMs) {
      batch.update(doc(db, 'lookbookCampaigns', c.id), {
        status: 'Published',
        publishedAt: nowIso,
        updatedAt: nowIso,
      });
      updated++;
    }
  });

  looks.forEach((l) => {
    if (l.status === 'Scheduled' && l.scheduledAt && Date.parse(l.scheduledAt) <= nowMs) {
      batch.update(doc(db, 'lookbookLooks', l.id), {
        status: 'Published',
        publishedAt: nowIso,
        updatedAt: nowIso,
      });
      updated++;
    }
  });

  if (updated > 0) {
    await batch.commit();
  }
  return updated;
}

const EDITORIAL_FRAMES: Array<{
  title: string;
  subtitle: string;
  description: string;
  stylistNotes: string;
  imageUrl: string;
  layoutType: LookbookLook['layoutType'];
  aspectRatio: LookbookLook['aspectRatio'];
  collectionSlug: string;
}> = [
  {
    title: 'Quiet Structure · Silhouette 01',
    subtitle: 'Heavyweight Monochrome Study',
    description:
      'Sharp shoulder line layered over wide-leg tailored drapery, photographed at the Lipa studio courtyard.',
    stylistNotes:
      'Balanced boxy proportions paired with tonal neutral footwear and structured cotton canvas.',
    imageUrl:
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1400&q=85',
    layoutType: 'fullwidth',
    aspectRatio: '16/9',
    collectionSlug: 'featured-campaigns',
  },
  {
    title: 'Warm Sand Uniform · Silhouette 02',
    subtitle: 'Daylight Linen & Cotton',
    description:
      'Breathable woven textures designed for tropical architectural stillness and effortless movement.',
    stylistNotes: 'Wear open over heavyweight jersey tees for layered warm-weather comfort.',
    imageUrl:
      'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=85',
    layoutType: 'portrait',
    aspectRatio: '3/4',
    collectionSlug: 'essentials',
  },
  {
    title: 'Lipa Concrete Edit · Silhouette 03',
    subtitle: 'Contemporary Streetwear Form',
    description:
      'Oversized garment-dyed essentials styled with functional studio proportions and hardware accents.',
    stylistNotes: 'Pairs cleanly with structured outerwear and monochrome caps.',
    imageUrl:
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1200&q=85',
    layoutType: 'asymmetrical',
    aspectRatio: '4/5',
    collectionSlug: 'streetwear',
  },
  {
    title: 'After-Hours Tailoring · Silhouette 04',
    subtitle: 'New Season Capsule',
    description:
      'Minimal evening tonal layering contrasting deep obsidian jersey with pale sand accessories.',
    stylistNotes: 'Relaxed sleeve drop styled true to size or sized up for editorial drape.',
    imageUrl:
      'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=1200&q=85',
    layoutType: 'landscape',
    aspectRatio: '4/5',
    collectionSlug: 'new-arrivals',
  },
];

export async function initializeEditorialLookbookFromCatalog(
  db: Firestore,
  catalogProducts: Product[],
  actorEmail: string,
  actorRole: string
): Promise<{
  campaignsCreated: number;
  collectionsCreated: number;
  looksCreated: number;
  hotspotsCreated: number;
}> {
  const realProducts = catalogProducts.filter(isProductVisible);
  if (realProducts.length === 0) {
    throw new Error(
      'Your product catalog has no active products yet. Please add or initialize real HADRICO products first so hotspots link directly to live inventory.'
    );
  }

  const existingCampaigns = await getDocs(collection(db, 'lookbookCampaigns'));
  if (!existingCampaigns.empty) {
    throw new Error('Lookbook campaigns already exist in Firestore.');
  }

  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  // Build collections reflecting real catalog categories + curated collections
  const starterCollections = [
    {
      id: 'new-arrivals',
      name: 'New Arrivals',
      slug: 'new-arrivals',
      description: 'Latest capsule pieces and fresh seasonal drops.',
      coverImageUrl: getProductImages(realProducts[0])[0] || EDITORIAL_FRAMES[3].imageUrl,
      filterTag: 'New Arrivals',
      isFeatured: true,
      displayOrder: 1,
    },
    {
      id: 'streetwear',
      name: 'Streetwear',
      slug: 'streetwear',
      description: 'Relaxed silhouettes and heavy jersey daily uniforms.',
      coverImageUrl: EDITORIAL_FRAMES[2].imageUrl,
      filterTag: 'Streetwear',
      isFeatured: true,
      displayOrder: 2,
    },
    {
      id: 'essentials',
      name: 'Essentials',
      slug: 'essentials',
      description: 'Timeless neutral layers built for repeat rotation.',
      coverImageUrl: EDITORIAL_FRAMES[1].imageUrl,
      filterTag: 'Essentials',
      isFeatured: false,
      displayOrder: 3,
    },
    {
      id: 'featured-campaigns',
      name: 'Featured Campaigns',
      slug: 'featured-campaigns',
      description: 'Signature seasonal campaigns photographed in Lipa City.',
      coverImageUrl: EDITORIAL_FRAMES[0].imageUrl,
      filterTag: 'Featured Campaigns',
      isFeatured: true,
      displayOrder: 4,
    },
  ];

  starterCollections.forEach((col) => {
    const colPayload: LookbookCollection = {
      ...col,
      status: 'Published',
      isVisible: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    batch.set(doc(db, 'lookbookCollections', col.id), colPayload);
  });

  // Create primary Flagship Campaign
  const campaignRef = doc(collection(db, 'lookbookCampaigns'));
  const campaignPayload: LookbookCampaign = {
    id: campaignRef.id,
    title: 'Archive 01 · Quiet Form',
    slug: 'archive-01-quiet-form',
    subtitle: 'Contemporary Streetwear & Architectural Tailoring',
    description:
      'An exploration of weight, drape, and muted contrast across HadriCo Clothing Ph flagship silhouettes.',
    season: '2026 Studio Capsule',
    collectionId: 'featured-campaigns',
    coverImageUrl: DEFAULT_LOOKBOOK_SETTINGS.heroImageUrl,
    heroTagline: 'Photographed in Lipa City, Batangas',
    status: 'Published',
    publishedAt: nowIso,
    scheduledAt: null,
    isFeatured: true,
    isVisible: true,
    displayOrder: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    createdBy: actorEmail,
  };
  batch.set(campaignRef, campaignPayload);

  // Create Looks linked strictly to existing real Firestore products
  let hotspotsCreated = 0;

  EDITORIAL_FRAMES.forEach((frame, index) => {
    const lookRef = doc(collection(db, 'lookbookLooks'));
    const pPrimary = realProducts[index % realProducts.length];
    const pSecondary = realProducts[(index + 1) % realProducts.length];
    const linkedProducts =
      pPrimary.id === pSecondary.id ? [pPrimary] : [pPrimary, pSecondary];

    const pImages = getProductImages(pPrimary);
    const frameImages = Array.from(
      new Set([frame.imageUrl, ...(pImages.slice(0, 1))].filter(Boolean))
    );

    const lookPayload: LookbookLook = {
      id: lookRef.id,
      title: frame.title,
      slug: slugifyText(frame.title),
      lookNumber: index + 1,
      subtitle: frame.subtitle,
      description: frame.description,
      stylistNotes: frame.stylistNotes,
      campaignId: campaignRef.id,
      collectionId: frame.collectionSlug,
      primaryImageUrl: frame.imageUrl,
      images: frameImages,
      mediaIds: [],
      layoutType: frame.layoutType,
      aspectRatio: frame.aspectRatio,
      status: 'Published',
      publishedAt: nowIso,
      scheduledAt: null,
      isFeatured: index < 2,
      isVisible: true,
      displayOrder: index + 1,
      tags: ['Archive 01', frame.collectionSlug],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    batch.set(lookRef, lookPayload);

    // Media asset entry
    const mediaRef = doc(collection(db, 'lookbookMedia'));
    const mediaPayload: LookbookMedia = {
      id: mediaRef.id,
      title: frame.title,
      altText: frame.subtitle,
      imageUrl: frame.imageUrl,
      mimeType: 'image/jpeg',
      width: 1400,
      height: 1860,
      sizeBytes: 0,
      campaignId: campaignRef.id,
      lookId: lookRef.id,
      tags: ['Editorial', 'Campaign 01'],
      uploadedBy: actorEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    batch.set(mediaRef, mediaPayload);

    // Hotspots & Outfit Product links referencing actual DB products
    const coords = [
      { xPercent: 48, yPercent: 36 },
      { xPercent: 52, yPercent: 68 },
    ];
    linkedProducts.forEach((prod, pIdx) => {
      const lpRef = doc(collection(db, 'lookbookLookProducts'));
      batch.set(lpRef, {
        id: lpRef.id,
        lookId: lookRef.id,
        productId: prod.id,
        roleLabel: prod.category,
        displayOrder: pIdx + 1,
        isRequiredInOutfit: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const pos = coords[pIdx] || { xPercent: 50, yPercent: 50 };
      const hsRef = doc(collection(db, 'lookbookHotspots'));
      batch.set(hsRef, {
        id: hsRef.id,
        lookId: lookRef.id,
        imageIndex: 0,
        productId: prod.id,
        xPercent: pos.xPercent,
        yPercent: pos.yPercent,
        pinStyle: 'pulse-dot',
        label: prod.name,
        pulseEnabled: true,
        isActive: true,
        displayOrder: pIdx + 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      hotspotsCreated++;
    });
  });

  // Save default display settings
  batch.set(
    doc(db, 'lookbookSettings', 'default'),
    {
      ...DEFAULT_LOOKBOOK_SETTINGS,
      featuredCampaignId: campaignRef.id,
      updatedAt: nowIso,
      updatedBy: actorEmail,
    },
    { merge: true }
  );

  await batch.commit();

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Initialized Editorial Lookbook from Live Catalog',
    module: 'Lookbook',
    targetId: campaignRef.id,
    targetLabel: campaignPayload.title,
    details: `${EDITORIAL_FRAMES.length} looks and ${hotspotsCreated} product hotspots linked to catalog.`,
  });

  return {
    campaignsCreated: 1,
    collectionsCreated: starterCollections.length,
    looksCreated: EDITORIAL_FRAMES.length,
    hotspotsCreated,
  };
}
