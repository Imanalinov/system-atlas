// Хранит access token только в памяти текущей вкладки и очищает legacy browser storage.

const LEGACY_ACCESS_TOKEN_KEY = 'system-atlas:access-token';

let accessToken: string | null = null;

export const getAccessToken = () => accessToken;

export const setAccessToken = (token: string | null) => {
  accessToken = token;
};

export const clearLegacyStoredAccessToken = () => {
  localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
};
