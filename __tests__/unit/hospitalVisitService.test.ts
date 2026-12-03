import {
  addHospitalVisitService,
  getHospitalVisits,
  subscribeToHospitalVisits,
  deleteHospitalVisit,
} from '../../services/firebase/hospitalVisitService';
import {
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  collection,
  doc,
  Timestamp,
} from 'firebase/firestore';

// All Firebase methods are auto-mocked via jest.setup.js
const mockAddDoc = addDoc as jest.Mock;
const mockSetDoc = setDoc as jest.Mock;
const mockUpdateDoc = updateDoc as jest.Mock;
const mockDeleteDoc = deleteDoc as jest.Mock;
const mockGetDocs = getDocs as jest.Mock;
const mockOnSnapshot = onSnapshot as jest.Mock;
const mockQuery = query as jest.Mock;
const mockOrderBy = orderBy as jest.Mock;
const mockCollection = collection as jest.Mock;
const mockDoc = doc as jest.Mock;
const mockTimestamp = Timestamp as unknown as { now: jest.Mock; fromDate: jest.Mock };

const mockDocRef = { id: 'mock-visit-id' };
const mockUnsubscribe = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockCollection.mockReturnValue('mock-collection-ref');
  mockDoc.mockReturnValue('mock-doc-ref');
  mockQuery.mockReturnValue('mock-query-ref');
  mockOrderBy.mockReturnValue('mock-order-by');
  mockAddDoc.mockResolvedValue(mockDocRef);
  mockUpdateDoc.mockResolvedValue(undefined);
  mockDeleteDoc.mockResolvedValue(undefined);
  mockGetDocs.mockResolvedValue({ docs: [] });
  mockOnSnapshot.mockReturnValue(mockUnsubscribe);
});

describe('addHospitalVisitService', () => {
  const visitData = {
    date: { seconds: 1000, nanoseconds: 0 } as any,
    week: 20,
    type: 'ultrasound' as const,
    weight: 140,
    bloodPressure: '110/70',
    notes: 'Anatomy scan',
  };

  it('saves the visit in one write, at the right path, with its id already in it', async () => {
    mockDoc.mockReturnValueOnce(mockDocRef);
    const id = await addHospitalVisitService('user-1', 'preg-1', visitData);

    expect(mockCollection).toHaveBeenCalledWith(
      expect.anything(),
      'users',
      'user-1',
      'pregnancies',
      'preg-1',
      'hospitalVisits'
    );
    expect(mockDoc).toHaveBeenCalledWith('mock-collection-ref'); // a new id, generated locally
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [ref, data] = mockSetDoc.mock.calls[0];
    expect(ref).toBe(mockDocRef);
    expect(data).toMatchObject({
      id: mockDocRef.id,
      pregnancyId: 'preg-1',
      week: 20,
      type: 'ultrasound',
      weight: 140,
      bloodPressure: '110/70',
    });
    expect(data).toHaveProperty('createdAt');
    expect(id).toBe(mockDocRef.id);
    // No second round trip to write the id back.
    expect(mockAddDoc).not.toHaveBeenCalled();
    expect(mockUpdateDoc).not.toHaveBeenCalled();
  });

  it("doesn't keep the form waiting when the server is slow to confirm", async () => {
    jest.useFakeTimers();
    try {
      mockDoc.mockReturnValueOnce(mockDocRef);
      mockSetDoc.mockReturnValueOnce(new Promise(() => {})); // never confirmed
      const saving = addHospitalVisitService('user-1', 'preg-1', visitData);
      await jest.advanceTimersByTimeAsync(800);
      await expect(saving).resolves.toBe(mockDocRef.id);
    } finally {
      jest.useRealTimers();
    }
  });

  it('still reports a quick server rejection (e.g. a security rule)', async () => {
    mockDoc.mockReturnValueOnce(mockDocRef);
    mockSetDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(addHospitalVisitService('user-1', 'preg-1', visitData)).rejects.toThrow('permission-denied');
  });

  it('includes createdAt set via Timestamp.now()', async () => {
    mockDoc.mockReturnValueOnce(mockDocRef);
    await addHospitalVisitService('user-1', 'preg-1', visitData);

    expect(mockTimestamp.now).toHaveBeenCalled();
  });
});

