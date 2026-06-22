// Отвечает за генерацию стабильных slug-ключей пресетов и их полей.

const slugify = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Возвращает уникальный среди taken slug на основе value (fallback "item", суффикс -2, -3...).
export const buildUniqueKey = (value: string, taken: Iterable<string>): string => {
  const base = slugify(value) || 'item';
  const used = new Set(taken);

  if (!used.has(base)) {
    return base;
  }

  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) {
    suffix += 1;
  }

  return `${base}-${suffix}`;
};
