// Подмодуль diagrams: Проверяет ограничения PNG-превью диаграммы.

import {
  DIAGRAM_PREVIEW_MAX_BYTES,
  isDiagramPreviewImage,
} from './diagram-preview-image.validator';

const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function createPngDataUrl(
  width: number,
  height: number,
  byteLength = 24,
): string {
  const image = Buffer.alloc(byteLength);
  PNG_SIGNATURE.copy(image);
  image.write('IHDR', 12, 'ascii');
  image.writeUInt32BE(width, 16);
  image.writeUInt32BE(height, 20);

  return `${PNG_DATA_URL_PREFIX}${image.toString('base64')}`;
}

describe('isDiagramPreviewImage', () => {
  it('accepts a PNG data URL within byte and dimension limits', () => {
    expect(isDiagramPreviewImage(createPngDataUrl(400, 300))).toBe(true);
  });

  it.each([
    ['a non-PNG data URL', 'data:image/jpeg;base64,AAAA'],
    ['malformed base64', `${PNG_DATA_URL_PREFIX}not-base64`],
    ['a wider image', createPngDataUrl(401, 300)],
    ['a taller image', createPngDataUrl(400, 301)],
    [
      'an oversized decoded image',
      createPngDataUrl(400, 300, DIAGRAM_PREVIEW_MAX_BYTES + 1),
    ],
  ])('rejects %s', (_case, value) => {
    expect(isDiagramPreviewImage(value)).toBe(false);
  });
});
