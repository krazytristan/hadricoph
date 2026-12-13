'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  CollectionReference,
  doc,
  DocumentData,
  DocumentReference,
  onSnapshot,
  query,
  Query,
  where,
} from 'firebase/firestore';
import { useFirestore, useMemoFirebase } from '@/firebase';
import {
  LookbookCampaign,
  LookbookCollection,
  LookbookDisplaySettings,
  LookbookHotspot,
  LookbookLook,
  LookbookLookProduct,
  LookbookMedia,
} from '@/app/types';
import { DEFAULT_LOOKBOOK_SETTINGS } from '@/lib/constants';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { syncScheduledLookbookPublications } from '@/lib/lookbook-service';

function useSafeCollection<T>(
  refOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null
): {
  data: T[];
  isLoading: boolean;
  permissionDenied: boolean;
} {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(refOrQuery));
  const [permissionDenied, setPermissionDenied] = useState(false);

  useEffect(() => {
    if (!refOrQuery) {
      setData([]);
      setIsLoading(false);
      setPermissionDenied(false);
      return;
    }

    setIsLoading(true);
    setPermissionDenied(false);

    const unsubscribe = onSnapshot(
      refOrQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as T), id: d.id }));
        setData(list);
        setPermissionDenied(false);
        setIsLoading(false);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          setPermissionDenied(true);
        }
        setData([]);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [refOrQuery]);

  return { data, isLoading, permissionDenied };
}

function useSafeDoc<T>(
  docRef: DocumentReference<DocumentData> | null
): {
  data: T | null;
  isLoading: boolean;
  permissionDenied: boolean;
} {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(docRef));
  const [permissionDenied, setPermissionDenied] = useState(false);

  useEffect(() => {
    if (!docRef) {
      setData(null);
      setIsLoading(false);
      setPermissionDenied(false);
      return;
    }

    setIsLoading(true);
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        setData(snap.exists() ? ({ ...(snap.data() as T), id: snap.id }) : null);
        setPermissionDenied(false);
        setIsLoading(false);
      },
      (err) => {
        if (err.code === 'permission-denied') {
          setPermissionDenied(true);
        }
        setData(null);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [docRef]);

  return { data, isLoading, permissionDenied };
}

// ----------------- PUBLIC STOREFRONT LOOKBOOK CONTEXT -----------------

export interface PublicLookbookContextValue {
  campaigns: LookbookCampaign[];
  collections: LookbookCollection[];
  looks: LookbookLook[];
  hotspots: LookbookHotspot[];
  lookProducts: LookbookLookProduct[];
  settings: LookbookDisplaySettings;
  isLoading: boolean;
  rulesPendingDeploy: boolean;
}

const PublicLookbookContext = createContext<PublicLookbookContextValue | undefined>(undefined);

export function StorefrontLookbookProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();

  const campaignsQuery = useMemoFirebase(
    () =>
      query(
        collection(db, 'lookbookCampaigns'),
        where('status', '==', 'Published'),
        where('isVisible', '==', true)
      ),
    [db]
  );
  const collectionsQuery = useMemoFirebase(
    () =>
      query(
        collection(db, 'lookbookCollections'),
        where('status', '==', 'Published'),
        where('isVisible', '==', true)
      ),
    [db]
  );
  const looksQuery = useMemoFirebase(
    () =>
      query(
        collection(db, 'lookbookLooks'),
        where('status', '==', 'Published'),
        where('isVisible', '==', true)
      ),
    [db]
  );
  const hotspotsQuery = useMemoFirebase(
    () => query(collection(db, 'lookbookHotspots'), where('isActive', '==', true)),
    [db]
  );
  const lookProductsQuery = useMemoFirebase(
    () => collection(db, 'lookbookLookProducts'),
    [db]
  );
  const settingsRef = useMemoFirebase(
    () => doc(db, 'lookbookSettings', 'default'),
    [db]
  );

  const campaignsRes = useSafeCollection<LookbookCampaign>(campaignsQuery);
  const collectionsRes = useSafeCollection<LookbookCollection>(collectionsQuery);
  const looksRes = useSafeCollection<LookbookLook>(looksQuery);
  const hotspotsRes = useSafeCollection<LookbookHotspot>(hotspotsQuery);
  const lookProductsRes = useSafeCollection<LookbookLookProduct>(lookProductsQuery);
  const settingsRes = useSafeDoc<LookbookDisplaySettings>(settingsRef);

  const value = useMemo<PublicLookbookContextValue>(() => {
    const campaigns = [...campaignsRes.data].sort(
      (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
    );
    const collections = [...collectionsRes.data].sort(
      (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
    );

    const publishedCampaignIds = new Set(campaigns.map((c) => c.id));
    const publishedCollectionIds = new Set(collections.map((c) => c.id));

    const looks = [...looksRes.data]
      .filter((l) => {
        if (!publishedCampaignIds.has(l.campaignId)) return false;
        if (l.collectionId && l.collectionId !== 'all' && !publishedCollectionIds.has(l.collectionId)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));

    const visibleLookIds = new Set(looks.map((l) => l.id));
    const hotspots = [...hotspotsRes.data]
      .filter((h) => visibleLookIds.has(h.lookId))
      .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));
    const lookProducts = [...lookProductsRes.data]
      .filter((lp) => visibleLookIds.has(lp.lookId))
      .sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));

    return {
      campaigns,
      collections,
      looks,
      hotspots,
      lookProducts,
      settings: settingsRes.data
        ? { ...DEFAULT_LOOKBOOK_SETTINGS, ...settingsRes.data }
        : DEFAULT_LOOKBOOK_SETTINGS,
      isLoading: campaignsRes.isLoading || looksRes.isLoading,
      rulesPendingDeploy:
        campaignsRes.permissionDenied ||
        collectionsRes.permissionDenied ||
        looksRes.permissionDenied,
    };
  }, [
    campaignsRes.data,
    campaignsRes.isLoading,
    campaignsRes.permissionDenied,
    collectionsRes.data,
    collectionsRes.permissionDenied,
    looksRes.data,
    looksRes.isLoading,
    looksRes.permissionDenied,
    hotspotsRes.data,
    lookProductsRes.data,
    settingsRes.data,
  ]);

  return (
    <PublicLookbookContext.Provider value={value}>
      {children}
    </PublicLookbookContext.Provider>
  );
}

