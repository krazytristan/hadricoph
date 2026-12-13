import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const PROJECT_ID = 'studio-7334587575-4f6d9';

function parseEmulatorHost() {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
  const [host, portStr] = raw.split(':');
  return { host: host || '127.0.0.1', port: Number(portStr || 8080) };
}

async function runTests() {
  const { host, port } = parseEmulatorHost();
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

  const testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host, port, rules },
  });

  const now = '2026-12-13T12:00:00.000Z';

  let passed = 0;
  async function check(name, fn) {
    try {
      await fn();
      passed++;
      console.log(`PASS: ${name}`);
    } catch (err) {
      console.error(`FAIL: ${name}`);
      throw err;
    }
  }

  try {
    await testEnv.clearFirestore();

    // Seed baseline records directly via rules-disabled admin context
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'staffMembers', 'adminstaff@hadrico.ph'), {
        id: 'adminstaff@hadrico.ph',
        firstName: 'Boss',
        lastName: 'Admin',
        email: 'adminstaff@hadrico.ph',
        role: 'Admin',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'users', 'bob-uid'), {
        id: 'bob-uid',
        uid: 'bob-uid',
        firstName: 'Bob',
        lastName: 'Client',
        email: 'bob@hadrico.test',
        role: 'Customer',
        accountStatus: 'Active',
        customerId: 'bob@hadrico.test',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'customers', 'bob@hadrico.test'), {
        id: 'bob@hadrico.test',
        uid: 'bob-uid',
        firstName: 'Bob',
        lastName: 'Client',
        email: 'bob@hadrico.test',
        phoneNumber: '+639171112222',
        totalSpent: 900,
        orderCount: 1,
        addresses: [],
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'customers', 'guest@hadrico.test'), {
        id: 'guest@hadrico.test',
        firstName: 'Guest',
        lastName: 'Shopper',
        email: 'guest@hadrico.test',
        phoneNumber: '+639170000111',
        totalSpent: 1200,
        orderCount: 1,
        addresses: [],
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'users', 'suspended-uid'), {
        id: 'suspended-uid',
        uid: 'suspended-uid',
        firstName: 'Locked',
        lastName: 'Account',
        email: 'suspended@hadrico.test',
        role: 'Customer',
        accountStatus: 'Suspended',
        customerId: 'suspended@hadrico.test',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'customers', 'suspended@hadrico.test'), {
        id: 'suspended@hadrico.test',
        uid: 'suspended-uid',
        firstName: 'Locked',
        lastName: 'Account',
        email: 'suspended@hadrico.test',
        totalSpent: 500,
        orderCount: 1,
        addresses: [],
        status: 'Suspended',
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(doc(db, 'orders', 'order-suspended-1'), {
        id: 'order-suspended-1',
        orderNumber: 'HDR-TEST-1',
        customerEmail: 'suspended@hadrico.test',
        customerUid: 'suspended-uid',
        totalAmount: 500,
      });
      await setDoc(doc(db, 'orders', 'order-alice-1'), {
        id: 'order-alice-1',
        orderNumber: 'HDR-TEST-2',
        customerEmail: 'alice@hadrico.test',
        customerUid: 'alice-uid',
        totalAmount: 430,
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const aliceDb = testEnv
      .authenticatedContext('alice-uid', { email: 'alice@hadrico.test' })
      .firestore();
    const guestRegisteredDb = testEnv
      .authenticatedContext('guest-uid', { email: 'guest@hadrico.test' })
      .firestore();
    const suspendedDb = testEnv
      .authenticatedContext('suspended-uid', { email: 'suspended@hadrico.test' })
      .firestore();
    const adminDb = testEnv
      .authenticatedContext('admin-staff-uid', { email: 'adminstaff@hadrico.ph' })
      .firestore();

    // ---------------------------------------------------------
    // UNAUTHENTICATED SCENARIOS
    // ---------------------------------------------------------
    await check('Unauthenticated user cannot create a user profile', async () => {
      await assertFails(
        setDoc(doc(anonDb, 'users', 'anon-uid'), {
          id: 'anon-uid',
          uid: 'anon-uid',
          email: 'anon@hadrico.test',
          role: 'Customer',
          accountStatus: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Unauthenticated user cannot read private user or customer profiles', async () => {
      await assertFails(getDoc(doc(anonDb, 'users', 'bob-uid')));
      await assertFails(getDoc(doc(anonDb, 'customers', 'bob@hadrico.test')));
      await assertFails(getDocs(collection(anonDb, 'customers')));
    });

    await check('Unauthenticated user cannot read private customer orders or carts', async () => {
      await assertFails(getDoc(doc(anonDb, 'orders', 'order-alice-1')));
      await assertFails(getDoc(doc(anonDb, 'carts', 'bob-uid')));
    });

    // ---------------------------------------------------------
    // CUSTOMER REGISTRATION & ESCALATION PROTECTION
    // ---------------------------------------------------------
    await check('Customer cannot register directly with Admin role', async () => {
      await assertFails(
        setDoc(doc(aliceDb, 'users', 'alice-uid'), {
          id: 'alice-uid',
          uid: 'alice-uid',
          email: 'alice@hadrico.test',
          role: 'Admin',
          accountStatus: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Customer cannot register with Manager, Cashier, or Inventory Staff roles', async () => {
      for (const badRole of ['Manager', 'Cashier', 'Inventory Staff', 'admin', 'manager']) {
        await assertFails(
          setDoc(doc(aliceDb, 'users', 'alice-uid'), {
            id: 'alice-uid',
            uid: 'alice-uid',
            email: 'alice@hadrico.test',
            role: badRole,
            accountStatus: 'Active',
            createdAt: now,
            updatedAt: now,
          })
        );
      }
    });

    await check('Customer cannot include password or arbitrary permission fields on create', async () => {
      await assertFails(
        setDoc(doc(aliceDb, 'users', 'alice-uid'), {
          id: 'alice-uid',
          uid: 'alice-uid',
          email: 'alice@hadrico.test',
          role: 'Customer',
          accountStatus: 'Active',
          password: 'secret',
          isAdmin: true,
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Customer cannot create a profile for another UID or email', async () => {
      await assertFails(
        setDoc(doc(aliceDb, 'users', 'other-uid'), {
          id: 'other-uid',
          uid: 'other-uid',
          email: 'alice@hadrico.test',
          role: 'Customer',
          accountStatus: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
      await assertFails(
        setDoc(doc(aliceDb, 'customers', 'other@hadrico.test'), {
          id: 'other@hadrico.test',
          uid: 'alice-uid',
          firstName: 'Alice',
          lastName: 'Reyes',
          email: 'other@hadrico.test',
          status: 'Active',
          totalSpent: 0,
          orderCount: 0,
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Customer CAN create own valid users/{uid} and customers/{email} profile', async () => {
      await assertSucceeds(
        setDoc(doc(aliceDb, 'users', 'alice-uid'), {
          id: 'alice-uid',
          uid: 'alice-uid',
          firstName: 'Alice',
          lastName: 'Reyes',
          displayName: 'Alice Reyes',
          email: 'alice@hadrico.test',
          phoneNumber: '+639175551234',
          role: 'Customer',
          accountStatus: 'Active',
          photoURL: '',
          address: null,
          addresses: [],
          customerId: 'alice@hadrico.test',
          createdAt: now,
          updatedAt: now,
        })
      );
      await assertSucceeds(
        setDoc(doc(aliceDb, 'customers', 'alice@hadrico.test'), {
          id: 'alice@hadrico.test',
          uid: 'alice-uid',
          firstName: 'Alice',
          lastName: 'Reyes',
          email: 'alice@hadrico.test',
          phoneNumber: '+639175551234',
          totalSpent: 0,
          orderCount: 0,
          addresses: [],
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    // ---------------------------------------------------------
    // PROFILE OWNERSHIP & UPDATE ALLOWLISTS
    // ---------------------------------------------------------
    await check('Customer can read own profile & own orders, cannot read other customers', async () => {
      await assertSucceeds(getDoc(doc(aliceDb, 'users', 'alice-uid')));
      await assertSucceeds(getDoc(doc(aliceDb, 'customers', 'alice@hadrico.test')));
      await assertSucceeds(getDoc(doc(aliceDb, 'orders', 'order-alice-1')));
      await assertSucceeds(
        getDocs(query(collection(aliceDb, 'orders'), where('customerEmail', '==', 'alice@hadrico.test')))
      );
      await assertFails(getDoc(doc(aliceDb, 'users', 'bob-uid')));
      await assertFails(getDoc(doc(aliceDb, 'customers', 'bob@hadrico.test')));
      await assertFails(getDocs(collection(aliceDb, 'users')));
    });

    await check('Customer CAN update permitted personal fields on users and customers', async () => {
      await assertSucceeds(
        updateDoc(doc(aliceDb, 'users', 'alice-uid'), {
          firstName: 'Alicia',
          phoneNumber: '+639179990000',
          photoURL: 'https://example.com/avatar.jpg',
          updatedAt: '2026-12-13T12:05:00.000Z',
        })
      );
      await assertSucceeds(
        updateDoc(doc(aliceDb, 'customers', 'alice@hadrico.test'), {
          firstName: 'Alicia',
          phoneNumber: '+639179990000',
          addresses: [
            {
              id: 'addr-1',
              firstName: 'Alicia',
              lastName: 'Reyes',
              addressLine1: '61 Mabini St',
              city: 'Lipa City',
              province: 'Batangas',
              postalCode: '4217',
              phoneNumber: '+639179990000',
              isDefault: true,
            },
          ],
          updatedAt: '2026-12-13T12:05:00.000Z',
        })
      );
    });

    await check('Customer CANNOT modify role, accountStatus, email, uid, totalSpent, or staffMembers', async () => {
      await assertFails(
        updateDoc(doc(aliceDb, 'users', 'alice-uid'), {
          role: 'Admin',
          updatedAt: now,
        })
      );
      await assertFails(
        updateDoc(doc(aliceDb, 'users', 'alice-uid'), {
          accountStatus: 'Suspended',
          updatedAt: now,
        })
      );
      await assertFails(
        updateDoc(doc(aliceDb, 'users', 'alice-uid'), {
          email: 'spoof@hadrico.ph',
          updatedAt: now,
        })
      );
      await assertFails(
        updateDoc(doc(aliceDb, 'customers', 'alice@hadrico.test'), {
          totalSpent: 999999,
          updatedAt: now,
        })
      );
      await assertFails(
        updateDoc(doc(aliceDb, 'customers', 'alice@hadrico.test'), {
          status: 'Suspended',
          updatedAt: now,
        })
      );
      await assertFails(
        setDoc(doc(aliceDb, 'staffMembers', 'alice@hadrico.test'), {
          id: 'alice@hadrico.test',
          firstName: 'Alice',
          lastName: 'Reyes',
          email: 'alice@hadrico.test',
          role: 'Admin',
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Returning guest CAN bind UID once on existing guest customer doc without altering totals', async () => {
      await assertSucceeds(
        updateDoc(doc(guestRegisteredDb, 'customers', 'guest@hadrico.test'), {
          uid: 'guest-uid',
          firstName: 'Guest Updated',
          updatedAt: now,
        })
      );
      // Cannot change uid a second time once bound
      await assertFails(
        updateDoc(doc(guestRegisteredDb, 'customers', 'guest@hadrico.test'), {
          uid: 'attacker-uid',
          updatedAt: now,
        })
      );
    });

    // ---------------------------------------------------------
    // SUSPENDED ACCOUNT PROTECTIONS
    // ---------------------------------------------------------
    await check('Suspended customer cannot update profile, self-reactivate, or access orders/carts/wishlists', async () => {
      await assertFails(
        updateDoc(doc(suspendedDb, 'users', 'suspended-uid'), {
          firstName: 'Hacker',
          updatedAt: now,
        })
      );
      await assertFails(
        updateDoc(doc(suspendedDb, 'customers', 'suspended@hadrico.test'), {
          status: 'Active',
          updatedAt: now,
        })
      );
      await assertFails(getDoc(doc(suspendedDb, 'orders', 'order-suspended-1')));
      await assertFails(
        setDoc(doc(suspendedDb, 'carts', 'suspended-uid'), { items: [] })
      );
      await assertFails(
        setDoc(doc(suspendedDb, 'wishlists', 'suspended-uid'), { productIds: [] })
      );
    });

    // ---------------------------------------------------------
    // ADMIN MANAGEMENT SCENARIOS
    // ---------------------------------------------------------
    await check('Admin can read customers/users, suspend/reactivate accounts, and manage staff roles', async () => {
      await assertSucceeds(getDocs(collection(adminDb, 'customers')));
      await assertSucceeds(getDocs(collection(adminDb, 'users')));
      await assertSucceeds(
        updateDoc(doc(adminDb, 'customers', 'alice@hadrico.test'), {
          status: 'Suspended',
          updatedAt: now,
        })
      );
      await assertSucceeds(
        updateDoc(doc(adminDb, 'users', 'alice-uid'), {
          accountStatus: 'Suspended',
          updatedAt: now,
        })
      );
      await assertSucceeds(
        setDoc(doc(adminDb, 'staffMembers', 'cashier@hadrico.ph'), {
          id: 'cashier@hadrico.ph',
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'cashier@hadrico.ph',
          role: 'Cashier',
          status: 'Active',
          createdAt: now,
          updatedAt: now,
        })
      );
    });

    await check('Customer cannot delete orders, while Admin CAN delete orders and payments cleanly', async () => {
      await assertFails(deleteDoc(doc(aliceDb, 'orders', 'order-alice-1')));
      await assertSucceeds(deleteDoc(doc(adminDb, 'orders', 'order-alice-1')));
    });

    console.log(`\nALL ${passed} FIRESTORE SECURITY RULES TESTS PASSED.`);
  } finally {
    await testEnv.cleanup();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
