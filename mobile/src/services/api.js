import * as SecureStore from 'expo-secure-store';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://paddeli.com/api';

const TOKEN_KEY = 'paddeli_auth_token';
const USER_KEY = 'paddeli_auth_user';

let memoryToken = null;

export async function getStoredToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = await SecureStore.getItemAsync(TOKEN_KEY);
    return memoryToken;
  } catch {
    return null;
  }
}

export async function setStoredSession(token, user) {
  memoryToken = token || null;
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    if (user) {
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
    } else {
      await SecureStore.deleteItemAsync(USER_KEY);
    }
  } catch {
    // Non-fatal fallback if keystore unavailable
  }
}

export async function getStoredUser() {
  try {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function clearStoredSession() {
  memoryToken = null;
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch {
    // Ignore cleanup failures
  }
}

async function request(endpoint, options = {}) {
  const token = await getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      throw new Error(`Server returned HTML instead of JSON for ${endpoint}`);
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data.detail || data.error?.message || `API Error: ${response.status}`;
      throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    }
    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error('Request timed out. Please check your internet connection.');
    }
    throw err;
  }
}

export const authAPI = {
  login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request('/auth/me'),
  updateProfile: (data) => request('/auth/me', { method: 'PUT', body: JSON.stringify(data) }),
  changePassword: (currentPassword, newPassword) =>
    request('/auth/password', {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
    }),
};

export const customerAPI = {
  getProfile: () => request('/customers/me'),
  updateProfile: (data) => request('/customers/me', { method: 'PUT', body: JSON.stringify(data) }),
};

export const servicesAPI = {
  getActiveServices: () => request('/services'),
  getAllServicesAdmin: () => request('/services/admin'),
  createService: (data) => request('/services', { method: 'POST', body: JSON.stringify(data) }),
  updateService: (id, data) => request(`/services/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateServiceStatus: (id, status) =>
    request(`/services/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteService: (id) => request(`/services/${id}`, { method: 'DELETE' }),
};

export const bookingsAPI = {
  calculateQuote: (payload) => request('/bookings/quote', { method: 'POST', body: JSON.stringify(payload) }),
  createRazorpayOrder: (payload) =>
    request('/bookings/razorpay/order', { method: 'POST', body: JSON.stringify(payload) }),
  createBooking: (payload) => request('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  getMyBookings: () => request('/bookings'),
  getBookingDetails: (id) => request(`/bookings/${id}`),
  reviewBooking: (id, data) => request(`/bookings/${id}/review`, { method: 'POST', body: JSON.stringify(data) }),
};

export const availabilityAPI = {
  getAvailability: (taluka, serviceId, bookingType = 'standard') => {
    const params = new URLSearchParams({
      taluka: taluka || 'North Goa',
      service_id: serviceId || '',
      booking_type: bookingType,
    });
    return request(`/availability?${params.toString()}`);
  },
  getConfig: () => request('/availability/config'),
  updateConfig: (data) => request('/availability/config', { method: 'PUT', body: JSON.stringify(data) }),
};

export const professionalAPI = {
  getProfile: () => request('/professionals/me'),
  updateProfile: (data) => request('/professionals/me', { method: 'PUT', body: JSON.stringify(data) }),
  updateSkills: (serviceIds) =>
    request('/professionals/me/skills', { method: 'PUT', body: JSON.stringify({ service_ids: serviceIds }) }),
  getMyBookings: () => request('/professionals/me/bookings'),
  startBooking: (id) => request(`/professionals/me/bookings/${id}/start`, { method: 'POST' }),
  completeBooking: (id) => request(`/professionals/me/bookings/${id}/complete`, { method: 'POST' }),
};

export const adminAPI = {
  getDashboard: () => request('/admin/dashboard'),
  getCustomers: () => request('/admin/customers'),
  getProfessionals: () => request('/admin/professionals'),
  createProfessional: (data) => request('/admin/professionals', { method: 'POST', body: JSON.stringify(data) }),
  verifyProfessional: (id, decision, reason = '') =>
    request(`/admin/professionals/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    }),
  deleteProfessional: (id) => request(`/admin/professionals/${id}`, { method: 'DELETE' }),
  getAllBookings: () => request('/admin/bookings'),
  confirmBookingCall: (id) => request(`/admin/bookings/${id}/confirm-call`, { method: 'POST' }),
  assignBooking: (id, professionalId) =>
    request(`/admin/bookings/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ professional_id: professionalId }),
    }),
  getIncidents: () => request('/admin/incidents'),
  createIncident: (data) => request('/admin/incidents', { method: 'POST', body: JSON.stringify(data) }),
  updateIncident: (id, status) =>
    request(`/admin/incidents/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export const superAdminAPI = {
  getAdmins: () => request('/super-admin/admins'),
  createAdmin: (data) => request('/super-admin/admins', { method: 'POST', body: JSON.stringify(data) }),
  updateAdminStatus: (id, status) =>
    request(`/super-admin/admins/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteAdmin: (id) => request(`/super-admin/admins/${id}`, { method: 'DELETE' }),
  getAuditLogs: () => request('/super-admin/audit-logs'),
  getSchedulingConfig: () => request('/super-admin/scheduling-config'),
  updateSchedulingConfig: (data) =>
    request('/super-admin/scheduling-config', { method: 'PUT', body: JSON.stringify(data) }),
};
