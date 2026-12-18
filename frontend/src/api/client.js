const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const AUTH_STORAGE_KEY = 'medqueue_auth_v1';

export class ApiError extends Error {
  constructor(message, { status, errorCode, fieldErrors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode || null;
    this.fieldErrors = fieldErrors || null;
  }
}

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(auth) {
  if (!auth) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } else {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
  }
}

let unauthorizedHandler = null;
export function registerUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

async function request(path, { method = 'GET', body, auth = true, params } = {}) {
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });
  }

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const session = getStoredAuth();
    if (session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    }
  }

  let res;
  try {
    res = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to connect to MedQueue right now. Please check your connection and try again.',
      { status: 0, errorCode: 'NETWORK_ERROR' }
    );
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }

    if (res.status === 400 && data && typeof data === 'object' && !data.message && !data.errorCode) {
      const firstMsg = Object.values(data)[0] || 'Please fix the highlighted fields.';
      throw new ApiError(String(firstMsg), {
        status: 400,
        errorCode: 'VALIDATION_ERROR',
        fieldErrors: data,
      });
    }

    const message =
      (data && typeof data === 'object' && data.message) ||
      (res.status === 401
        ? 'Session expired or invalid credentials. Please sign in again.'
        : res.status === 403
          ? 'You do not have permission for this action.'
          : res.status === 404
            ? 'Requested record was not found.'
            : `Request failed (HTTP ${res.status})`);

    throw new ApiError(message, {
      status: res.status,
      errorCode: data?.errorCode || null,
    });
  }

  return data;
}

export const api = {
  // 1. Auth
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload, auth: false }),

  // 2. Doctors
  getDoctors: (speciality) =>
    request('/api/doctors', { auth: false, params: speciality ? { speciality } : undefined }),
  getDoctorById: (id) => request(`/api/doctors/${id}`, { auth: false }),
  createDoctor: (payload) => request('/api/doctors', { method: 'POST', body: payload }),
  updateDoctorSchedule: (id, payload) =>
    request(`/api/doctors/${id}/schedule`, { method: 'PATCH', body: payload }),
  updateDoctorStatus: (id, status) =>
    request(`/api/doctors/${id}/status`, { method: 'PATCH', params: { status } }),

  // 3. Appointments
  checkAvailability: (doctorId, date) =>
    request('/api/appointments/availability', { params: { doctorId, date } }),
  bookPreBook: (payload) => request('/api/appointments/prebook', { method: 'POST', body: payload }),
  bookOnDay: (payload) => request('/api/appointments/onday', { method: 'POST', body: payload }),
  bookOffline: (payload) => request('/api/appointments/offline', { method: 'POST', body: payload }),
  bookEmergency: (payload) => request('/api/appointments/emergency', { method: 'POST', body: payload }),
  getMyAppointments: () => request('/api/appointments/my'),
  cancelAppointment: (id, reason) =>
    request(`/api/appointments/${id}/cancel`, {
      method: 'PATCH',
      params: reason ? { reason } : undefined,
    }),
  switchDoctor: (id, newDoctorId) =>
    request(`/api/appointments/${id}/switch-doctor`, {
      method: 'PATCH',
      params: { newDoctorId },
    }),

  // 4. Queue
  getDoctorQueue: (doctorId, date) =>
    request(`/api/queue/doctors/${doctorId}`, { params: date ? { date } : undefined }),
  callNext: (doctorId) => request(`/api/queue/doctors/${doctorId}/call-next`, { method: 'POST' }),
  completeAppointment: (appointmentId) =>
    request(`/api/queue/appointments/${appointmentId}/complete`, { method: 'PATCH' }),
  markUnattended: (appointmentId) =>
    request(`/api/queue/appointments/${appointmentId}/unattended`, { method: 'PATCH' }),
  requeueLast: (appointmentId) =>
    request(`/api/queue/appointments/${appointmentId}/requeue-last`, { method: 'POST' }),

  // 5. Notifications
  getMyNotifications: () => request('/api/notifications/my'),
  markNotificationRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),

  // 6. Audit Logs & Staff Management (Admin)
  getAuditLogs: (appointmentId) =>
    request('/api/audit-logs', {
      params: appointmentId ? { appointmentId } : undefined,
    }),
  getReceptionists: () => request('/api/admin/receptionists'),
  promoteToReceptionist: (userId) =>
    request(`/api/admin/users/${userId}/receptionist`, { method: 'PATCH' }),
  createReceptionist: (payload) =>
    request('/api/admin/receptionists', { method: 'POST', body: payload }),

  // 7. Public Waiting Room Board (No Auth)
  getPublicWaitingBoard: () => request('/api/public/waiting-board', { auth: false }),
};

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatToken(num) {
  if (num === null || num === undefined) return '—';
  return `#${String(num).padStart(2, '0')}`;
}

export function formatTimeShort(t) {
  if (!t) return '';
  return String(t).slice(0, 5);
}

export function formatSpeciality(spec) {
  if (!spec) return '';
  return spec
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export function formatDutyStatus(status) {
  switch (status) {
    case 'AVAILABLE':
      return 'Available';
    case 'ON_BREAK':
      return 'On Break';
    case 'IN_EMERGENCY':
      return 'In Emergency';
    case 'OFF_DUTY':
      return 'Off Duty';
    default:
      return status || '';
  }
}

export function formatAppointmentStatus(status) {
  switch (status) {
    case 'BOOKED':
      return 'Booked';
    case 'IN_CONSULTATION':
      return 'In Consultation';
    case 'UN_ATTENDED':
      return 'Missed Call';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status || '';
  }
}

export function formatSlotBucket(bucket) {
  switch (bucket) {
    case 'PREBOOK':
      return 'Pre-Book';
    case 'ONDAY':
      return 'On-Day';
    case 'OFFLINE':
      return 'Walk-In';
    default:
      return bucket || '';
  }
}

export function formatNotificationType(type) {
  switch (type) {
    case 'BOOKED':
      return 'Booking Confirmed';
    case 'CANCELLED':
      return 'Appointment Cancelled';
    case 'YOUR_TURN':
      return 'Your Turn';
    case 'UN_ATTENDED':
      return 'Missed Call';
    case 'REQUEUED':
      return 'Re-Entered Queue';
    case 'DOCTOR_EMERGENCY':
      return 'Doctor Emergency';
    case 'DOCTOR_SWITCHED':
      return 'Doctor Switched';
    default:
      return type || 'Update';
  }
}

export function getInitials(fullName) {
  if (!fullName) return 'DR';
  const cleaned = fullName.replace(/^Dr\.?\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
