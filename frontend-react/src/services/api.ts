import {
  User, EventDetail, Ticket, EscrowBreakdown, HostProfile, VenueDispute, LedgerEntry, SystemSetting,
  AppNotification, NotificationPrefs, HostSummary, HostPage, Announcement, GuestList, HostRegistrations,
  RegistrationPayload
} from '../types';

export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080';
const PYTHON_BASE = import.meta.env.VITE_PYTHON_SERVICE_URL || 'http://localhost:8000';

export interface ApiResult<T> { success: boolean; message?: string; data: T; detail?: string }

function getAuthHeaders(): HeadersInit {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

/** JSON request that always resolves to the ApiResponse envelope (errors become success:false). */
async function req<T = any>(path: string, init: RequestInit = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`${API_BASE}${path}`, { ...init, headers: { ...getAuthHeaders(), ...(init.headers || {}) } });
    const text = await res.text();
    let body: any = null;
    try { body = text ? JSON.parse(text) : null; } catch { body = null; }
    if (body && typeof body === 'object' && 'success' in body) return body as ApiResult<T>;
    if (!res.ok) {
      const msg = res.status === 401 || res.status === 403 ? 'Please sign in to continue.' : `Request failed (${res.status})`;
      return { success: false, message: body?.message || msg, data: null as T };
    }
    return { success: true, data: body as T };
  } catch (e: any) {
    return { success: false, message: e?.message || 'Network error. Is the API running?', data: null as T };
  }
}

const json = (method: string, body?: unknown): RequestInit =>
  ({ method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

/** Triggers a browser download for an authenticated binary/text response. */
export async function downloadAuthed(path: string, fallbackName: string): Promise<{ ok: boolean; contentType: string; json?: any }> {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return { ok: res.ok, contentType, json: await res.json() };
  if (!res.ok) return { ok: false, contentType };
  const blob = await res.blob();
  const cd = res.headers.get('content-disposition') || '';
  const name = /filename="?([^"]+)"?/.exec(cd)?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { ok: true, contentType };
}

