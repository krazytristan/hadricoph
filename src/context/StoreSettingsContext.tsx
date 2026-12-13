'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useMemoFirebase } from '@/firebase';
import { StoreSettings } from '@/app/types';
import { DEFAULT_STORE_SETTINGS } from '@/lib/constants';

interface StoreSettingsContextValue {
  settings: StoreSettings;
  isLoading: boolean;
  hasPersistedSettings: boolean;
}

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  settings: DEFAULT_STORE_SETTINGS,
  isLoading: true,
  hasPersistedSettings: false,
});

export function StoreSettingsProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();
  const settingsRef = useMemoFirebase(() => doc(db, 'storeSettings', 'default'), [db]);
  const { data, isLoading } = useDoc<StoreSettings>(settingsRef);

  const value = useMemo<StoreSettingsContextValue>(() => {
    const merged: StoreSettings = data
      ? {
          ...DEFAULT_STORE_SETTINGS,
          ...data,
          paymentMethods: {
            ...DEFAULT_STORE_SETTINGS.paymentMethods,
            ...(data.paymentMethods || {}),
          },
        }
      : DEFAULT_STORE_SETTINGS;

    return {
      settings: merged,
      isLoading,
      hasPersistedSettings: Boolean(data),
    };
  }, [data, isLoading]);

  return (
    <StoreSettingsContext.Provider value={value}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
