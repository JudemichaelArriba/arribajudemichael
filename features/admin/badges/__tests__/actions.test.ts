import { revalidatePath, updateTag } from 'next/cache';

import { requireUser } from '@/lib/auth/requireUser';
import { createClient } from '@/lib/supabase/server';
import { createBadge, deleteBadge, updateBadge } from '../actions';
import type { BadgeActionState } from '../types';
import { validateBadgeFormData } from '../validation';

jest.mock('next/cache', () => ({
  revalidatePath: jest.fn(),
  unstable_cache: jest.fn((callback: unknown) => callback),
  updateTag: jest.fn(),
}));
jest.mock('@/lib/auth/requireUser', () => ({ requireUser: jest.fn() }));
jest.mock('@/lib/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('../validation', () => ({
  ...jest.requireActual('../validation'),
  validateBadgeFormData: jest.fn(),
}));

const requireUserMock = jest.mocked(requireUser);
const createClientMock = jest.mocked(createClient);
const validationMock = jest.mocked(validateBadgeFormData);
const INITIAL_STATE: BadgeActionState = { attempt: 0, fieldErrors: {}, message: '', status: 'idle' };
const BADGE_ID = '123e4567-e89b-42d3-a456-426614174000';
const OLD_IMAGE = `${BADGE_ID}/223e4567-e89b-42d3-a456-426614174000.png`;

function validBadge() {
  validationMock.mockResolvedValue({
    data: {
      image: new File(['image'], 'badge.png', { type: 'image/png' }),
      imageExtension: 'png',
      isPublished: true,
      issuer: 'Amazon Web Services',
      label: 'Training badge',
      title: 'AWS Cloud Quest',
      verifyUrl: 'https://www.credly.com/badges/example',
    },
    success: true,
  });
}

/** A query whose every step chains and whose end (await or maybeSingle) gives `result`. */
function query(result: { data?: unknown; error: unknown }) {
  const insert = jest.fn().mockResolvedValue(result);
  const maybeSingle = jest.fn().mockResolvedValue(result);
  return {
    delete: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    insert,
    maybeSingle,
    select: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
  };
}

function expectPublicSiteRefreshed() {
  expect(updateTag).toHaveBeenCalledWith('badges');
  expect(revalidatePath).toHaveBeenCalledWith('/');
  expect(revalidatePath).toHaveBeenCalledWith('/dashboard/badges');
}

function client(...queries: ReturnType<typeof query>[]) {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const remove = jest.fn().mockResolvedValue({ error: null });
  const from = jest.fn();
  queries.forEach((item) => from.mockReturnValueOnce(item));
  createClientMock.mockResolvedValue({ from, storage: { from: jest.fn(() => ({ remove, upload })) } } as never);
  return { remove, upload };
}

describe('badge actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireUserMock.mockResolvedValue({ claims: {}, userId: 'admin-id' } as never);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it.each([
    ['create', () => createBadge(INITIAL_STATE, new FormData())],
    ['update', () => updateBadge(BADGE_ID, INITIAL_STATE, new FormData())],
    ['delete', () => deleteBadge(BADGE_ID, INITIAL_STATE, new FormData())],
  ])('stops %s before any work when nobody is signed in', async (_name, run) => {
    requireUserMock.mockRejectedValue(new Error('NEXT_REDIRECT'));

    await expect(run()).rejects.toThrow('NEXT_REDIRECT');
    expect(validationMock).not.toHaveBeenCalled();
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid badge identifier before reaching the database', async () => {
    await expect(updateBadge('../badge', INITIAL_STATE, new FormData())).resolves.toMatchObject({ status: 'error' });
    await expect(deleteBadge('../badge', INITIAL_STATE, new FormData())).resolves.toMatchObject({ status: 'error' });
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('stores the image in the badge folder and leaves numbering to the database', async () => {
    validBadge();
    const insertion = query({ error: null });
    const { upload } = client(insertion);

    const result = await createBadge(INITIAL_STATE, new FormData());

    const [row] = insertion.insert.mock.calls[0] as [Record<string, unknown>];
    expect(result.status).toBe('success');
    expect(row.image_path).toBe(upload.mock.calls[0][0]);
    expect(row.image_path).toMatch(new RegExp(`^${String(row.id)}/[0-9a-f-]{36}\\.png$`));
    expect(row).not.toHaveProperty('display_order');
    expectPublicSiteRefreshed();
  });

  it('removes the uploaded image when the badge cannot be created', async () => {
    validBadge();
    const { remove, upload } = client(query({ error: { code: 'db', message: 'secret detail' } }));

    const result = await createBadge(INITIAL_STATE, new FormData());

    expect(remove).toHaveBeenCalledWith([upload.mock.calls[0][0]]);
    expect(result.status).toBe('error');
    expect(JSON.stringify(result)).not.toContain('secret detail');
  });

  it('keeps the old image when an update fails and removes only the new one', async () => {
    validBadge();
    const { remove, upload } = client(
      query({ data: { id: BADGE_ID, image_path: OLD_IMAGE }, error: null }),
      query({ data: null, error: { code: 'db' } }),
    );

    const result = await updateBadge(BADGE_ID, INITIAL_STATE, new FormData());

    expect(result.status).toBe('error');
    expect(updateTag).not.toHaveBeenCalled();
    expect(remove.mock.calls).toEqual([[[upload.mock.calls[0][0]]]]);
  });

  it('removes the old image only after the replacement is saved', async () => {
    validBadge();
    const saved = query({ data: { id: BADGE_ID }, error: null });
    const { remove } = client(query({ data: { id: BADGE_ID, image_path: OLD_IMAGE }, error: null }), saved);

    const result = await updateBadge(BADGE_ID, INITIAL_STATE, new FormData());

    expect(result.status).toBe('success');
    expectPublicSiteRefreshed();
    expect(remove.mock.calls).toEqual([[[OLD_IMAGE]]]);
    expect(saved.maybeSingle.mock.invocationCallOrder[0]).toBeLessThan(remove.mock.invocationCallOrder[0]);
  });

  it('deletes the row before its image, and never a path outside the badge folder', async () => {
    const deletion = query({ data: { id: BADGE_ID, image_path: OLD_IMAGE }, error: null });
    const own = client(deletion);
    await expect(deleteBadge(BADGE_ID, INITIAL_STATE, new FormData())).resolves.toMatchObject({ status: 'success' });
    expectPublicSiteRefreshed();
    expect(own.remove).toHaveBeenCalledWith([OLD_IMAGE]);
    expect(deletion.maybeSingle.mock.invocationCallOrder[0]).toBeLessThan(own.remove.mock.invocationCallOrder[0]);

    const foreign = client(query({ data: { id: BADGE_ID, image_path: 'another-badge/image.png' }, error: null }));
    await expect(deleteBadge(BADGE_ID, INITIAL_STATE, new FormData())).resolves.toMatchObject({ status: 'success' });
    expect(foreign.remove).not.toHaveBeenCalled();
  });
});
