import { getAuthToken } from './session';

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export class ApiError extends Error {
  statusCode: number;
  errorCode?: string;
  quota?: Record<string, any>;

  constructor(
    message: string,
    statusCode: number,
    errorCode?: string,
    quota?: Record<string, any>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.quota = quota;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMsg = `Yêu cầu thất bại (${res.status})`;
    let errorCode: string | undefined;
    let quota: Record<string, any> | undefined;
    try {
      const data = await res.json();
      errMsg = Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || errMsg;
      errorCode = data.errorCode;
      quota = data.quota;
    } catch {
      // ignore non-json error payload
    }
    throw new ApiError(errMsg, res.status, errorCode, quota);
  }

  return res.json();
}
