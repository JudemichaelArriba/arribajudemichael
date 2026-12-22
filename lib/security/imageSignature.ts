const IMAGE_EXTENSIONS = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
} as const;

export type ImageMimeType = keyof typeof IMAGE_EXTENSIONS;
export type ImageExtension = (typeof IMAGE_EXTENSIONS)[ImageMimeType];

/** How many leading bytes `hasMatchingImageSignature` needs. */
export const IMAGE_SIGNATURE_BYTES = 16;

export function getImageExtension(mimeType: ImageMimeType): ImageExtension {
    return IMAGE_EXTENSIONS[mimeType];
}

/** The browser-supplied type is only a claim; the first bytes of the file must agree with it. */
export function hasMatchingImageSignature(bytes: Uint8Array, mimeType: ImageMimeType): boolean {
    if (mimeType === 'image/png') {
        const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        return png.every((byte, index) => bytes[index] === byte);
    }

    if (mimeType === 'image/jpeg') {
        return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }

    return (
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
    );
}
