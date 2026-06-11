// Отвечает за типы пользователя и auth DTO.

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  emailConfirmed?: boolean;
};

export type AuthResponse = {
  accessToken: string;
  user?: CurrentUser;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
};

export type ConfirmEmailPayload = {
  email: string;
  code: string;
};
