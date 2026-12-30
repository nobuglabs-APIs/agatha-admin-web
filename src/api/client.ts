import type { TokenResponse } from './types';

const configuredApiBaseUrl = import.meta.env.VITE_AGATHA_API_BASE_URL;
const useLocalDevProxy = import.meta.env.DEV
  && (!configuredApiBaseUrl || /^https?:\/\/(localhost|127\.0\.0\.1):8080\/api\/v1\/?$/i.test(configuredApiBaseUrl));
const apiBaseUrl = (import.meta.env.PROD || useLocalDevProxy
  ? '/api/v1'
  : configuredApiBaseUrl || 'http://localhost:8080/api/v1')
  .replace(/\/+$/, '');

const ACCESS_TOKEN_KEY = 'agatha_admin_access_token';
const REFRESH_TOKEN_KEY = 'agatha_admin_refresh_token';
export const SESSION_EXPIRED_EVENT = 'agatha:session-expired';

function expireSession(): void {
  clearTokens();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function saveTokens(tokens: TokenResponse): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
}

export function clearTokens(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function hasSession(): boolean {
  return sessionStorage.getItem(ACCESS_TOKEN_KEY) !== null;
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const response = await fetch(`${apiBaseUrl}/auth/login`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const tokens = await parseResponse<TokenResponse>(response);
  saveTokens(tokens);
  return tokens;
}

export async function logoutSession(): Promise<void> {
  const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    clearTokens();
    return;
  }
  try {
    const response = await fetch(`${apiBaseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    await parseResponse<void>(response);
  } catch {
    // A revogação no servidor é opcional: a sessão local é limpa de qualquer forma.
  } finally {
    clearTokens();
  }
}

let renewalPromise: Promise<boolean> | null = null;

async function renewSession(): Promise<boolean> {
  const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;
  if (renewalPromise) return renewalPromise;

  renewalPromise = (async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        expireSession();
        return false;
      }
      saveTokens(await response.json() as TokenResponse);
      return true;
    } catch {
      return false;
    } finally {
      renewalPromise = null;
    }
  })();
  return renewalPromise;
}

async function requestResponse(path: string, method: string, body: unknown, retry = true): Promise<Response> {
  const headers = new Headers({ Accept: 'application/json' });
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${apiBaseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 401 && retry && token && await renewSession()) {
    return requestResponse(path, method, body, false);
  }
  return response;
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `O pedido falhou (${response.status}).`;
    const text = await response.text();
    if (text) {
      try {
        const body: unknown = JSON.parse(text);
        if (typeof body === 'object' && body !== null && 'message' in body
          && typeof body.message === 'string') {
          message = body.message;
        } else {
          message = text;
        }
      } catch {
        message = text;
      }
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await requestResponse(path, options.method || 'GET', options.body);
  return parseResponse<T>(response);
}

export function mediaUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (useLocalDevProxy) return path.startsWith('/') ? path : `/${path}`;
  const origin = apiBaseUrl.startsWith('http') ? new URL(apiBaseUrl).origin : '';
  return `${origin}${path.startsWith('/') ? '' : '/'}${path}`;
}
