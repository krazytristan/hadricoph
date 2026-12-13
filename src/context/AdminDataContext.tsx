'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { collection, orderBy, query } from 'firebase/firestore';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import {
  Category,
  Customer,
  Discount,
  Expense,
  Product,
  SalesTransaction,
  StaffMember,
} from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';

interface AdminDataContextValue {
  products: Product[];
  categories: Category[];
  transactions: SalesTransaction[];
  onlineOrders: SalesTransaction[];
  posSales: SalesTransaction[];
  customers: Customer[];
  expenses: Expense[];
  discounts: Discount[];
  staffMembers: StaffMember[];
  isProductsLoading: boolean;
  isTransactionsLoading: boolean;
  isCustomersLoading: boolean;
  isExpensesLoading: boolean;
}

const AdminDataContext = createContext<AdminDataContextValue | undefined>(undefined);

export function AdminDataProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();
  const { isStaff, permissions } = useStaffAccess();

  const productsQuery = useMemoFirebase(
    () => (isStaff ? collection(db, 'products') : null),
    [db, isStaff]
  );
  const { data: products, isLoading: isProductsLoading } =
    useCollection<Product>(productsQuery);

  const categoriesQuery = useMemoFirebase(
    () =>
      isStaff
        ? query(collection(db, 'categories'), orderBy('displayOrder', 'asc'))
        : null,
    [db, isStaff]
  );
  const { data: categories } = useCollection<Category>(categoriesQuery);

  const ordersQuery = useMemoFirebase(
    () =>
      isStaff && (permissions.canManageOrders || permissions.canViewReports)
        ? query(collection(db, 'orders'), orderBy('transactionDateTime', 'desc'))
        : null,
    [db, isStaff, permissions.canManageOrders, permissions.canViewReports]
  );
  const { data: rawOnlineOrders, isLoading: ordersLoading } =
    useCollection<SalesTransaction>(ordersQuery);

  const posQuery = useMemoFirebase(
    () =>
      isStaff && (permissions.canAccessPOS || permissions.canViewReports)
        ? query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'))
        : null,
    [db, isStaff, permissions.canAccessPOS, permissions.canViewReports]
  );
  const { data: rawPosSales, isLoading: posLoading } =
    useCollection<SalesTransaction>(posQuery);

  const customersQuery = useMemoFirebase(
    () => (isStaff && permissions.canViewCustomers ? collection(db, 'customers') : null),
    [db, isStaff, permissions.canViewCustomers]
  );
  const { data: customers, isLoading: isCustomersLoading } =
    useCollection<Customer>(customersQuery);

  const expensesQuery = useMemoFirebase(
    () =>
      isStaff && (permissions.canViewReports || permissions.canManageExpenses)
        ? query(collection(db, 'expenses'), orderBy('date', 'desc'))
        : null,
    [db, isStaff, permissions.canViewReports, permissions.canManageExpenses]
  );
  const { data: expenses, isLoading: isExpensesLoading } =
    useCollection<Expense>(expensesQuery);

  const discountsQuery = useMemoFirebase(
    () =>
      isStaff &&
      (permissions.canManageDiscounts || permissions.canAccessPOS || permissions.canViewReports)
        ? query(collection(db, 'discounts'), orderBy('createdAt', 'desc'))
        : null,
    [db, isStaff, permissions.canManageDiscounts, permissions.canAccessPOS, permissions.canViewReports]
  );
  const { data: discounts } = useCollection<Discount>(discountsQuery);

  const staffQuery = useMemoFirebase(
    () =>
      isStaff && (permissions.canManageStaff || permissions.canViewReports)
        ? collection(db, 'staffMembers')
        : null,
    [db, isStaff, permissions.canManageStaff, permissions.canViewReports]
  );
  const { data: staffMembers } = useCollection<StaffMember>(staffQuery);

  const { transactions, onlineOrders, posSales } = useMemo(() => {
    const map = new Map<string, SalesTransaction>();
    const posList: SalesTransaction[] = [];
    const onlineList: SalesTransaction[] = [];

    (rawPosSales || []).forEach((tx) => {
      const normalized: SalesTransaction = {
        ...tx,
        type: tx.type || 'POS',
        sourceCollection: 'salesTransactions',
      };
      posList.push(normalized);
      map.set(tx.id, normalized);
    });

    (rawOnlineOrders || []).forEach((ord) => {
      const normalized: SalesTransaction = {
        ...ord,
        type: ord.type || 'Online',
        sourceCollection: 'orders',
      };
      onlineList.push(normalized);
      map.set(ord.id, normalized);
    });

    const merged = Array.from(map.values()).sort((a, b) =>
      (b.transactionDateTime || '').localeCompare(a.transactionDateTime || '')
    );

    return { transactions: merged, onlineOrders: onlineList, posSales: posList };
  }, [rawOnlineOrders, rawPosSales]);

  const value = useMemo<AdminDataContextValue>(
    () => ({
      products: products || [],
      categories: categories || [],
      transactions,
      onlineOrders,
      posSales,
      customers: customers || [],
      expenses: expenses || [],
      discounts: discounts || [],
      staffMembers: staffMembers || [],
      isProductsLoading,
      isTransactionsLoading: ordersLoading || posLoading,
      isCustomersLoading,
      isExpensesLoading,
    }),
    [
      products,
      categories,
      transactions,
      onlineOrders,
      posSales,
      customers,
      expenses,
      discounts,
      staffMembers,
      isProductsLoading,
      ordersLoading,
      posLoading,
      isCustomersLoading,
      isExpensesLoading,
    ]
  );

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const ctx = useContext(AdminDataContext);
  if (!ctx) {
    throw new Error('useAdminData must be used inside AdminDataProvider.');
  }
  return ctx;
}