describe('getHospitalVisits', () => {
  it('queries the correct collection ordered by date descending', async () => {
    await getHospitalVisits('user-1', 'preg-1');

    expect(mockCollection).toHaveBeenCalledWith(
      expect.anything(),
      'users',
      'user-1',
      'pregnancies',
      'preg-1',
      'hospitalVisits'
    );
    expect(mockOrderBy).toHaveBeenCalledWith('date', 'desc');
    expect(mockQuery).toHaveBeenCalledWith('mock-collection-ref', 'mock-order-by');
    expect(mockGetDocs).toHaveBeenCalledWith('mock-query-ref');
  });

  it('maps snapshot docs to HospitalVisit objects', async () => {
    const mockVisit = { id: 'visit-1', pregnancyId: 'preg-1', week: 20, type: 'checkup' };
    mockGetDocs.mockResolvedValueOnce({
      docs: [{ data: () => mockVisit }],
    });

    const visits = await getHospitalVisits('user-1', 'preg-1');

    expect(visits).toEqual([mockVisit]);
  });

  it('propagates errors from getDocs', async () => {
    mockGetDocs.mockRejectedValueOnce(new Error('firestore down'));

    await expect(getHospitalVisits('user-1', 'preg-1')).rejects.toThrow('firestore down');
  });
});

describe('subscribeToHospitalVisits', () => {
  it('calls onSnapshot with a query ordered by date descending', () => {
    const callback = jest.fn();

    subscribeToHospitalVisits('user-1', 'preg-1', callback);

    expect(mockCollection).toHaveBeenCalledWith(
      expect.anything(),
      'users',
      'user-1',
      'pregnancies',
      'preg-1',
      'hospitalVisits'
    );
    expect(mockOrderBy).toHaveBeenCalledWith('date', 'desc');
    expect(mockQuery).toHaveBeenCalledWith('mock-collection-ref', 'mock-order-by');
    // Second function is the error handler (listener failures are logged, not swallowed).
    expect(mockOnSnapshot).toHaveBeenCalledWith('mock-query-ref', expect.any(Function), expect.any(Function));
  });

  it('returns the unsubscribe function from onSnapshot', () => {
    const callback = jest.fn();
    const unsubscribe = subscribeToHospitalVisits('user-1', 'preg-1', callback);

    expect(unsubscribe).toBe(mockUnsubscribe);
  });

  it('maps snapshot docs to HospitalVisit objects with id from doc.id', () => {
    const callback = jest.fn();
    const mockVisitData = { pregnancyId: 'preg-1', week: 20, type: 'checkup' };

    mockOnSnapshot.mockImplementationOnce((_q: unknown, cb: Function) => {
      cb({
        docs: [{ id: 'visit-abc', data: () => mockVisitData }],
      });
      return mockUnsubscribe;
    });

    subscribeToHospitalVisits('user-1', 'preg-1', callback);

    expect(callback).toHaveBeenCalledWith([{ id: 'visit-abc', ...mockVisitData }]);
  });
});

describe('deleteHospitalVisit', () => {
  it('calls deleteDoc with the correct document path', async () => {
    await deleteHospitalVisit('user-1', 'preg-1', 'visit-xyz');

    expect(mockDoc).toHaveBeenCalledWith(
      expect.anything(),
      'users',
      'user-1',
      'pregnancies',
      'preg-1',
      'hospitalVisits',
      'visit-xyz'
    );
    expect(mockDeleteDoc).toHaveBeenCalledWith('mock-doc-ref');
  });

  it('resolves without error on successful deletion', async () => {
    await expect(
      deleteHospitalVisit('user-1', 'preg-1', 'visit-xyz')
    ).resolves.toBeUndefined();
  });

  it('propagates errors from deleteDoc', async () => {
    mockDeleteDoc.mockRejectedValueOnce(new Error('permission denied'));

    await expect(
      deleteHospitalVisit('user-1', 'preg-1', 'visit-xyz')
    ).rejects.toThrow('permission denied');
  });
});
