import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import API_BASE_URL, { getAuthHeaders, getCurrentUser } from '../config/api';

const IDLE_MS = 30 * 60 * 1000;
export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('sessionActivity');
}
export function sessionExpired() {
  clearSession();
  if (window.location.pathname !== '/login') {
    const from = window.location.pathname + window.location.search;
    window.location.replace('/login?expired=1&returnTo=' + encodeURIComponent(from));
  }
}
export function SessionMonitor() {
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    const api = new URL(API_BASE_URL, window.location.origin);
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      const request = args[0];
      const url = new URL(typeof request === 'string' || request instanceof URL ? request : request.url, window.location.origin);
      const headers = new Headers(args[1]?.headers || request?.headers);
      const sent = headers.get('Authorization');
      if (response.status === 401 && url.origin === api.origin && url.pathname.startsWith(api.pathname + '/') && sent === 'Bearer ' + localStorage.getItem('token')) sessionExpired();
      return response;
    };
    let lastSent = 0;
    let pending = false;
    const activity = async event => {
      if (!event.isTrusted) return;
      const token = localStorage.getItem('token');
      if (!token || pending || Date.now() - lastSent < 60000) return;
      const previous = Number(localStorage.getItem('sessionActivity'));
      if (!previous || Date.now() - previous >= IDLE_MS) return sessionExpired();
      pending = true;
      lastSent = Date.now();
      try {
        const response = await window.fetch(`${API_BASE_URL}/auth/activity`, {method:'POST',headers:getAuthHeaders()});
        if (response.ok && localStorage.getItem('token') === token) localStorage.setItem('sessionActivity', String(Date.now()));
      } catch { /* Retry on the next interaction; failed requests never extend a session. */ }
      finally { pending = false; }
    };
    const check = () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
        const activityAt = Number(localStorage.getItem('sessionActivity'));
        if (!payload.sid || !payload.exp || Date.now() >= payload.exp * 1000 || !activityAt || Date.now() - activityAt >= IDLE_MS) sessionExpired();
      } catch { sessionExpired(); }
    };
    const storage = event => {
      if (event.key === 'token') {
        if (!event.newValue) sessionExpired();
        else window.location.reload();
      }
    };
    const events = ['pointerdown','keydown','scroll','touchstart'];
    events.forEach(name => window.addEventListener(name, activity, {passive:true}));
    window.addEventListener('storage', storage);
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 5000);
    check();
    return () => {
      window.fetch = originalFetch;
      events.forEach(name => window.removeEventListener(name, activity));
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', check);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}

export default function SessionAccess({ children, roles }) {
  const location = useLocation();
  const token = localStorage.getItem('token');
  const [verified, setVerified] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!token) return;
    let active = true;
    setFailed(false);
    fetch(`${API_BASE_URL}/auth/verify`, {headers:getAuthHeaders()})
      .then(async response => {
        if (response.status === 401) { sessionExpired(); return; }
        if (!response.ok) throw new Error('Unable to verify your session');
        const result = await response.json();
        if (active && token === localStorage.getItem('token')) {
          localStorage.setItem('user', JSON.stringify({...getCurrentUser(), ...result.data.user}));
          setVerified({token, role:result.data.user.role});
        }
      }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, attempt]);
  if (!token) return <Navigate replace to={'/login?returnTo=' + encodeURIComponent(location.pathname + location.search)} />;
  if (failed) return <main style={{padding:'140px 24px'}}><p role="alert">Unable to check your session. Please try again.</p><button onClick={() => setAttempt(value => value + 1)}>Try again</button></main>;
  if (verified?.token !== token) return <main style={{padding:'140px 24px'}} role="status">Checking your session…</main>;
  if (roles && !roles.includes(verified.role)) return <Navigate replace to={verified.role === 'admin' ? '/admin' : '/student'} />;
  return children;
}
