import React, { useState } from 'react';
import { ArrowRight, Fingerprint, MessageSquare, Search, ShieldCheck, LoaderCircle } from 'lucide-react';
import { API_ENDPOINTS } from '../config/api';
import './GuestHelpTracker.css';
export default function GuestHelpTracker() {
  const [id, setId] = useState(''), [token, setToken] = useState('');
  const [request, setRequest] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function track(event) {
    event.preventDefault(); setBusy(true); setRequest(null); setError('');
    try {
      const response = await fetch(API_ENDPOINTS.HELP + '/guest-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, token: token.trim() }) });
      const data = await response.json();
      if (!response.ok) throw Error(data.message || 'Unable to load request');
      setRequest(data.data.request);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <section className="guest-tracker" aria-labelledby="guest-tracker-title">
    <div className="guest-tracker-heading"><span className="guest-tracker-symbol"><MessageSquare size={22} aria-hidden="true" /></span><div><span className="guest-tracker-eyebrow">YOUR CONVERSATION, CONTINUED</span><h3 id="guest-tracker-title">Track a guest request</h3></div></div>
    <p className="guest-tracker-intro">A little less waiting. A clearer next step. Check your request and read the team’s reply here.</p>
    <form onSubmit={track} className="guest-tracker-form" aria-busy={busy}>
      <div className="guest-tracker-field"><label htmlFor="guest-request-id">Request number</label><div><Search size={18} aria-hidden="true" /><input id="guest-request-id" type="text" inputMode="numeric" pattern="[0-9]+" placeholder="e.g. 1042" required value={id} onChange={e => { setId(e.target.value); setRequest(null); }} /></div></div>
      <div className="guest-tracker-field"><label htmlFor="guest-request-token">Private tracking code</label><div><Fingerprint size={18} aria-hidden="true" /><input id="guest-request-token" type="password" required autoComplete="off" placeholder="Enter your tracking code" value={token} onChange={e => { setToken(e.target.value); setRequest(null); }} /></div></div>
      <button type="submit" className="guest-tracker-submit" disabled={busy}>{busy ? <LoaderCircle size={18} className="guest-tracker-spinner" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}{busy ? 'Checking your request…' : 'View request & reply'}</button>
    </form>
    <p className="guest-tracker-private"><ShieldCheck size={15} aria-hidden="true" /><span>Use the details saved after submission. Keep your tracking code private.</span></p>
    <div aria-live="polite">{error && <p className="guest-tracker-error" role="alert">{error}</p>}{request && <article className="guest-tracker-result"><div><span className="guest-tracker-eyebrow">REQUEST #{request.id || id}</span><span className="guest-tracker-status">{request.status.replaceAll('_', ' ')}</span></div><h4>{request.topic}</h4><p>{request.admin_response || 'Your request is with our team. A reply will appear here when it’s ready.'}</p></article>}</div>
  </section>;
}