export const api = {
  // ---------------------------------------------------------------- auth
  register: (data: any) => req('/api/auth/register', json('POST', data)),
  login: (data: any) => req('/api/auth/login', json('POST', data)),
  getMe: () => req<User>('/api/auth/me'),

  // ---------------------------------------------------------------- events
  getLiveEvents: () => req<EventDetail[]>('/api/events'),
  getEventById: (id: string | number) => req<EventDetail>(`/api/events/${id}`),
  createEvent: (data: any) => req<EventDetail>('/api/events', json('POST', data)),
  getMyHostEvents: () => req<EventDetail[]>('/api/events/host/my-events'),
  eventIcsUrl: (id: number) => `${API_BASE}/api/events/${id}/calendar.ics`,

  // ---------------------------------------------------------------- registration (RSVP / approval)
  register_: (eventId: number, payload: RegistrationPayload) => req<Ticket>(`/api/events/${eventId}/register`, json('POST', payload)),
  myRegistration: (eventId: number) => req<Ticket | null>(`/api/events/${eventId}/my-registration`),
  guests: (eventId: number) => req<GuestList>(`/api/events/${eventId}/guests`),

  // ---------------------------------------------------------------- paid escrow checkout
  initiateCheckout: (eventId: number, ticketTierId: number, idempotencyKey: string, extra: Omit<RegistrationPayload, 'ticketTierId' | 'idempotencyKey'> = {}) =>
    req('/api/bookings/initiate', { ...json('POST', { eventId, ticketTierId, idempotencyKey, ...extra }), headers: { 'X-Idempotency-Key': idempotencyKey } }),
  verifyPayment: (orderId: string, paymentId: string, signature: string, idempotencyKey: string,
                  extra: RegistrationPayload & { eventId?: number } = {}) =>
    req<Ticket>('/api/bookings/verify', {
      ...json('POST', { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: signature, idempotencyKey, ...extra }),
      headers: { 'X-Idempotency-Key': idempotencyKey }
    }),
  getMyTickets: () => req<Ticket[]>('/api/bookings/my-tickets'),
  getTicketById: (id: number) => req<Ticket>(`/api/bookings/ticket/${id}`),

  // ---------------------------------------------------------------- ticket exports
  appleWallet: (ticketId: number) => downloadAuthed(`/api/tickets/${ticketId}/apple-wallet`, `ticket-${ticketId}.pkpass`),
  ticketIcs: (ticketId: number) => downloadAuthed(`/api/tickets/${ticketId}/calendar.ics`, `ticket-${ticketId}.ics`),
  googleWallet: (ticketId: number) => req<{ configured: boolean; saveUrl?: string; googleCalendarUrl?: string }>(`/api/tickets/${ticketId}/google-wallet`),
  ticketGoogleCalendar: (ticketId: number) => req<{ url: string }>(`/api/tickets/${ticketId}/google-calendar`),

  // ---------------------------------------------------------------- notifications
  notifications: (limit = 50) => req<{ items: AppNotification[]; unreadCount: number }>(`/api/notifications?limit=${limit}`),
  unreadCount: () => req<{ unreadCount: number }>('/api/notifications/unread-count'),
  markAllRead: () => req('/api/notifications/read-all', json('PATCH')),
  markRead: (id: number) => req(`/api/notifications/${id}/read`, json('PATCH')),
  getPrefs: () => req<NotificationPrefs>('/api/notifications/preferences'),
  updatePrefs: (p: Partial<NotificationPrefs>) => req<NotificationPrefs>('/api/notifications/preferences', json('PUT', p)),

  // ---------------------------------------------------------------- hosts
  hosts: () => req<HostSummary[]>('/api/hosts'),
  host: (id: number | string) => req<HostPage>(`/api/hosts/${id}`),
  following: () => req<HostSummary[]>('/api/hosts/following'),
  follow: (id: number) => req<{ hostId: number; following: boolean; followerCount: number }>(`/api/hosts/${id}/follow`, json('POST')),
  unfollow: (id: number) => req<{ hostId: number; following: boolean; followerCount: number }>(`/api/hosts/${id}/follow`, json('DELETE')),

  // ---------------------------------------------------------------- host studio
  submitKyc: (data: any) => req('/api/host/kyc', json('POST', data)),
  getMyKyc: () => req<HostProfile>('/api/host/kyc'),
  getEscrowBreakdown: (eventId: number) => req<EscrowBreakdown>(`/api/host/escrow-breakdown/${eventId}`),
  cancelEvent: (eventId: number) => req(`/api/host/cancel-event/${eventId}`, json('POST')),
  hostRegistrations: (eventId: number) => req<HostRegistrations>(`/api/host/events/${eventId}/registrations`),
  approveRegistration: (ticketId: number) => req<Ticket>(`/api/host/registrations/${ticketId}/approve`, json('POST')),
  declineRegistration: (ticketId: number) => req<Ticket>(`/api/host/registrations/${ticketId}/decline`, json('POST')),
  updateHostProfile: (p: { bio?: string; tagline?: string; avatarUrl?: string }) => req<HostPage>('/api/host/profile', json('PUT', p)),
  announce: (p: { title: string; body: string; eventId?: number | null }) => req<Announcement>('/api/host/announcements', json('POST', p)),

  // ---------------------------------------------------------------- admin
  getKycQueue: () => req<HostProfile[]>('/api/admin/kyc-queue'),
  verifyKyc: (profileId: number, approve: boolean, reason?: string) => {
    const q = new URLSearchParams({ approve: String(approve), ...(reason ? { reason } : {}) });
    return req(`/api/admin/verify-kyc/${profileId}?${q}`, json('POST'));
  },
  getAdminEvents: () => req<EventDetail[]>('/api/admin/events-queue'),
  verifyEvent: (eventId: number, approve: boolean) => req(`/api/admin/verify-event/${eventId}?approve=${approve}`, json('POST')),
  getDisputes: () => req<VenueDispute[]>('/api/admin/disputes'),
  disputeAction: (eventId: number, action: string, adminNotes?: string) => req('/api/admin/dispute-action', json('POST', { eventId, action, adminNotes })),
  getSettings: () => req<SystemSetting[]>('/api/admin/settings'),
  updateSetting: (key: string, value: string, description?: string) => req('/api/admin/settings', json('PUT', { key, value, description })),
  getLedger: () => req<LedgerEntry[]>('/api/admin/ledger'),

  // ---------------------------------------------------------------- Python geo-verification & EXIF fraud engine
  async geoCheckIn(ticketId: number, latitude: number, longitude: number, accuracy: number) {
    const formData = new FormData();
    formData.append('ticket_id', String(ticketId));
    formData.append('latitude', String(latitude));
    formData.append('longitude', String(longitude));
    formData.append('accuracy', String(accuracy));
    const res = await fetch(`${PYTHON_BASE}/api/geo/check-in`, { method: 'POST', body: formData });
    return res.json();
  },

  async reportVenue(formData: FormData) {
    const res = await fetch(`${PYTHON_BASE}/api/geo/report-venue`, { method: 'POST', body: formData });
    return res.json();
  },

  pythonBase: PYTHON_BASE
};

export type { EventDetail, Ticket, EscrowBreakdown };
