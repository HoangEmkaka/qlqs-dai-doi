export interface ApiEnvelope<T = any> {
  success: boolean;
  data: T;
  message?: string;
  meta?: any;
  errorCode?: string;
}

export interface UserInfo {
  username: string;
  vaiTro: 'ADMIN' | 'BP3_CHIHUY' | 'BP1_TRUCBAN' | 'BP2_LOPTRUONG' | 'MT1_QUANNHAN';
  hoTen: string;
  maQN?: string | null;
  maDVPhamVi?: string | null;
  tenDV?: string | null;
}

export interface OfflineQueueItem {
  idempotencyKey: string;
  loaiThaoTac: string;
  moTa: string;
  clientTimestamp: string;
  payload: Record<string, any>;
}

const TOKEN_KEY = 'qlqs_jwt_token';

export function localDateTimeInput(offsetHours = 0): string {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export function localDateInput(): string {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}
const USER_KEY = 'qlqs_user_info';
const OFFLINE_MODE_KEY = 'qlqs_simulated_offline';
const OFFLINE_QUEUE_KEY = 'qlqs_offline_queue';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser: (): UserInfo | null => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  setSession: (token: string, user: UserInfo) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export const offlineStorage = {
  isSimulatedOffline: () => localStorage.getItem(OFFLINE_MODE_KEY) === 'true',
  setSimulatedOffline: (val: boolean) => {
    localStorage.setItem(OFFLINE_MODE_KEY, val ? 'true' : 'false');
    window.dispatchEvent(new Event('qlqs-offline-change'));
  },
  getQueue: (): OfflineQueueItem[] => {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  },
  enqueue: (loaiThaoTac: string, moTa: string, payload: Record<string, any>) => {
    const queue = offlineStorage.getQueue();
    const item: OfflineQueueItem = {
      idempotencyKey: `OFF-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      loaiThaoTac,
      moTa,
      clientTimestamp: new Date().toISOString(),
      payload,
    };
    queue.push(item);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new Event('qlqs-offline-change'));
    return item;
  },
  clearQueue: () => {
    localStorage.setItem(OFFLINE_QUEUE_KEY, '[]');
    window.dispatchEvent(new Event('qlqs-offline-change'));
  },
};

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { offlineAction?: { type: string; desc: string; payload: any } } = {}
): Promise<ApiEnvelope<T>> {
  if (offlineStorage.isSimulatedOffline() && options.method && options.method !== 'GET' && options.offlineAction) {
    const queued = offlineStorage.enqueue(
      options.offlineAction.type,
      options.offlineAction.desc,
      options.offlineAction.payload
    );
    return {
      success: true,
      data: queued as unknown as T,
      message: `[Chế độ Offline] Đã lưu "${options.offlineAction.desc}" vào hàng đợi đồng bộ (${queued.idempotencyKey}).`,
    };
  }

  const token = authStorage.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(path.startsWith('/api') ? path : `/api${path}`, {
    ...options,
    headers,
  });

  const json: ApiEnvelope<T> = await res.json().catch(() => ({
    success: false,
    data: null as unknown as T,
    message: `Lỗi kết nối máy chủ (HTTP ${res.status}).`,
  }));

  if (!res.ok || !json.success) {
    if (res.status === 401 && !path.includes('/auth/login')) {
      authStorage.clear();
      window.dispatchEvent(new Event('qlqs-unauthorized'));
    }
    throw new Error(json.message || `Yêu cầu thất bại (${res.status})`);
  }

  return json;
}

export const api = {
  get: <T = any>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T = any>(
    path: string,
    body?: any,
    offlineAction?: { type: string; desc: string; payload: any }
  ) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
      offlineAction,
    }),
  put: <T = any>(path: string, body?: any) =>
    apiRequest<T>(path, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  patch: <T = any>(path: string, body?: any) =>
    apiRequest<T>(path, { method: 'PATCH', body: JSON.stringify(body ?? {}) }),
};
