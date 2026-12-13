'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import { collection, limit, orderBy, query } from 'firebase/firestore';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { ActivityLog } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useDebounce } from '@/hooks/use-debounce';
import { formatManilaDateTime } from '@/lib/format';

const PAGE_SIZE = 20;

export default function AdminActivityLogsPage() {
  const db = useFirestore();
  const { isStaff, permissions } = useStaffAccess();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [moduleFilter, setModuleFilter] = useState('All');
  const [page, setPage] = useState(1);

  const logsQuery = useMemoFirebase(
    () =>
      isStaff && permissions.canViewLogs
        ? query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(250))
        : null,
    [db, isStaff, permissions.canViewLogs]
  );
  const { data: logs, isLoading } = useCollection<ActivityLog>(logsQuery);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (logs || []).filter((log) => {
      if (moduleFilter !== 'All' && log.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        (log.targetLabel || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q)
      );
    });
  }, [logs, moduleFilter, debouncedSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, moduleFilter]);

  const paginatedLogs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  if (!permissions.canViewLogs) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Manager or Admin privileges are required to view Activity Logs.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
          <Activity className="size-7 text-[#9B8463]" /> Activity Audit Logs
        </h1>
        <p className="text-xs text-[#292929]/65 mt-1">
          Immutable record of POS sales, inventory adjustments, order transitions, and admin actions
        </p>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search actor, action, or target..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Module" />
          </SelectTrigger>
          <SelectContent>
            {[
              'All',
              'POS',
              'Orders',
              'Products',
              'Categories',
              'Inventory',
              'Discounts',
              'Expenses',
              'Refunds',
              'Staff',
              'Settings',
            ].map((m) => (
              <SelectItem key={m} value={m}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      {isLoading ? (
        <TablePageSkeleton columns={5} rows={6} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Time (Manila)</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Module</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target &amp; Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12 text-xs text-[#292929]/60">
                      No activity logs found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatManilaDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-semibold">{log.actorEmail}</p>
                        <p className="text-[10px] text-[#292929]/60">{log.actorRole}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {log.module}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-semibold">{log.action}</TableCell>
                      <TableCell className="text-xs text-[#292929]/75">
                        {log.targetLabel ? <strong>{log.targetLabel}</strong> : null}
                        {log.details ? ` — ${log.details}` : ''}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </Card>
      )}
    </div>
  );
}
