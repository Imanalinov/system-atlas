// Отвечает за единые правила email и пароля для всех сценариев авторизации.
import * as bcrypt from 'bcrypt';

const PASSWORD_SALT_ROUNDS = 12;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const hashPassword = (password: string) =>
  bcrypt.hash(password, PASSWORD_SALT_ROUNDS);
