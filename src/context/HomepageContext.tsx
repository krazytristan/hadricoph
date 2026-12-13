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
  HomepageCampaignSlide,
  HomepageHeroSettings,
  LookbookMedia,
} from '@/app/types';
import {
  DEFAULT_HOMEPAGE_CAMPAIGNS,
  DEFAULT_HOMEPAGE_HERO_SETTINGS,
} from '@/lib/constants';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { syncScheduledHomepageCampaigns } from '@/lib/homepage-service';

function useSafeSnapshotCollection<T>(
  refOrQuery: CollectionReference<DocumentData> | Query<DocumentData> | null
) {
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
    const unsub = onSnapshot(
      refOrQuery,
      (snap) => {
        setData(snap.docs.map((d) => ({ ...(d.data() as T), id: d.id })));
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
    return () => unsub();
  }, [refOrQuery]);

  return { data, isLoading, permissionDenied };
}

function useSafeSnapshotDoc<T>(docRef: DocumentReference<DocumentData> | null) {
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
    const unsub = onSnapshot(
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
    return () => unsub();
  }, [docRef]);

  return { data, isLoading, permissionDenied };
}

// ---------------- PUBLIC STOREFRONT HOMEPAGE CONTEXT ----------------

export interface PublicHomepageHeroContextValue {
  slides: HomepageCampaignSlide[];
  heroSettings: HomepageHeroSettings;
  isCustomConfigured: boolean;
  isLoading: boolean;
}

const PublicHomepageContext = createContext<PublicHomepageHeroContextValue | undefined>(
  undefined
);

export function StorefrontHomepageProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();

  const slidesQuery = useMemoFirebase(
    () =>
      query(
        collection(db, 'homepageCampaigns'),
        where('status', '==', 'Published'),
        where('isEnabled', '==', true)
      ),
    [db]
  );
  const settingsRef = useMemoFirebase(
    () => doc(db, 'homepageSettings', 'default'),
    [db]
  );

  const slidesRes = useSafeSnapshotCollection<HomepageCampaignSlide>(slidesQuery);
  const settingsRes = useSafeSnapshotDoc<HomepageHeroSettings>(settingsRef);

  const value = useMemo<PublicHomepageHeroContextValue>(() => {
    const dbSlides = [...slidesRes.data].sort(
      (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
    );
    const activeSlides = dbSlides.length > 0 ? dbSlides : DEFAULT_HOMEPAGE_CAMPAIGNS;

    return {
      slides: activeSlides,
      heroSettings: settingsRes.data
        ? { ...DEFAULT_HOMEPAGE_HERO_SETTINGS, ...settingsRes.data }
        : DEFAULT_HOMEPAGE_HERO_SETTINGS,
      isCustomConfigured: dbSlides.length > 0,
      isLoading: slidesRes.isLoading,
    };
  }, [slidesRes.data, slidesRes.isLoading, settingsRes.data]);

  return (
    <PublicHomepageContext.Provider value={value}>
      {children}
    </PublicHomepageContext.Provider>
  );
}

export function useOptionalPublicHomepageHero() {
  return useContext(PublicHomepageContext);
}

// ---------------- ADMIN HOMEPAGE CMS CONTEXT ----------------

export interface AdminHomepageContextValue {
  slides: HomepageCampaignSlide[];
  heroSettings: HomepageHeroSettings;
  mediaLibrary: LookbookMedia[];
  isLoading: boolean;
  rulesPendingDeploy: boolean;
}

const AdminHomepageContext = createContext<AdminHomepageContextValue | undefined>(undefined);

export function AdminHomepageProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();
  const { isStaff, permissions } = useStaffAccess();
  const enabled = isStaff && (permissions.canManageLookbook || permissions.canManageSettings);
  const syncedRef = useRef(false);

  const slidesQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'homepageCampaigns') : null),
    [db, enabled]
  );
  const settingsRef = useMemoFirebase(
    () => (enabled ? doc(db, 'homepageSettings', 'default') : null),
    [db, enabled]
  );
  const mediaQuery = useMemoFirebase(
    () => (enabled ? collection(db, 'lookbookMedia') : null),
    [db, enabled]
  );

  const slidesRes = useSafeSnapshotCollection<HomepageCampaignSlide>(slidesQuery);
  const settingsRes = useSafeSnapshotDoc<HomepageHeroSettings>(settingsRef);
  const mediaRes = useSafeSnapshotCollection<LookbookMedia>(mediaQuery);

  useEffect(() => {
    if (!enabled || syncedRef.current || slidesRes.isLoading) return;
    const hasScheduled = slidesRes.data.some((s) => s.status === 'Scheduled');
    if (!hasScheduled) return;
    syncedRef.current = true;
    syncScheduledHomepageCampaigns(db, slidesRes.data).catch(() => {});
  }, [db, enabled, slidesRes.data, slidesRes.isLoading]);

  const value = useMemo<AdminHomepageContextValue>(() => {
    return {
      slides: [...slidesRes.data].sort(
        (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
      ),
      heroSettings: settingsRes.data
        ? { ...DEFAULT_HOMEPAGE_HERO_SETTINGS, ...settingsRes.data }
        : DEFAULT_HOMEPAGE_HERO_SETTINGS,
      mediaLibrary: [...mediaRes.data].sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      ),
      isLoading: slidesRes.isLoading || settingsRes.isLoading,
      rulesPendingDeploy: slidesRes.permissionDenied || settingsRes.permissionDenied,
    };
  }, [
    slidesRes.data,
    slidesRes.isLoading,
    slidesRes.permissionDenied,
    settingsRes.data,
    settingsRes.isLoading,
    settingsRes.permissionDenied,
    mediaRes.data,
  ]);

  return (
    <AdminHomepageContext.Provider value={value}>
      {children}
    </AdminHomepageContext.Provider>
  );
}

export function useAdminHomepageHero() {
  const ctx = useContext(AdminHomepageContext);
  if (!ctx) {
    throw new Error('useAdminHomepageHero must be used inside AdminHomepageProvider.');
  }
  return ctx;
}
