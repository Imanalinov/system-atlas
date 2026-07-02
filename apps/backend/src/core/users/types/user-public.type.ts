// Описывает публичное представление пользователя без чувствительных данных.
import { Prisma } from '../../../../generated/prisma/client';

export const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
  updatedAt: true,
  lastSignedInAt: true,
  isEmailVerified: true,
} as const satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof PUBLIC_USER_SELECT;
}>;
