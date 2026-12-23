// Распознаёт нарушение уникального индекса, чтобы сервис ответил понятной 4xx вместо 500.
import { Prisma } from '../../../generated/prisma/client';

export const isUniqueConstraintViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
