// Подмодуль diagrams: Валидирует формат, размер и размеры PNG-превью диаграммы.

import { ValidateBy, type ValidationOptions } from 'class-validator';

export const DIAGRAM_PREVIEW_MAX_BYTES = 512 * 1024;
export const DIAGRAM_PREVIEW_MAX_WIDTH = 400;
export const DIAGRAM_PREVIEW_MAX_HEIGHT = 300;

const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_IHDR_OFFSET = 12;
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;
const PNG_HEADER_LENGTH = 24;
const MAX_BASE64_LENGTH = 4 * Math.ceil(DIAGRAM_PREVIEW_MAX_BYTES / 3);

export const DIAGRAM_PREVIEW_MAX_DATA_URL_LENGTH =
  PNG_DATA_URL_PREFIX.length + MAX_BASE64_LENGTH;

function hasValidBase64Encoding(value: string): boolean {
  return (
    value.length > 0 &&
    value.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

export function isDiagramPreviewImage(value: unknown): boolean {
  if (typeof value !== 'string' || !value.startsWith(PNG_DATA_URL_PREFIX)) {
    return false;
  }

  const encodedImage = value.slice(PNG_DATA_URL_PREFIX.length);
  if (
    encodedImage.length > MAX_BASE64_LENGTH ||
    !hasValidBase64Encoding(encodedImage)
  ) {
    return false;
  }

  const image = Buffer.from(encodedImage, 'base64');
  if (
    image.length > DIAGRAM_PREVIEW_MAX_BYTES ||
    image.length < PNG_HEADER_LENGTH ||
    !image.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE) ||
    image.toString('ascii', PNG_IHDR_OFFSET, PNG_IHDR_OFFSET + 4) !== 'IHDR'
  ) {
    return false;
  }

  const width = image.readUInt32BE(PNG_WIDTH_OFFSET);
  const height = image.readUInt32BE(PNG_HEIGHT_OFFSET);

  return (
    width > 0 &&
    width <= DIAGRAM_PREVIEW_MAX_WIDTH &&
    height > 0 &&
    height <= DIAGRAM_PREVIEW_MAX_HEIGHT
  );
}

export function IsDiagramPreviewImage(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isDiagramPreviewImage',
      validator: {
        validate: isDiagramPreviewImage,
        defaultMessage: () =>
          'previewImage must be a PNG data URL up to 512 KiB and 400x300 pixels',
      },
    },
    validationOptions,
  );
}
