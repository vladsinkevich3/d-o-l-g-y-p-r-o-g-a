import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Category,
  CurrencyCode,
  DebtTransaction,
  Person,
  ReceiptRecord,
  RepaymentSchedule,
} from '../types/debt';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
}

function sanitizeStr(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function sanitizeColor(hex: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#64748b';
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  baseCurrency: CurrencyCode
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        displayName: sanitizeStr(displayName || 'Пользователь', 100) || 'Пользователь',
        baseCurrency,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserBaseCurrency(
  uid: string,
  displayName: string,
  baseCurrency: CurrencyCode
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: sanitizeStr(displayName || 'Пользователь', 100) || 'Пользователь',
      baseCurrency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserCollections(
  uid: string,
  callbacks: {
    onPeople: (items: Person[]) => void;
    onCategories: (items: Category[]) => void;
    onTransactions: (items: DebtTransaction[]) => void;
    onSchedules: (items: RepaymentSchedule[]) => void;
    onProfileCurrency: (currency: CurrencyCode) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      const data = snap.data();
      if (data?.baseCurrency) {
        callbacks.onProfileCurrency(data.baseCurrency as CurrencyCode);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      } catch (e) {
        callbacks.onError(e as Error);
      }
    }
  );

  const unsubPeople = onSnapshot(
    query(collection(db, `users/${uid}/people`), where('ownerId', '==', uid), limit(200)),
    (snap) => {
      callbacks.onPeople(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            name: String(x.name ?? ''),
            telegram: String(x.telegram ?? ''),
            phone: String(x.phone ?? ''),
            note: String(x.note ?? ''),
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/people`);
      } catch (e) {
        callbacks.onError(e as Error);
      }
    }
  );

  const unsubCategories = onSnapshot(
    query(collection(db, `users/${uid}/categories`), where('ownerId', '==', uid), limit(100)),
    (snap) => {
      callbacks.onCategories(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            name: String(x.name ?? ''),
            color: String(x.color ?? '#64748b'),
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/categories`);
      } catch (e) {
        callbacks.onError(e as Error);
      }
    }
  );

  const unsubTransactions = onSnapshot(
    query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(1000)),
    (snap) => {
      callbacks.onTransactions(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            personId: String(x.personId ?? ''),
            categoryId: String(x.categoryId ?? ''),
            type: x.type,
            amount: Number(x.amount ?? 0),
            currency: x.currency,
            date: String(x.date ?? ''),
            dueDate: String(x.dueDate ?? ''),
            note: String(x.note ?? ''),
            receiptId: String(x.receiptId ?? ''),
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/transactions`);
      } catch (e) {
        callbacks.onError(e as Error);
      }
    }
  );

  const unsubSchedules = onSnapshot(
    query(collection(db, `users/${uid}/schedules`), where('ownerId', '==', uid), limit(250)),
    (snap) => {
      callbacks.onSchedules(
        snap.docs.map((d) => {
          const x = d.data();
          return {
            id: d.id,
            personId: String(x.personId ?? ''),
            amount: Number(x.amount ?? 0),
            currency: x.currency,
            dueDate: String(x.dueDate ?? ''),
            status: x.status,
            note: String(x.note ?? ''),
            linkedTxId: String(x.linkedTxId ?? ''),
          };
        })
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `users/${uid}/schedules`);
      } catch (e) {
        callbacks.onError(e as Error);
      }
    }
  );

  return () => {
    unsubProfile();
    unsubPeople();
    unsubCategories();
    unsubTransactions();
    unsubSchedules();
  };
}

export async function cloudUpsertPerson(uid: string, person: Person, isNew: boolean): Promise<void> {
  const id = sanitizeId(person.id);
  const path = `users/${uid}/people/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'people', id);
    if (isNew) {
      await setDoc(ref, {
        id,
        ownerId: uid,
        name: sanitizeStr(person.name, 80) || 'Без имени',
        telegram: sanitizeStr(person.telegram, 64),
        phone: sanitizeStr(person.phone, 32),
        note: sanitizeStr(person.note, 300),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: sanitizeStr(person.name, 80) || 'Без имени',
        telegram: sanitizeStr(person.telegram, 64),
        phone: sanitizeStr(person.phone, 32),
        note: sanitizeStr(person.note, 300),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeletePerson(uid: string, personId: string): Promise<void> {
  const id = sanitizeId(personId);
  const path = `users/${uid}/people/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'people', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudUpsertCategory(
  uid: string,
  category: Category,
  isNew: boolean
): Promise<void> {
  const id = sanitizeId(category.id);
  const path = `users/${uid}/categories/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'categories', id);
    if (isNew) {
      await setDoc(ref, {
        id,
        ownerId: uid,
        name: sanitizeStr(category.name, 50) || 'Категория',
        color: sanitizeColor(category.color),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: sanitizeStr(category.name, 50) || 'Категория',
        color: sanitizeColor(category.color),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudDeleteCategory(uid: string, categoryId: string): Promise<void> {
  const id = sanitizeId(categoryId);
  const path = `users/${uid}/categories/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudSaveTransaction(
  uid: string,
  tx: DebtTransaction,
  isNew: boolean,
  receipt?: ReceiptRecord | null
): Promise<void> {
  const id = sanitizeId(tx.id);
  const path = `users/${uid}/transactions/${id}`;
  try {
    const batch = writeBatch(db);
    const txRef = doc(db, 'users', uid, 'transactions', id);

    if (isNew) {
      batch.set(txRef, {
        id,
        ownerId: uid,
        personId: sanitizeId(tx.personId),
        categoryId: sanitizeId(tx.categoryId),
        type: tx.type,
        amount: Math.max(0.01, Math.min(1000000000, Number(tx.amount))),
        currency: tx.currency,
        date: sanitizeStr(tx.date, 10),
        dueDate: sanitizeStr(tx.dueDate, 10),
        note: sanitizeStr(tx.note, 400),
        receiptId: receipt ? sanitizeId(receipt.id) : sanitizeStr(tx.receiptId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(txRef, {
        personId: sanitizeId(tx.personId),
        categoryId: sanitizeId(tx.categoryId),
        type: tx.type,
        amount: Math.max(0.01, Math.min(1000000000, Number(tx.amount))),
        currency: tx.currency,
        date: sanitizeStr(tx.date, 10),
        dueDate: sanitizeStr(tx.dueDate, 10),
        note: sanitizeStr(tx.note, 400),
        receiptId: receipt ? sanitizeId(receipt.id) : sanitizeStr(tx.receiptId, 128),
        updatedAt: serverTimestamp(),
      });
    }

    if (receipt) {
      const recId = sanitizeId(receipt.id);
      const recRef = doc(db, 'users', uid, 'receipts', recId);
      batch.set(recRef, {
        id: recId,
        ownerId: uid,
        txId: id,
        dataUrl: receipt.dataUrl.slice(0, 300000),
        fileName: sanitizeStr(receipt.fileName || 'receipt.jpg', 120) || 'receipt.jpg',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudSaveBulkTransactions(
  uid: string,
  txs: DebtTransaction[],
  receipt?: ReceiptRecord | null
): Promise<void> {
  const path = `users/${uid}/transactions`;
  try {
    const ops: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];
    for (let i = 0; i < txs.length; i++) {
      const tx = txs[i];
      const id = sanitizeId(tx.id);
      const txRef = doc(db, 'users', uid, 'transactions', id);
      const recId = i === 0 && receipt ? sanitizeId(receipt.id) : '';
      ops.push((batch) => {
        batch.set(txRef, {
          id,
          ownerId: uid,
          personId: sanitizeId(tx.personId),
          categoryId: sanitizeId(tx.categoryId),
          type: tx.type,
          amount: Math.max(0.01, Math.min(1000000000, Number(tx.amount))),
          currency: tx.currency,
          date: sanitizeStr(tx.date, 10),
          dueDate: sanitizeStr(tx.dueDate, 10),
          note: sanitizeStr(tx.note, 400),
          receiptId: recId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    if (receipt && txs.length > 0) {
      const recId = sanitizeId(receipt.id);
      const recRef = doc(db, 'users', uid, 'receipts', recId);
      const firstTxId = sanitizeId(txs[0].id);
      ops.push((batch) => {
        batch.set(recRef, {
          id: recId,
          ownerId: uid,
          txId: firstTxId,
          dataUrl: receipt.dataUrl.slice(0, 300000),
          fileName: sanitizeStr(receipt.fileName || 'receipt.jpg', 120) || 'receipt.jpg',
          createdAt: serverTimestamp(),
        });
      });
    }

    for (let start = 0; start < ops.length; start += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(start, start + 400)) {
        op(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cloudDeleteTransaction(
  uid: string,
  txId: string,
  receiptId?: string
): Promise<void> {
  const id = sanitizeId(txId);
  const path = `users/${uid}/transactions/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'transactions', id));
    if (receiptId) {
      batch.delete(doc(db, 'users', uid, 'receipts', sanitizeId(receiptId)));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudSaveSchedule(
  uid: string,
  schedule: RepaymentSchedule,
  isNew: boolean
): Promise<void> {
  const id = sanitizeId(schedule.id);
  const path = `users/${uid}/schedules/${id}`;
  try {
    const ref = doc(db, 'users', uid, 'schedules', id);
    if (isNew) {
      await setDoc(ref, {
        id,
        ownerId: uid,
        personId: sanitizeId(schedule.personId),
        amount: Math.max(0.01, Math.min(1000000000, Number(schedule.amount))),
        currency: schedule.currency,
        dueDate: sanitizeStr(schedule.dueDate, 10),
        status: 'pending',
        note: sanitizeStr(schedule.note, 300),
        linkedTxId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        personId: sanitizeId(schedule.personId),
        amount: Math.max(0.01, Math.min(1000000000, Number(schedule.amount))),
        currency: schedule.currency,
        dueDate: sanitizeStr(schedule.dueDate, 10),
        note: sanitizeStr(schedule.note, 300),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function cloudCompleteScheduleWithTx(
  uid: string,
  scheduleId: string,
  repaymentTx: DebtTransaction
): Promise<void> {
  const schedId = sanitizeId(scheduleId);
  const txId = sanitizeId(repaymentTx.id);
  const path = `users/${uid}/schedules/${schedId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'transactions', txId), {
      id: txId,
      ownerId: uid,
      personId: sanitizeId(repaymentTx.personId),
      categoryId: sanitizeId(repaymentTx.categoryId),
      type: repaymentTx.type,
      amount: Math.max(0.01, Math.min(1000000000, Number(repaymentTx.amount))),
      currency: repaymentTx.currency,
      date: sanitizeStr(repaymentTx.date, 10),
      dueDate: '',
      note: sanitizeStr(repaymentTx.note, 400),
      receiptId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'schedules', schedId), {
      status: 'completed',
      linkedTxId: txId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cloudDeleteSchedule(uid: string, scheduleId: string): Promise<void> {
  const id = sanitizeId(scheduleId);
  const path = `users/${uid}/schedules/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'schedules', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function cloudFetchReceipt(uid: string, receiptId: string): Promise<ReceiptRecord | null> {
  const id = sanitizeId(receiptId);
  const path = `users/${uid}/receipts/${id}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'receipts', id));
    if (!snap.exists()) return null;
    const x = snap.data();
    return {
      id: snap.id,
      txId: String(x.txId ?? ''),
      dataUrl: String(x.dataUrl ?? ''),
      fileName: String(x.fileName ?? 'receipt.jpg'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkCloudHasData(uid: string): Promise<boolean> {
  const path = `users/${uid}/transactions`;
  try {
    const snap = await getDocs(
      query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(1))
    );
    return !snap.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function cloudHasPdfTransactions(uid: string): Promise<boolean> {
  const path = `users/${uid}/transactions`;
  try {
    const snap = await getDocs(
      query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(500))
    );
    return snap.docs.some((d) => d.id.startsWith('pdf_'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function cloudSyncMissingRecords(
  uid: string,
  payload: {
    people: Person[];
    categories: Category[];
    transactions: DebtTransaction[];
    schedules: RepaymentSchedule[];
    receipts: Record<string, ReceiptRecord>;
  }
): Promise<{ addedCount: number }> {
  const path = `users/${uid}`;
  try {
    const [catSnap, peopleSnap, txSnap, schedSnap] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/categories`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/people`), where('ownerId', '==', uid), limit(300))),
      getDocs(query(collection(db, `users/${uid}/transactions`), where('ownerId', '==', uid), limit(1500))),
      getDocs(query(collection(db, `users/${uid}/schedules`), where('ownerId', '==', uid), limit(400))),
    ]);

    const existingCatIds = new Set(catSnap.docs.map((d) => d.id));
    const existingPeopleIds = new Set(peopleSnap.docs.map((d) => d.id));
    const existingTxIds = new Set(txSnap.docs.map((d) => d.id));
    const existingSchedIds = new Set(schedSnap.docs.map((d) => d.id));

    let addedCount = 0;

    // Step 1: Commit categories and people FIRST so Firestore existsAfter() rules succeed for subsequent transaction batches
    const prereqOps: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];
    for (const c of payload.categories) {
      const id = sanitizeId(c.id);
      if (existingCatIds.has(id)) continue;
      existingCatIds.add(id);
      addedCount += 1;
      prereqOps.push((batch) =>
        batch.set(doc(db, 'users', uid, 'categories', id), {
          id,
          ownerId: uid,
          name: sanitizeStr(c.name, 50) || 'Категория',
          color: sanitizeColor(c.color),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const p of payload.people) {
      const id = sanitizeId(p.id);
      if (existingPeopleIds.has(id)) continue;
      existingPeopleIds.add(id);
      addedCount += 1;
      prereqOps.push((batch) =>
        batch.set(doc(db, 'users', uid, 'people', id), {
          id,
          ownerId: uid,
          name: sanitizeStr(p.name, 80) || 'Контакт',
          telegram: sanitizeStr(p.telegram, 64),
          phone: sanitizeStr(p.phone, 32),
          note: sanitizeStr(p.note, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (let start = 0; start < prereqOps.length; start += 350) {
      const batch = writeBatch(db);
      for (const op of prereqOps.slice(start, start + 350)) {
        op(batch);
      }
      await batch.commit();
    }

    // Step 2: Commit missing transactions and schedules (references people & categories committed above)
    const txOps: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];
    const createdTxIds = new Set<string>();
    for (const tx of payload.transactions) {
      const id = sanitizeId(tx.id);
      if (existingTxIds.has(id)) continue;
      existingTxIds.add(id);
      createdTxIds.add(id);
      addedCount += 1;
      txOps.push((batch) =>
        batch.set(doc(db, 'users', uid, 'transactions', id), {
          id,
          ownerId: uid,
          personId: sanitizeId(tx.personId),
          categoryId: sanitizeId(tx.categoryId),
          type: tx.type,
          amount: Math.max(0.01, Math.min(1000000000, Number(tx.amount))),
          currency: tx.currency,
          date: sanitizeStr(tx.date, 10),
          dueDate: sanitizeStr(tx.dueDate, 10),
          note: sanitizeStr(tx.note, 400),
          receiptId: tx.receiptId ? sanitizeId(tx.receiptId) : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const sc of payload.schedules) {
      const id = sanitizeId(sc.id);
      if (existingSchedIds.has(id)) continue;
      existingSchedIds.add(id);
      addedCount += 1;
      txOps.push((batch) =>
        batch.set(doc(db, 'users', uid, 'schedules', id), {
          id,
          ownerId: uid,
          personId: sanitizeId(sc.personId),
          amount: Math.max(0.01, Math.min(1000000000, Number(sc.amount))),
          currency: sc.currency,
          dueDate: sanitizeStr(sc.dueDate, 10),
          status: sc.status,
          note: sanitizeStr(sc.note, 300),
          linkedTxId: sc.linkedTxId ? sanitizeId(sc.linkedTxId) : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (let start = 0; start < txOps.length; start += 350) {
      const batch = writeBatch(db);
      for (const op of txOps.slice(start, start + 350)) {
        op(batch);
      }
      await batch.commit();
    }

    // Step 3: Commit receipts referencing committed transactions
    const recOps: ((batch: ReturnType<typeof writeBatch>) => void)[] = [];
    for (const rec of Object.values(payload.receipts)) {
      const txId = sanitizeId(rec.txId);
      if (!createdTxIds.has(txId)) continue;
      const id = sanitizeId(rec.id);
      recOps.push((batch) =>
        batch.set(doc(db, 'users', uid, 'receipts', id), {
          id,
          ownerId: uid,
          txId,
          dataUrl: rec.dataUrl.slice(0, 300000),
          fileName: sanitizeStr(rec.fileName || 'receipt.jpg', 120) || 'receipt.jpg',
          createdAt: serverTimestamp(),
        })
      );
    }

    for (let start = 0; start < recOps.length; start += 350) {
      const batch = writeBatch(db);
      for (const op of recOps.slice(start, start + 350)) {
        op(batch);
      }
      await batch.commit();
    }

    return { addedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cloudImportLocalState(
  uid: string,
  payload: {
    people: Person[];
    categories: Category[];
    transactions: DebtTransaction[];
    schedules: RepaymentSchedule[];
    receipts: Record<string, ReceiptRecord>;
  }
): Promise<void> {
  await cloudSyncMissingRecords(uid, payload);
}
