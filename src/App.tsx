import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Search,
  ArrowLeftRight, ExternalLink, Info, MoonStar, Sparkles
} from 'lucide-react';
import {
  convertGregorianToHijri, convertHijriToGregorian, getGregorianMonth, isoDate
} from './api';
import type { CalendarDay, Miqaat } from './types';
import UserCalendarPanel from './UserCalendarPanel';
import type { UserEvent } from './userEvents';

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
  const [query, setQuery] = useState('');
  const [gregorianInput, setGregorianInput] = useState(isoDate(today));
  const [hijriInput, setHijriInput] = useState('');
  const [conversion, setConversion] = useState('');
  const [converting, setConverting] = useState(false);
  const [personalEvents, setPersonalEvents] = useState<UserEvent[]>([]);
  const [personalOccurrences, setPersonalOccurrences] = useState<Array<{ event: UserEvent; date: string }>>([]);
  const [eventFilter, setEventFilter] = useState<'all' | 'miqaat' | 'personal'>('all');
  const handlePersonalEvents = useCallback((items: UserEvent[]) => setPersonalEvents(items), []);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError(''); setSelected(null);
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
    (async () => {
      const occurrences: Array<{ event: UserEvent; date: string }> = [];
      for (const event of personalEvents) {
        for (const year of years) {
          if (event.repeat === 'none') {
            if (event.gregorianDate.startsWith(`${year}-`)) occurrences.push({ event, date: event.gregorianDate });
            continue;
          }
          if (event.repeat === 'gregorian-yearly' || event.repeat === 'both-yearly') {
            const [, month, day] = event.gregorianDate.split('-').map(Number);
            const candidate = new Date(year, month - 1, day);
            if (candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day) {
              occurrences.push({ event, date: `${year}-${pad(month)}-${pad(day)}` });
            }
          }
          if (event.repeat === 'bohra-yearly' || event.repeat === 'both-yearly') {
            try {
              const [start, end] = await Promise.all([
                convertGregorianToHijri(`${year}-01-01`),
                convertGregorianToHijri(`${year}-12-31`)
              ]);
              const firstHijriYear = Number(start.date.slice(0, 4));
              const lastHijriYear = Number(end.date.slice(0, 4));
              const [, month, day] = event.bohraDate.split('-').map(Number);
              for (let hy = firstHijriYear - 1; hy <= lastHijriYear + 1; hy++) {
                try {
                  const converted = await convertHijriToGregorian(`${hy}-${pad(month)}-${pad(day)}`);
                  if (converted.date.startsWith(`${year}-`)) occurrences.push({ event, date: converted.date });
                } catch {
                  // A non-existent Bohra calendar date in this year is skipped, not shifted.
                }
              }
            } catch {
              // Preserve the rest of the calendar if recurrence conversion is temporarily unavailable.
            }
          }
        }
      }
      if (active) {
        const unique = new Map<string, { event: UserEvent; date: string }>();
        occurrences
          .filter(item => visibleDates.has(item.date))
          .forEach(item => unique.set(`${item.event.id}|${item.date}`, item));
        setPersonalOccurrences([...unique.values()]);
      }
    })();
    return () => { active = false; };
  }, [personalEvents, days, yearDays, view]);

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

  const unifiedEvents = [
    ...allEvents.map(event => ({ kind: 'miqaat' as const, date: event.gregorian_date, title: event.name, subtitle: `${event.hijri_date} · ${category(event)}`, location: locationName(event.location), event })),
    ...personalOccurrences.map(item => ({ kind: 'personal' as const, date: item.date, title: item.event.title, subtitle: `${item.event.bohraDate} · Personal event`, location: item.event.notes, event: item.event }))
  ].filter(item => eventFilter === 'all' || item.kind === eventFilter)
   .filter(item => !query || `${item.title} ${item.subtitle} ${item.location}`.toLowerCase().includes(query.toLowerCase()))
   .sort((a, b) => a.date.localeCompare(b.date));

  const shiftPeriod = (delta: number) => {
    setSelected(null);
    if (calendarSystem === 'gregorian') {
      const next = new Date(gYear, gMonth + delta, 1);
      setGYear(next.getFullYear()); setGMonth(next.getMonth());
    } else {
      const index = hYear * 12 + (hMonth - 1) + delta;
      setHYear(Math.floor(index / 12)); setHMonth((index % 12) + 1);
    }
  };

  const goToday = async () => {
    setView('month'); setSelected(null);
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
          const hasPersonalEvent = personalOccurrences.some(item => item.date === day.gregorianDate);
          const hasEvent = day.miqaats.length > 0 || hasPersonalEvent;
          const primary = calendarSystem === 'gregorian' ? gd : hd;
          const secondary = calendarSystem === 'gregorian' ? hd : gd;
          return <button key={day.gregorianDate} className={`date-cell ${isToday ? 'today' : ''} ${hasEvent ? 'has-event' : ''} ${hasPersonalEvent ? 'has-personal-event' : ''} ${selected?.gregorianDate === day.gregorianDate ? 'selected' : ''}`} onClick={() => setSelected(day)} title={day.miqaats.map(e => e.name).join(', ')}>
            <span className="greg-day">{primary}</span>
            <span className="hijri-day">{pad(secondary)}</span>
            {hasEvent && <i />}
          </button>;
        })}
      </div>
    </section>;
  };

  const currentTitle = calendarSystem === 'gregorian' ? fmtGregorianMonth(gYear, gMonth) : `${HIJRI_MONTHS[hMonth - 1]} ${hYear}`;
  const selectedEvents = selected?.miqaats || [];
  const selectedPersonalEvents = selected ? personalOccurrences.filter(item => item.date === selected.gregorianDate) : [];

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
        {selected && <section className="selected-day panel"><div className="panel-heading"><div><span className="eyebrow">SELECTED DAY</span><h3>{selected.hijriFormatted || selected.hijriDate}</h3></div><button className="close-btn" onClick={() => setSelected(null)}>×</button></div><p className="selected-gregorian">{new Date(`${selected.gregorianDate}T12:00:00`).toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>{selectedEvents.map((event, i) => <div className="selected-event" key={`m-${event.name}-${i}`}>{event.name}<small>Miqaat · {category(event)}</small></div>)}{selectedPersonalEvents.map(item => <div className="selected-event personal-selected-event" key={`p-${item.event.id}-${item.date}`}>{item.event.title}<small>Personal event · {item.event.repeat === 'none' ? 'Once' : item.event.repeat.replaceAll('-', ' ')}</small></div>)}{!selectedEvents.length && !selectedPersonalEvents.length && <p className="muted">No miqaats or personal events listed for this date.</p>}</section>}
        <div className="legend"><span><i className="legend-event"/> Miqaat listed</span><span><i className="legend-today"/> Today</span><span>Large number: selected calendar · Small number: other calendar</span></div>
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
          {unifiedEvents.length === 0 ? <p className="muted">No miqaats or events found for this period.</p> : <div className="event-list">{unifiedEvents.map((item, i) =>
            <article className={`event-item ${item.kind === 'personal' ? 'personal-event-item' : ''}`} key={`${item.kind}-${item.date}-${item.title}-${i}`}>
              <div className="event-date"><strong>{new Date(`${item.date}T12:00:00`).getDate()}</strong><span>{new Date(`${item.date}T12:00:00`).toLocaleString('en', { month: 'short' })}</span></div>
              <div className="event-info"><strong>{item.title}</strong><span>{item.subtitle}</span>{item.location && <small>{item.location}</small>}</div>
              <span className={`event-kind ${item.kind}`}>{item.kind === 'miqaat' ? 'Miqaat' : 'Personal'}</span>
              {item.kind === 'miqaat' && item.event.external_link && <a href={item.event.external_link} target="_blank" rel="noreferrer" aria-label="More details"><ExternalLink size={14}/></a>}
            </article>)}</div>}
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
    <footer><span>Designed for the Dawoodi Bohra community</span><span>For local programme details, follow your Jamaat announcements.</span></footer>
  </main>;
}

export default App;
