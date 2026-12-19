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
    errorCode && (this.errorCode = errorCode);
    quota && (this.quota = quota);
  }
}

/**
 * Gọi API Backend sử dụng 100% HttpOnly Cookie (`credentials: 'include'`) do máy chủ ký & đối chiếu MySQL.
 * Tuyệt đối KHÔNG đọc JWT hay quyền hạn từ `localStorage` để vô hiệu hóa hoàn toàn việc chèn mã JS giả mạo trên trình duyệt.
 */
export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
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
