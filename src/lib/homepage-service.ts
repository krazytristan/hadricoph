import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  HomepageCampaignSlide,
  HomepageHeroSettings,
  Product,
} from '@/app/types';
import {
  DEFAULT_HOMEPAGE_CAMPAIGNS,
  DEFAULT_HOMEPAGE_HERO_SETTINGS,
} from './constants';
import { logActivity } from './commerce-service';
import { isProductVisible } from './product-utils';

export async function saveHomepageCampaignSlide(
  db: Firestore,
  payload: Partial<HomepageCampaignSlide> & { title: string; headline: string },
  actorEmail: string,
  actorRole: string
): Promise<string> {
  const nowIso = new Date().toISOString();
  const ref = payload.id
    ? doc(db, 'homepageCampaigns', payload.id)
    : doc(collection(db, 'homepageCampaigns'));
  const status = payload.status || 'Draft';

  await setDoc(
    ref,
    {
      id: ref.id,
      title: payload.title.trim(),
      seasonLabel: payload.seasonLabel?.trim() || 'Studio Collection',
      headline: payload.headline.trim(),
      headlineAccent: payload.headlineAccent?.trim() || '',
      description: payload.description?.trim() || '',
      primaryCtaLabel: payload.primaryCtaLabel?.trim() || 'Shop Collection',
      primaryCtaHref: payload.primaryCtaHref?.trim() || '/collections',
      secondaryCtaLabel: payload.secondaryCtaLabel?.trim() || 'Explore Lookbook',
      secondaryCtaHref: payload.secondaryCtaHref?.trim() || '/lookbook',
      featuredCollection: payload.featuredCollection?.trim() || '',
      backgroundImageUrl: payload.backgroundImageUrl?.trim() || '',
      backgroundAlt: payload.backgroundAlt?.trim() || '',
      images: (payload.images || []).slice(0, 6).map((img, idx) => ({
        ...img,
        displayOrder: idx + 1,
      })),
      hotspots: payload.hotspots || [],
      status,
      scheduledAt: status === 'Scheduled' ? payload.scheduledAt || null : null,
      publishedAt:
        status === 'Published' ? payload.publishedAt || nowIso : payload.publishedAt || null,
      isEnabled: payload.isEnabled !== false,
      displayOrder: Number(payload.displayOrder ?? 1),
      updatedAt: nowIso,
      ...(payload.id ? {} : { createdAt: nowIso }),
    },
    { merge: true }
  );

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: payload.id
      ? `Updated Homepage Hero Slide (${status})`
      : `Created Homepage Hero Slide (${status})`,
    module: 'Homepage',
    targetId: ref.id,
    targetLabel: payload.title.trim(),
  });

  return ref.id;
}

export async function deleteHomepageCampaignSlide(
  db: Firestore,
  slide: HomepageCampaignSlide,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  await deleteDoc(doc(db, 'homepageCampaigns', slide.id));
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Deleted Homepage Hero Slide',
    module: 'Homepage',
    targetId: slide.id,
    targetLabel: slide.title,
  });
}

export async function reorderHomepageCampaigns(
  db: Firestore,
  ordered: HomepageCampaignSlide[],
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();
  ordered.forEach((slide, idx) => {
    batch.update(doc(db, 'homepageCampaigns', slide.id), {
      displayOrder: idx + 1,
      updatedAt: nowIso,
    });
  });
  await batch.commit();
  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Reordered Homepage Hero Campaigns',
    module: 'Homepage',
    details: `Updated display order for ${ordered.length} slide(s).`,
  });
}

export async function saveHomepageHeroSettings(
  db: Firestore,
  settings: HomepageHeroSettings,
  actorEmail: string,
  actorRole: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  await setDoc(
    doc(db, 'homepageSettings', 'default'),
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
    action: 'Updated Homepage Hero Settings',
    module: 'Homepage',
    targetId: 'default',
    targetLabel: 'Homepage Hero Configuration',
  });
}

export async function syncScheduledHomepageCampaigns(
  db: Firestore,
  slides: HomepageCampaignSlide[]
): Promise<number> {
  const nowMs = Date.now();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);
  let count = 0;

  slides.forEach((s) => {
    if (s.status === 'Scheduled' && s.scheduledAt && Date.parse(s.scheduledAt) <= nowMs) {
      batch.update(doc(db, 'homepageCampaigns', s.id), {
        status: 'Published',
        publishedAt: nowIso,
        updatedAt: nowIso,
      });
      count++;
    }
  });

  if (count > 0) await batch.commit();
  return count;
}

export async function initializeHomepageCampaignsFromCatalog(
  db: Firestore,
  catalogProducts: Product[],
  actorEmail: string,
  actorRole: string
): Promise<{ slidesCreated: number }> {
  const existing = await getDocs(collection(db, 'homepageCampaigns'));
  if (!existing.empty) {
    throw new Error('Homepage Hero campaigns are already configured in Firestore.');
  }

  const realProducts = catalogProducts.filter(isProductVisible);
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  DEFAULT_HOMEPAGE_CAMPAIGNS.forEach((preset, idx) => {
    const prod = realProducts.length > 0 ? realProducts[idx % realProducts.length] : null;
    const hotspots = prod
      ? [
          {
            id: `spot-${preset.id}-1`,
            imageIndex: 0,
            productId: prod.id,
            xPercent: 48,
            yPercent: 44,
            pinStyle: 'pulse-dot' as const,
            label: prod.name,
          },
        ]
      : [];

    batch.set(doc(db, 'homepageCampaigns', preset.id), {
      ...preset,
      hotspots,
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  });

  batch.set(
    doc(db, 'homepageSettings', 'default'),
    {
      ...DEFAULT_HOMEPAGE_HERO_SETTINGS,
      updatedAt: nowIso,
      updatedBy: actorEmail,
    },
    { merge: true }
  );

  await batch.commit();

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Initialized Homepage Hero Campaigns',
    module: 'Homepage',
    details: `Created ${DEFAULT_HOMEPAGE_CAMPAIGNS.length} campaign slides.`,
  });

  return { slidesCreated: DEFAULT_HOMEPAGE_CAMPAIGNS.length };
}
