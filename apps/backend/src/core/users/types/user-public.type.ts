// Описывает публичное представление пользователя без чувствительных данных.
import { User } from '../../../../generated/prisma/client';

export type PublicUser = Omit<User, 'passwordHash'>;
