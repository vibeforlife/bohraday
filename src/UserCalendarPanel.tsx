import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './firebase';
import { convertGregorianToHijri, convertHijriToGregorian } from './api';
import { exportEventsCsv, listUserEvents, parseEventsCsv, removeUserEvent, saveUserEvent } from './userEvents';
import type { UserEvent, RepeatRule } from './userEvents';

const empty = { title: '', gregorianDate: '', bohraDate: '', notes: '', repeat: 'none' as RepeatRule, color: '#c8a96a' };
const BOHRA_MONTHS = [
  'Moharrum', 'Safar', 'Rabi-ul-Awwal', 'Rabi-ul-Thani',
  'Jumada-ul-Ula', 'Jumada-ul-Ukhra', 'Rajab', 'Sha’ban',
  'Ramadan', 'Shawwal', 'Zilqad', 'Zilhajj',
];

export default function UserCalendarPanel({ onEventsChange }: { onEventsChange: (events: UserEvent[]) => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [events, setEvents] = useState<UserEvent[]>([]);
  const [form, setForm] = useState(empty);
  const [bohraParts, setBohraParts] = useState({ year: '', month: '', day: '' });
  const [dateConverting, setDateConverting] = useState(false);
  const conversionRequest = useRef(0);
  const [busy, setBusy] = useState(false);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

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
    e.preventDefault(); if (!isOnline) { setMessage('Connect to the internet to sign in or create an account.'); return; } setBusy(true); setMessage('');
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

  async function handleGregorianDate(value: string) {
    const request = ++conversionRequest.current;
    setForm(previous => ({ ...previous, gregorianDate: value, bohraDate: '' }));
    setBohraParts({ year: '', month: '', day: '' });
    if (!value) { setDateConverting(false); setMessage(''); return; }
    setDateConverting(true); setMessage('Converting Gregorian date to Bohra date…');
    try {
      const result = await convertGregorianToHijri(value);
      if (request !== conversionRequest.current) return;
      const [year, month, day] = result.date.split('-');
      setBohraParts({ year, month: String(Number(month)), day: String(Number(day)) });
      setForm(previous => ({ ...previous, gregorianDate: value, bohraDate: result.date }));
      setMessage('Bohra date filled automatically.');
    } catch (error) {
      if (request === conversionRequest.current) setMessage(error instanceof Error ? `Could not convert this date: ${error.message}` : 'Could not convert this date. Please retry.');
    } finally {
      if (request === conversionRequest.current) setDateConverting(false);
    }
  }

  async function handleBohraParts(next: { year: string; month: string; day: string }) {
    setBohraParts(next);
    const request = ++conversionRequest.current;
    const year = next.year.trim();
    const month = Number(next.month);
    const day = Number(next.day);
    const complete = /^\d{3,4}$/.test(year) && Number.isInteger(month) && month >= 1 && month <= 12
      && Number.isInteger(day) && day >= 1 && day <= 30;
    if (!complete) {
      setForm(previous => ({ ...previous, bohraDate: '', gregorianDate: '' }));
      setDateConverting(false); setMessage(''); return;
    }
    const bohraDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setForm(previous => ({ ...previous, bohraDate, gregorianDate: '' }));
    setDateConverting(true); setMessage('Converting Bohra date to Gregorian date…');
    try {
      const result = await convertHijriToGregorian(bohraDate);
      if (request !== conversionRequest.current) return;
      setForm(previous => ({ ...previous, bohraDate, gregorianDate: result.date }));
      setMessage('Gregorian date filled automatically.');
    } catch (error) {
      if (request === conversionRequest.current) setMessage(error instanceof Error ? `Could not convert this Bohra date: ${error.message}` : 'Could not convert this Bohra date. Please retry.');
    } finally {
      if (request === conversionRequest.current) setDateConverting(false);
    }
  }

  async function addEvent(e: FormEvent) {
    e.preventDefault(); if (!isOnline) { setMessage('Connect to the internet to save personal events. Personal events are not edited offline.'); return; } if (!user) return;
    if (dateConverting || !/^\d{4}-\d{2}-\d{2}$/.test(form.gregorianDate) || !/^\d{3,4}-\d{2}-\d{2}$/.test(form.bohraDate)) {
      setMessage('Enter either date and wait for the other calendar date to be converted before saving.'); return;
    }
    setBusy(true); setMessage('');
    try {
      await saveUserEvent(user.uid, form);
      const updated = await listUserEvents(user.uid); setEvents(updated); onEventsChange(updated);
      setForm(empty); setBohraParts({ year: '', month: '', day: '' }); setMessage('Private event saved.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not save event.'); }
    finally { setBusy(false); }
  }

  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file || !user) return; if (!isOnline) { setMessage('Connect to the internet to import personal events.'); e.target.value = ''; return; }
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
    if (!isOnline) { setMessage('Connect to the internet to export your private events.'); return; }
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
      <button className="primary-action" disabled={busy || !isOnline}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <div className="auth-links"><button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'I already have an account'}</button><button type="button" onClick={async () => { if (!isOnline) { setMessage('Connect to the internet to request a password reset.'); return; } if (!email.trim()) { setMessage('Enter your email address first.'); return; } try { await sendPasswordResetEmail(auth, email.trim()); setMessage('Password reset email sent.'); } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not send reset email.'); } }}>Forgot password?</button></div>
    </form> : <>
      <div className="signed-in"><span>{user.email}</span><button type="button" onClick={() => signOut(auth)}>Sign out</button></div>
      {!isOnline && <p className="notice">Personal events are online-only. Connect to the internet to load, add, import or delete events.</p>}
      {!user.emailVerified ? <p className="notice">Verify your email before using your private calendar. <button type="button" disabled={!isOnline} onClick={() => { if (!isOnline) { setMessage('Connect to the internet to resend the verification email.'); return; } sendEmailVerification(user).then(() => setMessage('Verification email sent.')).catch(e => setMessage(e instanceof Error ? e.message : 'Could not send verification email.')); }}>Resend verification</button> After verifying, sign out and sign in again.</p> : <>
      <form className="event-form" onSubmit={addEvent}>
        <label>Event name</label><input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Family gathering"/>
        <div className="form-two">
          <div><label>Gregorian date</label><input type="date" required value={form.gregorianDate} onChange={e => void handleGregorianDate(e.target.value)}/></div>
          <div className="bohra-date-fields">
            <label>Bohra date</label>
            <div className="bohra-date-parts">
              <input aria-label="Bohra year" inputMode="numeric" pattern="[0-9]{3,4}" placeholder="Year" required value={bohraParts.year} onChange={e => void handleBohraParts({ ...bohraParts, year: e.target.value.replace(/\D/g, '').slice(0, 4) })}/>
              <select aria-label="Bohra month" required value={bohraParts.month} onChange={e => void handleBohraParts({ ...bohraParts, month: e.target.value })}>
                <option value="">Month</option>{BOHRA_MONTHS.map((name, index) => <option key={name} value={String(index + 1)}>{String(index + 1).padStart(2, '0')} · {name}</option>)}
              </select>
              <input aria-label="Bohra day" type="number" min="1" max="30" placeholder="Day" required value={bohraParts.day} onChange={e => void handleBohraParts({ ...bohraParts, day: e.target.value })}/>
            </div>
          </div>
        </div>
        <p className="date-help">Enter either date. The other calendar date will be filled automatically.</p>
        <label>Repeat</label><select value={form.repeat} onChange={e => setForm({ ...form, repeat: e.target.value as RepeatRule })}><option value="none">Does not repeat</option><option value="gregorian-yearly">Every Gregorian year</option><option value="bohra-yearly">Every Bohra year</option><option value="both-yearly">Both calendars (independent)</option></select>
        <label>Notes</label><textarea rows={2} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/>
        <label>Event colour</label><input type="color" value={form.color} onChange={e => setForm({ ...form, color: e.target.value })}/>
        <button className="primary-action" disabled={!isOnline || busy || dateConverting || !form.gregorianDate || !form.bohraDate}>Save private event</button>
      </form>
      <div className="event-tools"><label className="import-label">Import CSV<input type="file" accept=".csv,text/csv" disabled={!isOnline || busy} onChange={importCsv}/></label><button type="button" disabled={!isOnline || busy} onClick={downloadCsv}>Export CSV</button></div>
      <div className="personal-event-list">{events.map(event => <article key={event.id}><span className="event-color" style={{ background: event.color }}/><div><strong>{event.title}</strong><small>{event.gregorianDate} · {event.bohraDate} · {event.repeat}</small></div><button type="button" aria-label={`Delete ${event.title}`} disabled={!isOnline || busy} onClick={async () => { if (!isOnline) { setMessage('Connect to the internet to delete personal events.'); return; } if (!user || !confirm(`Delete ${event.title}?`)) return; setBusy(true); setMessage(''); try { await removeUserEvent(user.uid, event.id); const updated = await listUserEvents(user.uid); setEvents(updated); onEventsChange(updated); } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not delete event.'); } finally { setBusy(false); } }}>×</button></article>)}</div>
      </>}
    </>}
    {message && <p className="form-message" role="status">{message}</p>}
  </section>;
}
