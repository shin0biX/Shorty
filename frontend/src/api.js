import axios from 'axios';

// Same-origin by default. Vite proxies API requests to the local backend in
// development; set VITE_API_BASE_URL only for a deliberately split deployment.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

function detailMessage(detail, fallback) {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item?.msg || JSON.stringify(item)).join('; ');
  }
  return fallback;
}

async function request(config, fallback) {
  try {
    const response = await apiClient(config);
    return response.data;
  } catch (error) {
    const detail = error.response?.data?.detail;
    throw new Error(detailMessage(detail, fallback), { cause: error });
  }
}

export const shortenUrl = (originalLink, alias = '', password = '', signal) => {
  const payload = { original_link: originalLink };
  const cleanAlias = alias.trim();
  if (cleanAlias) payload.alias = cleanAlias;
  // Passwords are opaque: never trim or otherwise normalize them.
  if (password !== '') payload.password = password;
  return request(
    { method: 'POST', url: '/shorten-link', data: payload, signal },
    'Failed to shorten URL. Please try again.',
  );
};

export const getAnalytics = (shortCode, signal) => request(
  {
    method: 'GET',
    url: `/analytics/${encodeURIComponent(shortCode)}`,
    signal,
  },
  'Failed to fetch analytics. Please try again.',
);

export const unlockUrl = (shortCode, password, signal) => request(
  {
    method: 'POST',
    url: `/unlock/${encodeURIComponent(shortCode)}`,
    data: { password },
    signal,
  },
  'Failed to unlock URL. Please try again.',
);
