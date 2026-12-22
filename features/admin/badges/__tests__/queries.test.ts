import { createClient as createAnonymousClient } from '@supabase/supabase-js';

import { getPublishedBadges } from '../queries';

jest.mock('next/cache', () => ({ unstable_cache: jest.fn((callback: unknown) => callback) }));
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('@/lib/supabase/server', () => ({ createClient: jest.fn() }));
jest.mock('@/lib/supabase/config', () => ({
  getSupabasePublicConfig: () => ({ publishableKey: 'publishable', url: 'https://project.example' }),
}));

const BADGE_ID = '123e4567-e89b-42d3-a456-426614174000';
const IMAGE_PATH = `${BADGE_ID}/223e4567-e89b-42d3-a456-426614174000.png`;
const ROW = {
  id: BADGE_ID,
  image_path: IMAGE_PATH,
  issuer: 'Amazon Web Services',
  label: 'Training badge',
  title: 'AWS Cloud Quest',
  verify_url: 'https://www.credly.com/badges/example',
};

function client(result: { data: unknown; error: unknown }) {
  const query = {
    eq: jest.fn().mockReturnThis(),
    order: jest.fn().mockResolvedValue(result),
    select: jest.fn().mockReturnThis(),
  };
  const getPublicUrl = jest.fn((path: string) => ({ data: { publicUrl: `https://project.example/badge-images/${path}` } }));
  jest.mocked(createAnonymousClient).mockReturnValue({
    from: jest.fn(() => query),
    storage: { from: jest.fn(() => ({ getPublicUrl })) },
  } as never);
  return query;
}

describe('getPublishedBadges', () => {
  let log: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => log.mockRestore());

  it('asks for published badges only and returns only what visitors need', async () => {
    const query = client({ data: [ROW], error: null });

    await expect(getPublishedBadges()).resolves.toEqual([
      {
        id: BADGE_ID,
        imageUrl: `https://project.example/badge-images/${IMAGE_PATH}`,
        issuer: 'Amazon Web Services',
        label: 'Training badge',
        title: 'AWS Cloud Quest',
        verifyUrl: 'https://www.credly.com/badges/example',
      },
    ]);
    expect(query.eq).toHaveBeenCalledWith('is_published', true);
    expect(query.select).toHaveBeenCalledWith('id,title,issuer,label,image_path,verify_url');
  });

  it.each([
    ['a picture outside its own folder', { image_path: 'another-badge/picture.png' }],
    ['no picture', { image_path: null }],
    ['a script link', { verify_url: 'javascript:alert(1)' }],
    ['a link that is not HTTPS', { verify_url: 'http://www.credly.com/badges/example' }],
    ['a link with a hidden user name', { verify_url: 'https://www.credly.com@evil.example/' }],
    ['no link', { verify_url: null }],
  ])('leaves out a badge with %s and keeps the others', async (_name, broken) => {
    client({ data: [{ ...ROW, ...broken }, ROW], error: null });

    await expect(getPublishedBadges()).resolves.toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('throws when the query fails, so a failure is never cached, and logs only its code', async () => {
    client({ data: null, error: { code: 'db', message: 'secret detail' } });

    await expect(getPublishedBadges()).rejects.toThrow('Published badges are unavailable.');
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret detail');
  });
});
