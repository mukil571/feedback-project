import axios from 'axios';

export const api = axios.create({ baseURL: '/api', withCredentials: true });

export function errorMessage(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error || err?.message || fallback;
}

// Base URL put into share links and QR codes. Set VITE_PUBLIC_URL (e.g. your LAN IP
// or deployed domain) so phones can open links created on localhost.
const PUBLIC_BASE = (import.meta.env.VITE_PUBLIC_URL || window.location.origin).replace(/\/$/, '');

export function publicFormUrl(slug) {
  return `${PUBLIC_BASE}/f/${slug}`;
}
