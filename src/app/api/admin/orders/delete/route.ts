import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyFirebaseIdToken } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';

const DeleteOrdersSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        sourceCollection: z.enum(['orders', 'salesTransactions']).default('orders'),
        orderNumber: z.string().optional().nullable(),
        proofOfPaymentId: z.string().optional().nullable(),
      })
    )
    .min(1)
    .max(500),
});

export async function POST(req: NextRequest) {
  try {
    const adminDb = getAdminFirestore();
    if (!adminDb) {
      return NextResponse.json(
        {
          code: 'ADMIN_CREDENTIALS_MISSING',
          error: 'Server Admin SDK credentials are not configured.',
        },
        { status: 503 }
      );
    }

    const authHeader = req.headers.get('authorization');
    const verifiedUser = await verifyFirebaseIdToken(authHeader);
    if (!verifiedUser?.email) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const email = verifiedUser.email.toLowerCase().trim();
    const isMasterAdmin = email === 'admin@hadrico.ph';
    if (!isMasterAdmin) {
      const staffSnap = await adminDb.collection('staffMembers').doc(email).get();
      const staffData = staffSnap.data();
      if (!staffSnap.exists || staffData?.status !== 'Active' || staffData?.role !== 'Admin') {
        return NextResponse.json(
          { error: 'Admin role is required to delete orders.' },
          { status: 403 }
        );
      }
    }

    const body = await req.json();
    const parsed = DeleteOrdersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid delete payload.' },
        { status: 400 }
      );
    }

    const writer = adminDb.bulkWriter();
    for (const item of parsed.data.items) {
      const colName = item.sourceCollection;
      const subColName = colName === 'orders' ? 'items' : 'salesItems';
      const parentRef = adminDb.collection(colName).doc(item.id);
      const children = await parentRef.collection(subColName).get();
      children.forEach((docSnap) => {
        writer.delete(docSnap.ref);
      });
      writer.delete(parentRef);

      if (colName === 'orders' && item.orderNumber) {
        writer.delete(adminDb.collection('orderTracking').doc(item.orderNumber));
      }
      if (item.proofOfPaymentId) {
        writer.delete(adminDb.collection('paymentProofs').doc(item.proofOfPaymentId));
      }
      if (colName === 'orders') {
        writer.delete(adminDb.collection('payments').doc(item.id));
      }
    }

    const nowIso = new Date().toISOString();
    const logRef = adminDb.collection('activityLogs').doc();
    writer.set(logRef, {
      id: logRef.id,
      actorEmail: email,
      actorRole: 'Admin',
      action:
        parsed.data.items.length === 1
          ? 'Deleted Order / Transaction'
          : `Deleted All Orders (${parsed.data.items.length})`,
      module: 'Orders',
      targetId:
        parsed.data.items.length === 1
          ? parsed.data.items[0].orderNumber || parsed.data.items[0].id
          : 'bulk-orders-delete',
      targetLabel: `${parsed.data.items.length} record(s) permanently deleted`,
      createdAt: nowIso,
    });

    await writer.close();

    return NextResponse.json({
      success: true,
      deletedCount: parsed.data.items.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete orders.' },
      { status: 500 }
    );
  }
}
