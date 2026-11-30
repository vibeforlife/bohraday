import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Search,
  ArrowLeft, ArrowLeftRight, Info, MoonStar, Sparkles, BookOpen
} from 'lucide-react';
import {
  convertGregorianToHijri, convertHijriToGregorian, getGregorianMonth, isoDate, loadMiqaatSearchIndex
} from './api';
import type { CalendarDay, Miqaat } from './types';
import UserCalendarPanel from './UserCalendarPanel';
import { expandUserEventOccurrences } from './userEvents';
import type { UserEvent } from './userEvents';
import { MIQAAT_PROFILE_CONTENT, MIQAAT_PROFILE_NAMES, miqaatProfileId } from './miqaatProfiles';

type View = 'month' | 'year';
type CalendarSystem = 'gregorian' | 'hijri';
const HIJRI_MONTHS = [
  'Moharrum', 'Safar', 'Rabi-ul-Awwal', 'Rabi-ul-Thani',
  'Jumada-ul-Ula', 'Jumada-ul-Ukhra', 'Rajab', 'Sha’ban',
  'Ramadan', 'Shawwal', 'Zilqad', 'Zilhajj'
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n: number) => String(n).padStart(2, '0');
const fmtGregorianMonth = (year: number, month: number) =>
  new Intl.DateTimeFormat('en-CA', { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
const ordinalDay = (day: number) => {
  const lastTwoDigits = day % 100;
  const suffix = lastTwoDigits >= 11 && lastTwoDigits <= 13
    ? 'th'
    : day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th';
  return `${day}${suffix}`;
};
const formatHijriDate = (date: string) => {
  const [year, month, day] = hijriParts(date);
  const monthName = HIJRI_MONTHS[month - 1];
  if (!Number.isInteger(year) || !monthName || !Number.isInteger(day)) return date;
  return `${ordinalDay(day)} ${monthName}${month === 1 ? ' al-Haraam' : ''}, ${year}H`;
};
const category = (event: Miqaat) =>
  typeof event.type === 'string' ? event.type : event.type?.name || 'Miqaat';
const locationName = (location: Miqaat['location']) =>
  typeof location === 'string' ? location : location?.name || '';
const hijriParts = (date: string) => date.split('-').map(Number);

async function loadHijriMonth(hYear: number, hMonth: number): Promise<CalendarDay[]> {
  const firstHijriDate = `${hYear}-${pad(hMonth)}-01`;
  const converted = await convertHijriToGregorian(firstHijriDate);
  const [gy, gm] = hijriParts(converted.date);
  const firstGregorianMonth = await getGregorianMonth(gy, gm - 1);
  const nextGregorianMonth = await getGregorianMonth(gm === 12 ? gy + 1 : gy, gm % 12);
  const key = `${hYear}-${pad(hMonth)}-`;
  return [...firstGregorianMonth, ...nextGregorianMonth]
    .filter(day => day.hijriDate.startsWith(key))
    .sort((a, b) => a.hijriDate.localeCompare(b.hijriDate));
}

function App() {
  const today = new Date();
  const [calendarSystem, setCalendarSystem] = useState<CalendarSystem>('gregorian');
  const [view, setView] = useState<View>('month');
  const [gYear, setGYear] = useState(today.getFullYear());
  const [gMonth, setGMonth] = useState(today.getMonth());
  const [hYear, setHYear] = useState(1448);
  const [hMonth, setHMonth] = useState(5);
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [yearDays, setYearDays] = useState<Record<number, CalendarDay[]>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<CalendarDay | null>(null);
  const [selectedMiqaat, setSelectedMiqaat] = useState<Miqaat | null>(null);
  const [query, setQuery] = useState('');
  const [globalMiqaats, setGlobalMiqaats] = useState<Miqaat[] | null>(null);
  const [globalSearchLoading, setGlobalSearchLoading] = useState(false);
  const [globalSearchProgress, setGlobalSearchProgress] = useState(0);
  const [globalSearchError, setGlobalSearchError] = useState('');
  const [gregorianInput, setGregorianInput] = useState(isoDate(today));
  const [hijriInput, setHijriInput] = useState('');
  const [conversion, setConversion] = useState('');
  const [converting, setConverting] = useState(false);
  const [personalEvents, setPersonalEvents] = useState<UserEvent[]>([]);
  const [personalOccurrences, setPersonalOccurrences] = useState<Array<{ event: UserEvent; date: string }>>([]);
  const [eventFilter, setEventFilter] = useState<'all' | 'miqaat' | 'personal'>('all');
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' ? true : navigator.onLine);

  useEffect(() => {
    if (!selected && !selectedMiqaat) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedMiqaat) setSelectedMiqaat(null);
        else setSelected(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected, selectedMiqaat]);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const handlePersonalEvents = useCallback((items: UserEvent[]) => setPersonalEvents(items), []);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    const task = calendarSystem === 'gregorian'
      ? getGregorianMonth(gYear, gMonth)
      : loadHijriMonth(hYear, hMonth);
    task.then(result => {
      if (!alive) return;
      setDays(result);
      if (calendarSystem === 'gregorian' && result[0]) {
        const [hy, hm] = hijriParts(result[0].hijriDate);
        setHYear(hy); setHMonth(hm);
      }
      if (calendarSystem === 'hijri' && result[0]) {
        const [gy, gm] = hijriParts(result[0].gregorianDate);
        setGYear(gy); setGMonth(gm - 1);
      }
    }).catch(e => {
      if (alive) setError(e instanceof Error ? e.message : 'Unable to load calendar data.');
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [calendarSystem, gYear, gMonth, hYear, hMonth]);

  useEffect(() => {
    if (view !== 'year') return;
    let alive = true;
    setLoading(true); setError('');
    const tasks = calendarSystem === 'gregorian'
      ? Array.from({ length: 12 }, (_, m) => getGregorianMonth(gYear, m))
      : Array.from({ length: 12 }, (_, i) => loadHijriMonth(hYear, i + 1));
    Promise.all(tasks).then(results => {
      if (alive) setYearDays(Object.fromEntries(results.map((result, i) => [i, result])));
    }).catch(e => {
      if (alive) setError(e instanceof Error ? e.message : 'Unable to load annual calendar.');
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [view, calendarSystem, gYear, hYear]);

  useEffect(() => {
    let active = true;
    const displayedDays = view === 'year' ? Object.values(yearDays).flat() : days;
    const years = [...new Set(displayedDays.map(day => Number(day.gregorianDate.slice(0, 4))))];
    const visibleDates = new Set(displayedDays.map(day => day.gregorianDate));
    if (!personalEvents.length || !years.length) {
      setPersonalOccurrences([]);
      return () => { active = false; };
    }
    expandUserEventOccurrences(
      personalEvents,
      years,
      visibleDates,
      convertGregorianToHijri,
      async date => convertHijriToGregorian(date),
    ).then(occurrences => {
      if (active) setPersonalOccurrences(occurrences);
    });
    return () => { active = false; };
  }, [personalEvents, days, yearDays, view]);

  useEffect(() => {
    if (!query.trim() || eventFilter === 'personal' || globalMiqaats) return;
    let active = true;
    setGlobalSearchLoading(true);
    setGlobalSearchError('');
    loadMiqaatSearchIndex((completed, total) => {
      if (active) setGlobalSearchProgress(Math.round((completed / total) * 100));
    }).then(events => {
      if (active) setGlobalMiqaats(events);
    }).catch(error => {
      if (active) setGlobalSearchError(error instanceof Error ? error.message : 'Global Miqaat search could not be completed.');
    }).finally(() => {
      if (active) setGlobalSearchLoading(false);
    });
    return () => { active = false; };
  }, [query, eventFilter, globalMiqaats]);

  const allEvents = useMemo(() => {
    const source = view === 'year' ? Object.values(yearDays).flat() : days;
    const seen = new Set<string>();
    return source.flatMap(day => day.miqaats.map(event => ({
      ...event,
      gregorian_date: event.gregorian_date || day.gregorianDate,
      hijri_date: event.hijri_date || day.hijriDate
    }))).filter(event => {
      const key = `${event.name}|${event.hijri_date}|${event.gregorian_date}`;
      if (seen.has(key)) return false;
      seen.add(key); return true;
    }).sort((a, b) => a.gregorian_date.localeCompare(b.gregorian_date));
  }, [days, yearDays, view]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const searchMiqaats = query.trim() ? (globalMiqaats || []) : allEvents;
  const datedMiqaatResults = searchMiqaats
    .filter(event => {
      const profile = MIQAAT_PROFILE_CONTENT[miqaatProfileId(event.name)];
      const searchable = [event.name, category(event), locationName(event.location), ...(profile?.alternativeNames || [])]
        .join(' ').toLocaleLowerCase();
      return !normalizedQuery || searchable.includes(normalizedQuery);
    })
    .map(event => ({ kind: 'miqaat' as const, date: event.gregorian_date, title: event.name, subtitle: `${event.hijri_date} · ${category(event)}`, location: locationName(event.location), event }));
  const personalResults = query.trim()
    ? personalEvents.filter(event => `${event.title} ${event.notes} ${event.bohraDate} ${event.gregorianDate}`.toLocaleLowerCase().includes(normalizedQuery))
      .map(event => ({ kind: 'personal' as const, date: event.gregorianDate, title: event.title, subtitle: `${event.bohraDate} · ${event.repeat === 'none' ? 'Personal event' : `Repeats ${event.repeat.replaceAll('-', ' ')}`}`, location: event.notes, event }))
    : personalOccurrences.map(item => ({ kind: 'personal' as const, date: item.date, title: item.event.title, subtitle: `${item.event.bohraDate} · Personal event`, location: item.event.notes, event: item.event }));
  const unifiedEvents = [
    ...(eventFilter === 'personal' ? [] : datedMiqaatResults),
    ...(eventFilter === 'miqaat' ? [] : personalResults),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const profileOnlyResults = query.trim() && eventFilter !== 'personal'
    ? MIQAAT_PROFILE_NAMES.filter(name => {
        const profile = MIQAAT_PROFILE_CONTENT[miqaatProfileId(name)];
        const haystack = [name, ...(profile?.alternativeNames || [])].join(' ').toLocaleLowerCase();
        const alreadyDated = datedMiqaatResults.some(item => {
          const datedProfile = MIQAAT_PROFILE_CONTENT[miqaatProfileId(item.title)];
          const datedNames = [item.title, ...(datedProfile?.alternativeNames || [])].map(value => value.toLocaleLowerCase());
          const profileNames = [name, ...(profile?.alternativeNames || [])].map(value => value.toLocaleLowerCase());
          return datedNames.some(value => profileNames.includes(value));
        });
        return haystack.includes(normalizedQuery) && !alreadyDated;
      })
    : [];

  const openGlobalMiqaat = async (event: Miqaat) => {
    const [year, month] = event.gregorian_date.split('-').map(Number);
    setCalendarSystem('gregorian');
    setView('month');
    setGYear(year);
    setGMonth(month - 1);
    try {
      const monthDays = await getGregorianMonth(year, month - 1);
      setDays(monthDays);
      setSelected(monthDays.find(day => day.gregorianDate === event.gregorian_date) || null);
      setSelectedMiqaat(null);
    } catch (error) {
      setGlobalSearchError(error instanceof Error ? error.message : 'Could not open the selected date.');
    }
  };

  const shiftPeriod = (delta: number) => {
    setSelected(null); setSelectedMiqaat(null);
    if (calendarSystem === 'gregorian') {
      const next = new Date(gYear, gMonth + delta, 1);
      setGYear(next.getFullYear()); setGMonth(next.getMonth());
    } else {
      const index = hYear * 12 + (hMonth - 1) + delta;
      setHYear(Math.floor(index / 12)); setHMonth((index % 12) + 1);
    }
  };

  const goToday = async () => {
    setView('month'); setSelected(null); setSelectedMiqaat(null);
    if (calendarSystem === 'gregorian') {
      setGYear(today.getFullYear()); setGMonth(today.getMonth());
    } else {
      try {
        const result = await convertGregorianToHijri(isoDate(today));
        const [hy, hm] = hijriParts(result.date);
        setHYear(hy); setHMonth(hm);
      } catch { setCalendarSystem('gregorian'); setGYear(today.getFullYear()); setGMonth(today.getMonth()); }
    }
  };

  async function doConversion(direction: 'toHijri' | 'toGregorian') {
    setConverting(true); setConversion('');
    try {
      if (direction === 'toHijri') {
        const result = await convertGregorianToHijri(gregorianInput);
        setConversion(`${gregorianInput}  →  ${result.formatted || result.date}`);
      } else {
        const result = await convertHijriToGregorian(hijriInput);
        setConversion(`${hijriInput}  →  ${result.formatted || result.date}`);
      }
    } catch (e) { setConversion(e instanceof Error ? e.message : 'Conversion failed.'); }
    finally { setConverting(false); }
  }

  const renderMonth = (index: number, data: CalendarDay[], compact = false) => {
    const sorted = [...data].sort((a, b) => a.gregorianDate.localeCompare(b.gregorianDate));
    const firstWeekday = sorted[0] ? new Date(`${sorted[0].gregorianDate}T12:00:00`).getDay() : 0;
    const heading = calendarSystem === 'gregorian'
      ? fmtGregorianMonth(gYear, index)
      : `${HIJRI_MONTHS[index]} ${hYear}`;
    const count = sorted.length;
    return <section className={`month-card ${compact ? 'compact' : ''}`} key={index}>
      <div className="month-card-head"><h3>{heading}</h3><span>{calendarSystem === 'gregorian' ? sorted[0]?.hijriFormatted?.split(',')[0] || '' : sorted[0] ? fmtGregorianMonth(...(() => { const [y,m] = hijriParts(sorted[0].gregorianDate); return [y,m-1] as [number,number]; })()) : ''}</span></div>
      <div className="calendar-grid weekday-row">{WEEKDAYS.map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}</div>
      <div className="calendar-grid date-grid">
        {Array.from({ length: firstWeekday }, (_, i) => <span className="empty" key={`e${i}`} />)}
        {sorted.slice(0, count).map(day => {
          const hd = hijriParts(day.hijriDate)[2];
          const gd = hijriParts(day.gregorianDate)[2];
          const isToday = day.gregorianDate === isoDate(today);
          const personalForDay = personalOccurrences.filter(item => item.date === day.gregorianDate);
          const hasPersonalEvent = personalForDay.length > 0;
          const hasMiqaat = day.miqaats.length > 0;
          const hasEvent = hasMiqaat || hasPersonalEvent;
          const primary = calendarSystem === 'gregorian' ? gd : hd;
          const secondary = calendarSystem === 'gregorian' ? hd : gd;
          return <button key={day.gregorianDate} className={`date-cell ${isToday ? 'today' : ''} ${hasEvent ? 'has-event' : ''} ${hasPersonalEvent ? 'has-personal-event' : ''} ${selected?.gregorianDate === day.gregorianDate ? 'selected' : ''}`} onClick={() => setSelected(day)} title={[...day.miqaats.map(e => e.name), ...personalForDay.map(item => item.event.title)].join(', ')}>
            <span className="greg-day">{primary}</span>
            <span className="hijri-day">{pad(secondary)}</span>
            {hasEvent && <span className="event-markers" aria-hidden="true">
              {hasMiqaat && <i className="miqaat-marker" />}
              {personalForDay.slice(0, 4).map(item => <i className="personal-marker" key={item.event.id} style={{ backgroundColor: item.event.color }} />)}
              {personalForDay.length > 4 && <small>+{personalForDay.length - 4}</small>}
            </span>}
          </button>;
        })}
      </div>
    </section>;
  };

  const currentTitle = calendarSystem === 'gregorian' ? fmtGregorianMonth(gYear, gMonth) : `${HIJRI_MONTHS[hMonth - 1]} ${hYear}`;
  const selectedEvents = selected?.miqaats || [];
  const selectedPersonalEvents = selected ? personalOccurrences.filter(item => item.date === selected.gregorianDate) : [];
  const selectedProfileContent = selectedMiqaat ? MIQAAT_PROFILE_CONTENT[miqaatProfileId(selectedMiqaat.name)] : undefined;
  const hasVerifiedProfileContent = selectedProfileContent?.reviewStatus === 'verified';

  return <main className="app-shell">
    <div className="ornament ornament-top" aria-hidden="true" />
    <header className="topbar">
      <div className="brand-mark"><MoonStar size={25}/></div>
      <div><div className="eyebrow">THE MISRI CALENDAR</div><h1>BohraDay</h1></div>
      <div className="topbar-spacer" />
      <button className="today-btn" onClick={goToday}>Today</button>
    </header>

    <section className="intro">
      <div><p className="eyebrow"><Sparkles size={12}/> A TIMELESS CALENDAR</p><h2>Rooted in tradition.<br/><em>Made for every day.</em></h2><p>Explore Bohra and Gregorian dates, and keep important occasions close.</p></div>
      <div className="intro-seal"><div className="seal-star">✦</div><span>{hYear}</span><small>AH · MISRI</small></div>
    </section>

    {!isOnline && <div className="offline-banner" role="status"><strong>You're offline.</strong> Previously loaded calendar and Miqaat information may be available. New calendar data and personal-event changes require an internet connection.</div>}

    <section className="toolbar">
      <div className="nav-controls">
        <button className="icon-btn" aria-label="Previous" onClick={() => shiftPeriod(-1)}><ChevronLeft /></button>
        <div className="period-title">{view === 'month' ? currentTitle : calendarSystem === 'gregorian' ? gYear : `${hYear} AH`}</div>
        <button className="icon-btn" aria-label="Next" onClick={() => shiftPeriod(1)}><ChevronRight /></button>
      </div>
      <div className="toolbar-right">
        <div className="system-switch">
          <button className={calendarSystem === 'gregorian' ? 'active' : ''} onClick={() => { setCalendarSystem('gregorian'); setView('month'); }}>Gregorian first</button>
          <button className={calendarSystem === 'hijri' ? 'active' : ''} onClick={async () => {
            try { const result = await convertGregorianToHijri(isoDate(new Date(gYear, gMonth, 1))); const [hy, hm] = hijriParts(result.date); setHYear(hy); setHMonth(hm); setCalendarSystem('hijri'); setView('month'); }
            catch { setError('Could not determine the corresponding Bohra month.'); }
          }}>Hijri first</button>
        </div>
        <div className="view-switch">
          <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}><CalendarDays size={15}/> Month</button>
          <button className={view === 'year' ? 'active' : ''} onClick={() => setView('year')}><CalendarRange size={15}/> Year</button>
        </div>
      </div>
    </section>

    <div className="content-layout">
      <div className="calendar-column">
        {loading && <div className="status"><span className="spinner"/> Preparing your calendar…</div>}
        {error && <div className="error"><Info size={18}/><div><strong>Calendar data could not be loaded.</strong><p>{error}</p><small>Please check your connection and try again.</small></div></div>}
        {!loading && !error && view === 'month' && renderMonth(calendarSystem === 'gregorian' ? gMonth : hMonth - 1, days)}
        {!loading && !error && view === 'year' && <div className="year-grid">{Array.from({ length: 12 }, (_, i) => renderMonth(i, yearDays[i] || [], true))}</div>}
        <p className="calendar-selection-cue">Select any date to view its occasions and events.</p>
        <div className="legend"><span><i className="legend-event"/> Miqaat</span><span><i className="legend-personal"/> Personal event</span><span><i className="legend-today"/> Today</span><span>Large number: selected calendar · Small number: other calendar</span></div>
      </div>

      <aside className="side-column">
        <section className="panel events-panel">
          <div className="panel-heading"><div><span className="eyebrow">OCCASIONS & REMEMBRANCES</span><h3>Miqaat & Events</h3></div><span className="count">{unifiedEvents.length}</span></div>
          <div className="search-box"><Search size={16}/><input placeholder="Search miqaats and events…" value={query} onChange={e => setQuery(e.target.value)}/></div>
          <div className="event-filters" role="group" aria-label="Filter miqaats and events">
            <button className={eventFilter === 'all' ? 'active' : ''} onClick={() => setEventFilter('all')}>All</button>
            <button className={eventFilter === 'miqaat' ? 'active' : ''} onClick={() => setEventFilter('miqaat')}>Miqaats</button>
            <button className={eventFilter === 'personal' ? 'active' : ''} onClick={() => setEventFilter('personal')}>My events</button>
          </div>
          {query.trim() && globalSearchLoading && <p className="muted">Searching all calendar dates from 2026–2035… {globalSearchProgress}%</p>}
          {query.trim() && globalSearchError && <p className="error" role="alert">Global search could not be completed: {globalSearchError}</p>}
          {!globalSearchLoading && !globalSearchError && unifiedEvents.length === 0 && profileOnlyResults.length === 0 ? <p className="muted">{query.trim() ? 'No matching Miqaats or events found in the available records.' : 'No miqaats or events found for this period.'}</p> : <div className="event-list">{unifiedEvents.map((item, i) =>
            <article className={`event-item ${item.kind === 'personal' ? 'personal-event-item' : ''}`} key={`${item.kind}-${item.date}-${item.title}-${i}`}>
              <div className="event-date"><strong>{new Date(`${item.date}T12:00:00`).getDate()}</strong><span>{new Date(`${item.date}T12:00:00`).toLocaleString('en', { month: 'short' })}</span>{query.trim() && <small>{item.date.slice(0, 4)}</small>}</div>
              <div className="event-info">{item.kind === 'miqaat'
                ? <button className="event-title-link" onClick={() => query.trim() ? openGlobalMiqaat(item.event as Miqaat) : setSelectedMiqaat(item.event as Miqaat)}>{item.title}</button>
                : <strong>{item.title}</strong>}
                <span>{item.subtitle}</span>{item.location && <small>{item.location}</small>}
              </div>
              <span className={`event-kind ${item.kind}`}>{item.kind === 'miqaat' ? 'Miqaat' : 'Personal'}</span>
            </article>)}
            {profileOnlyResults.map(name => <article className="event-item" key={`profile-${miqaatProfileId(name)}`}>
              <div className="event-info"><button className="event-title-link" onClick={() => {
                const profileEvent: Miqaat = { name, hijri_date: '', gregorian_date: '' };
                setSelected(null);
                setSelectedMiqaat(profileEvent);
              }}>{name}</button><span>{globalSearchError ? 'Profile available · Calendar date not verified because the global search was incomplete' : 'Profile available · No dated calendar entry found in the verified 2026–2035 search range'}</span></div>
              <span className="event-kind miqaat">Profile</span>
            </article>)}
          </div>}
        </section>

        <UserCalendarPanel onEventsChange={handlePersonalEvents} />

        <section className="panel converter-panel">
          <div className="panel-heading"><div><span className="eyebrow">DATE CONVERTER</span><h3>Convert between calendars</h3></div><ArrowLeftRight/></div>
          <label>Gregorian date</label>
          <div className="convert-row"><input type="date" value={gregorianInput} onChange={e => setGregorianInput(e.target.value)}/><button onClick={() => doConversion('toHijri')} disabled={converting || !gregorianInput}>→ Bohra</button></div>
          <label>Bohra date (YYYY-MM-DD)</label>
          <div className="convert-row"><input placeholder="1448-01-01" value={hijriInput} onChange={e => setHijriInput(e.target.value)}/><button onClick={() => doConversion('toGregorian')} disabled={converting || !hijriInput}>→ English</button></div>
          {conversion && <div className="conversion-result">{conversion}</div>}
        </section>
      </aside>
    </div>
    {selected && <div className="date-dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) { setSelected(null); setSelectedMiqaat(null); } }}>
      <section className="date-dialog panel" role="dialog" aria-modal="true" aria-labelledby="date-dialog-title">
        <div className="panel-heading"><div><span className="eyebrow">DATE DETAILS</span><h3 id="date-dialog-title">{formatHijriDate(selected.hijriDate)}</h3></div><button className="close-btn" aria-label="Close date details" onClick={() => { setSelected(null); setSelectedMiqaat(null); }}>×</button></div>
        <p className="selected-gregorian">{new Date(`${selected.gregorianDate}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        <div className="date-dialog-section"><span className="eyebrow">MIQAATS & OCCASIONS</span>
          {selectedEvents.length ? selectedEvents.map((event, i) => <button className="date-dialog-event" key={`m-${miqaatProfileId(event.name)}-${i}`} onClick={() => setSelectedMiqaat(event)}><span><strong>{event.name}</strong><small>{category(event)}{locationName(event.location) ? ` · ${locationName(event.location)}` : ''}</small></span><BookOpen size={16}/></button>) : <p className="muted">No Miqaats listed for this date.</p>}
        </div>
        <div className="date-dialog-section"><span className="eyebrow">PERSONAL EVENTS</span>
          {selectedPersonalEvents.length ? selectedPersonalEvents.map(item => <div className="date-dialog-personal" key={`p-${item.event.id}-${item.date}`}><i style={{ backgroundColor: item.event.color }}/><span><strong>{item.event.title}</strong><small>{item.event.repeat === 'none' ? 'Once' : item.event.repeat.replaceAll('-', ' ')}</small></span></div>) : <p className="muted">No personal events for this date.</p>}
        </div>
      </section>
    </div>}

    {selectedMiqaat && <div className="miqaat-profile-backdrop">
      <article className="miqaat-profile panel" role="dialog" aria-modal="true" aria-labelledby="miqaat-profile-title">
        <button className="profile-close-btn" aria-label="Close Miqaat profile" title="Close profile" onClick={() => setSelectedMiqaat(null)}>×</button>
        <button className="profile-back" onClick={() => setSelectedMiqaat(null)}><ArrowLeft size={16}/> {selected ? 'Back to date' : 'Back to calendar'}</button>
        <div className="profile-ornament" aria-hidden="true">✧</div>
        <span className="eyebrow">MIQAAT PROFILE · {category(selectedMiqaat).toUpperCase()}</span>
        <h2 id="miqaat-profile-title">{selectedMiqaat.name}</h2>
        {selectedMiqaat.gregorian_date && selectedMiqaat.hijri_date
          ? <div className="profile-dates"><div><small>BOHRA DATE</small><strong>{selectedMiqaat.hijri_date}</strong></div><div><small>GREGORIAN DATE</small><strong>{new Date(`${selectedMiqaat.gregorian_date}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' })}</strong></div></div>
          : <p className="profile-location">No dated calendar entry is currently available for this profile.</p>}
        {locationName(selectedMiqaat.location) && <p className="profile-location">Associated location in calendar data: {locationName(selectedMiqaat.location)}</p>}
        {hasVerifiedProfileContent && selectedProfileContent?.alternativeNames?.length ? <section className="profile-section"><h3>Also known as</h3><p>{selectedProfileContent.alternativeNames.join(' · ')}</p></section> : null}
        <section className="profile-section"><h3>Religious significance · Dawoodi Bohra tradition</h3><p>{hasVerifiedProfileContent && selectedProfileContent?.significance ? selectedProfileContent.significance : 'A specifically sourced account of this occasion’s religious significance has not yet been verified.'}</p></section>
        <section className="profile-section"><h3>Historical background · independent scholarship</h3><p>{hasVerifiedProfileContent && selectedProfileContent?.historicalBackground ? selectedProfileContent.historicalBackground : 'We have not yet established a sufficiently reliable historical account for this profile. No historical claims are presented here until they can be checked against appropriate sources.'}</p></section>
        <section className="profile-section"><h3>Observance · contemporary community practice</h3><p>{hasVerifiedProfileContent && selectedProfileContent?.observance ? selectedProfileContent.observance : 'Community practices can vary. Verified, specifically sourced information will be added when available.'}</p></section>
        {hasVerifiedProfileContent && selectedProfileContent?.references?.length ? <section className="profile-section"><h3>Sources & evidence</h3><p className="profile-evidence-note">Religious teaching is attributed to Dawat-e-Hadiyah where cited; independent historical claims are attributed to academic scholarship; community publications document reported contemporary practice.</p>{selectedProfileContent.references.map((ref, i) => <p key={`${ref.url}-${i}`}><a href={ref.url} target="_blank" rel="noreferrer">{ref.label}</a> <small>({ref.sourceType === 'primary' ? 'Dawat-e-Hadiyah' : ref.sourceType === 'academic' ? 'Academic / reference work' : ref.sourceType === 'community' ? 'Dawoodi Bohra community source' : 'Other source'})</small></p>)}</section> : null}
        <div className="profile-source-note">Profile reference: <code>{miqaatProfileId(selectedMiqaat.name)}</code>. This is an app-generated identifier based on the exact calendar name, not an ID supplied by the calendar service.</div>
      </article>
    </div>}

    <footer><span>Designed for the Dawoodi Bohra community</span><span>For local programme details, follow your Jamaat announcements.</span></footer>
  </main>;
}

export default App;
