'use client';

export interface SePayPgCheckoutInit {
  enabled: boolean;
  env: 'sandbox' | 'production';
  merchantId: string;
  checkout_url: string;
  fields: Record<string, string | number>;
}

export interface SePayPopupOptions {
  openInPopup?: boolean;
  windowName?: string;
}

/**
 * Mở cửa sổ thanh toán SePay Payment Gateway bằng POST form ẩn ký chữ ký HMAC-SHA256 (chuẩn luồng AkibaCore).
 */
export function submitSePayPgCheckoutForm(
  init: Pick<SePayPgCheckoutInit, 'checkout_url' | 'fields'>,
  options: SePayPopupOptions = {},
): Window | null {
  if (typeof window === 'undefined') return null;
  const { openInPopup = true, windowName = `pactvault_sepay_${Date.now()}` } = options;

  let popup: Window | null = null;
  let target = '_self';

  if (openInPopup) {
    const width = 540;
    const height = 780;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const features = `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`;
    popup = window.open('about:blank', windowName, features);
    target = popup ? windowName : '_blank';
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = init.checkout_url;
  form.target = target;
  form.style.display = 'none';

  for (const [key, value] of Object.entries(init.fields)) {
    if (value === undefined || value === null) continue;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
  form.remove();

  return popup;
}

export function closeSePayPopup(popup: Window | null): void {
  if (!popup) return;
  try {
    if (!popup.closed) {
      popup.close();
    }
  } catch {
    // Bỏ qua lỗi đóng cửa sổ khác miền (cross-origin)
  }
}