export function usePublicLookbookData() {
  const ctx = useContext(PublicLookbookContext);
  if (!ctx) {
    throw new Error('usePublicLookbookData must be used inside StorefrontLookbookProvider.');
  }
  return ctx;
}

export function useOptionalPublicLookbookData() {
  return useContext(PublicLookbookContext);
}

// ----------------- ADMIN LOOKBOOK CONTEXT -----------------

export interface AdminLookbookContextValue {
  campaigns: LookbookCampaign[];
  collections: LookbookCollection[];
  looks: LookbookLook[];
  media: LookbookMedia[];
  hotspots: LookbookHotspot[];
  lookProducts: LookbookLookProduct[];
  settings: LookbookDisplaySettings;
  isLoading: boolean;
  rulesPendingDeploy: boolean;
}

const AdminLookbookContext = createContext<AdminLookbookContextValue | undefined>(undefined);

export function AdminLookbookProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();
  const { isStaff, permissions } = useStaffAccess();
  const enabled = isStaff && permissions.canManageLookbook;
  const didSyncScheduleRef = useRef(false);

  const campaignsQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookCampaigns') : null),
    [db, enabled]
  );
  const collectionsQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookCollections') : null),
    [db, enabled]
  );
  const looksQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookLooks') : null),
    [db, enabled]
  );
  const mediaQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookMedia') : null),
    [db, enabled]
  );
  const hotspotsQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookHotspots') : null),
    [db, enabled]
  );
  const lookProductsQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookLookProducts') : null),
    [db, enabled]
  );
  const settingsRef = useMemoFirebase(
    () => (enabled ? doc(db, 'lookbookSettings', 'default') : null),
    [db, enabled]
  );

  const campaignsRes = useSafeCollection<LookbookCampaign>(campaignsQuery);
  const collectionsRes = useSafeCollection<LookbookCollection>(collectionsQuery);
  const looksRes = useSafeCollection<LookbookLook>(looksQuery);
  const mediaRes = useSafeCollection<LookbookMedia>(mediaQuery);
  const hotspotsRes = useSafeCollection<LookbookHotspot>(hotspotsQuery);
  const lookProductsRes = useSafeCollection<LookbookLookProduct>(lookProductsQuery);
  const settingsRes = useSafeDoc<LookbookDisplaySettings>(settingsRef);

  // Auto-publish any scheduled campaigns/looks once their scheduledAt time passes
  useEffect(() => {
    if (!enabled || didSyncScheduleRef.current) return;
    if (campaignsRes.isLoading || looksRes.isLoading) return;
    const hasScheduled =
      campaignsRes.data.some((c) => c.status === 'Scheduled') ||
      looksRes.data.some((l) => l.status === 'Scheduled');
    if (!hasScheduled) return;

    didSyncScheduleRef.current = true;
    syncScheduledLookbookPublications(db, campaignsRes.data, looksRes.data).catch(() => {});
  }, [db, enabled, campaignsRes.data, campaignsRes.isLoading, looksRes.data, looksRes.isLoading]);

  const value = useMemo<AdminLookbookContextValue>(() => {
    return {
      campaigns: [...campaignsRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      collections: [...collectionsRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      looks: [...looksRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      media: [...mediaRes.data].sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      ),
      hotspots: [...hotspotsRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      lookProducts: [...lookProductsRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      settings: settingsRes.data
        ? { ...DEFAULT_LOOKBOOK_SETTINGS, ...settingsRes.data }
        : DEFAULT_LOOKBOOK_SETTINGS,
      isLoading:
        campaignsRes.isLoading ||
        collectionsRes.isLoading ||
        looksRes.isLoading ||
        mediaRes.isLoading,
      rulesPendingDeploy:
        campaignsRes.permissionDenied ||
        collectionsRes.permissionDenied ||
        looksRes.permissionDenied ||
        mediaRes.permissionDenied,
    };
  }, [
    campaignsRes.data,
    campaignsRes.isLoading,
    campaignsRes.permissionDenied,
    collectionsRes.data,
    collectionsRes.isLoading,
    collectionsRes.permissionDenied,
    looksRes.data,
    looksRes.isLoading,
    looksRes.permissionDenied,
    mediaRes.data,
    mediaRes.isLoading,
    mediaRes.permissionDenied,
    hotspotsRes.data,
    lookProductsRes.data,
    settingsRes.data,
  ]);

  return (
    <AdminLookbookContext.Provider value={value}>
      {children}
    </AdminLookbookContext.Provider>
  );
}

export function useAdminLookbookData() {
  const ctx = useContext(AdminLookbookContext);
  if (!ctx) {
    throw new Error('useAdminLookbookData must be used inside AdminLookbookProvider.');
  }
  return ctx;
}
