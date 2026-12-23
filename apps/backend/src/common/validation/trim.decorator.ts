// Обрезает пробелы по краям строки до проверки, чтобы имя из одних пробелов не проходило MinLength.
import { Transform } from 'class-transformer';

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
