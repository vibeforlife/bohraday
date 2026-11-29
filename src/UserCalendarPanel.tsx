import { useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './firebase';
import { exportEventsCsv, listUserEvents, parseEventsCsv, removeUserEvent, saveUserEvent } from './userEvents';
import type { UserEvent, RepeatRule } from './userEvents';

const empty = { title: '', gregorianDate: new Date().toISOString().slice(0, 10), bohraDate: '', notes: '', repeat: 'none' as RepeatRule, color: '#c8a96a' };

export default function UserCalendarPanel({ onEventsChange }: { onEventsChange: (events: UserEvent[]) => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [events, setEvents] = useState<UserEvent[]>([]);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    let active = true;
    if (!user || !user.emailVerified) {
      setEvents([]);
      onEventsChange([]);
      return () => { active = false; };
    }
    listUserEvents(user.uid)
      .then(items => { if (active) { setEvents(items); onEventsChange(items); } })
      .catch(e => { if (active) setMessage(e instanceof Error ? e.message : 'Could not load your private events.'); });
    return () => { active = false; };
  }, [user, onEventsChange]);

  async function authenticate(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(result.user);
        setMessage('Account created. Check your email for the verification link.');
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        setMessage('Signed in.');
      }
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Authentication failed.'); }
    finally { setBusy(false); }
  }

  async function addEvent(e: FormEvent) {
    e.preventDefault(); if (!user) return;
    setBusy(true); setMessage('');
    try {
      await saveUserEvent(user.uid, form);
      const updated = await listUserEvents(user.uid); setEvents(updated); onEventsChange(updated);
      setForm(empty); setMessage('Private event saved.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save event.'); }
    finally { setBusy(false); }
  }

  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file || !user) return;
    setBusy(true); setMessage('');
    try {
      const parsed = parseEventsCsv(await file.text());
      for (const item of parsed) await saveUserEvent(user.uid, item);
      const updated = await listUserEvents(user.uid); setEvents(updated); onEventsChange(updated);
      setMessage(`Imported ${parsed.length} events into your private calendar.`);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'CSV import failed.'); }
    finally { setBusy(false); e.target.value = ''; }
  }

  function downloadCsv() {
    const blob = new Blob([exportEventsCsv(events)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = 'bohraday-events.csv'; a.click(); URL.revokeObjectURL(url);
  }

  return <section className="panel personal-panel">
    <div className="panel-heading"><div><span className="eyebrow">YOUR PRIVATE SPACE</span><h3>My calendar</h3></div></div>
    {!user ? <form className="auth-form" onSubmit={authenticate}>
      <p className="muted">Sign in to keep your personal events private and synced to your account.</p>
      <label>Email address</label><input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/>
      <label>Password</label><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"/>
      <button className="primary-action" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <div className="auth-links"><button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'I already have an account'}</button><button type="button" onClick={async () => { if (!email.trim()) { setMessage('Enter your email address first.'); return; } try { await sendPasswordResetEmail(auth, email.trim()); setMessage('Password reset email sent.'); } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not send reset email.'); } }}>Forgot password?</button></div>
    </form> : <>
      <div className="signed-in"><span>{user.email}</span><button type="button" onClick={() => signOut(auth)}>Sign out</button></div>
      {!user.emailVerified ? <p className="notice">Verify your email before using your private calendar. <button type="button" onClick={() => sendEmailVerification(user).then(() => setMessage('Verification email sent.'))}>Resend verification</button> After verifying, sign out and sign in again.</p> : <>
      <form className="event-form" onSubmit={addEvent}>
        <label>Event name</label><input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Family gathering"/>
        <div className="form-two"><div><label>Gregorian date</label><input type="date" required value={form.gregorianDate} onChange={e => setForm({ ...form, gregorianDate: e.target.value })}/></div><div><label>Bohra date</label><input required pattern="[0-9]{3,4}-[0-9]{2}-[0-9]{2}" title="Use YYYY-MM-DD, for example 1448-06-19" placeholder="1448-06-19" value={form.bohraDate} onChange={e => setForm({ ...form, bohraDate: e.target.value })}/></div></div>
        <label>Repeat</label><select value={form.repeat} onChange={e => setForm({ ...form, repeat: e.target.value as RepeatRule })}><option value="none">Does not repeat</option><option value="gregorian-yearly">Every Gregorian year</option><option value="bohra-yearly">Every Bohra year</option><option value="both-yearly">Both calendars (independent)</option></select>
        <label>Notes</label><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/>
        <label>Event colour</label><input type="color" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })}/>
        <button className="primary-action" disabled={busy}>Save private event</button>
      </form>
      <div className="event-tools"><label className="import-label">Import CSV<input type="file" accept=".csv,text/csv" onChange={importCsv}/></label><button type="button" onClick={downloadCsv}>Export CSV</button></div>
      <div className="personal-event-list">{events.map(event => <article key={event.id}><span className="event-color" style={{ background: event.color }}/><div><strong>{event.title}</strong><small>{event.gregorianDate} · {event.bohraDate} · {event.repeat}</small></div><button type="button" aria-label={`Delete ${event.title}`} onClick={async () => { if (!user || !confirm(`Delete ${event.title}?`)) return; await removeUserEvent(user.uid, event.id); const updated = await listUserEvents(user.uid); setEvents(updated); onEventsChange(updated); }}>×</button></article>)}</div>
      </>}
    </>}
    {message && <p className="form-message" role="status">{message}</p>}
  </section>;
}
