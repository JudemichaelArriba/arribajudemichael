import {
  BADGE_VERIFY_URL_MAX_LENGTH,
  MAX_BADGE_IMAGE_BYTES,
  isBadgeImagePath,
  validateBadgeFormData,
} from '../validation';

const BADGE_ID = '123e4567-e89b-42d3-a456-426614174000';
const FILE_ID = '223e4567-e89b-42d3-a456-426614174000';
const PNG_HEADER = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP_HEADER = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];

function badgeForm(values: Record<string, string> = {}, image?: File): FormData {
  const formData = new FormData();
  Object.entries({
    issuer: ' Amazon Web Services ',
    label: 'Training badge',
    title: 'AWS Cloud Quest: Cloud Practitioner',
    verifyUrl: 'https://www.credly.com/badges/example',
    ...values,
  }).forEach(([key, value]) => formData.set(key, value));
  if (image) formData.set('image', image);
  return formData;
}

// jsdom files cannot be read back, so the header is supplied directly.
function imageFile(type: string, header: number[], size = header.length): File {
  const file = new File([new Uint8Array(size)], 'badge', { type });
  Object.defineProperty(file, 'slice', {
    value: () => ({ arrayBuffer: async () => new Uint8Array(header).buffer }),
  });
  return file;
}

async function errorsFor(formData: FormData, hasExistingImage = false) {
  const result = await validateBadgeFormData(formData, { hasExistingImage });
  return result.success ? {} : result.fieldErrors;
}

describe('badge validation', () => {
  it('trims a draft and keeps the optional fields optional', async () => {
    await expect(validateBadgeFormData(badgeForm({ label: ' ', verifyUrl: '' }))).resolves.toEqual({
      data: {
        image: null,
        imageExtension: null,
        isPublished: false,
        issuer: 'Amazon Web Services',
        label: null,
        title: 'AWS Cloud Quest: Cloud Practitioner',
        verifyUrl: null,
      },
      success: true,
    });
  });

  it.each([
    'http://www.credly.com/badges/example',
    'javascript:alert(1)',
    'data:text/html,hello',
    'https://user:secret@example.com/badge',
    'https://example.com:8443/badge',
    'https://localhost/badge',
    'www.credly.com/badges/example',
    `https://example.com/${'a'.repeat(BADGE_VERIFY_URL_MAX_LENGTH)}`,
  ])('rejects the unsafe verify link %.60s', async (verifyUrl) => {
    await expect(errorsFor(badgeForm({ verifyUrl }))).resolves.toHaveProperty('verifyUrl');
  });

  it.each([
    ['title', { title: '' }],
    ['issuer', { issuer: 'a'.repeat(201) }],
    ['label', { label: 'a'.repeat(61) }],
  ])('rejects an invalid %s', async (field, values) => {
    await expect(errorsFor(badgeForm(values as Record<string, string>))).resolves.toHaveProperty(field);
  });

  it('requires an image and a verify link only when publishing', async () => {
    const published = badgeForm({ isPublished: 'true', verifyUrl: '' });

    const errors = await errorsFor(published);
    expect(errors).toHaveProperty('image');
    expect(errors).toHaveProperty('verifyUrl');
    await expect(errorsFor(badgeForm({ isPublished: 'true' }), true)).resolves.toEqual({});
  });

  it.each([
    ['image/png', PNG_HEADER, 'png'],
    ['image/webp', WEBP_HEADER, 'webp'],
  ])('accepts a real %s', async (type, header, extension) => {
    const result = await validateBadgeFormData(badgeForm({}, imageFile(type, header)));
    expect(result).toMatchObject({ data: { imageExtension: extension }, success: true });
  });

  it.each([
    ['an SVG', imageFile('image/svg+xml', [0x3c, 0x73, 0x76, 0x67])],
    ['a JPEG', imageFile('image/jpeg', [0xff, 0xd8, 0xff])],
    ['another file renamed to PNG', imageFile('image/png', [0x3c, 0x73, 0x76, 0x67])],
    ['an oversized PNG', imageFile('image/png', PNG_HEADER, MAX_BADGE_IMAGE_BYTES + 1)],
  ])('rejects %s', async (_name, image) => {
    await expect(errorsFor(badgeForm({}, image))).resolves.toHaveProperty('image');
  });

  it('accepts only image paths stored for the same badge', () => {
    expect(isBadgeImagePath(`${BADGE_ID}/${FILE_ID}.png`, BADGE_ID)).toBe(true);
    expect(isBadgeImagePath(`${FILE_ID}/${FILE_ID}.png`, BADGE_ID)).toBe(false);
    expect(isBadgeImagePath(`${BADGE_ID}/../${FILE_ID}.png`, BADGE_ID)).toBe(false);
    expect(isBadgeImagePath(`${BADGE_ID}/${FILE_ID}.svg`, BADGE_ID)).toBe(false);
  });
});
