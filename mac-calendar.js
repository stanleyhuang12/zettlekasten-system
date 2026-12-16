const selectionKey = 'athens.calendar.mac';
export function savedMacCalendar() {
  try { return localStorage.getItem(selectionKey) || ''; } catch { return ''; }
}
export function rememberCalendar(id) {
  if (id) localStorage.setItem(selectionKey, id);
  else localStorage.removeItem(selectionKey);
}

async function request(body) {
  const response = await fetch('/api/calendar/mac', {
    method:'POST', headers:{'Content-Type':'application/json', 'X-Athens-Calendar':'1'},
    body:JSON.stringify(body)
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Error('Restart the Athens server to enable Mac calendars.');
  }
  const result = await response.json();
  if (!response.ok || result.error) throw Error(result.error || 'Could not read calendars.');
  return result;
}

export function calendarPicker(dialog, choose) {
  const area = dialog.querySelector('.cal-mac');
  area.innerHTML = `
    <p>If Google is already in Apple Calendar, skip straight to <strong>Show calendars</strong>.</p>
    <p>Otherwise, open Internet Accounts, choose <strong>Add Account → Google</strong>, sign in and turn on <strong>Calendars</strong>. Then return here.</p>
    <a class="cal-settings" href="x-apple.systempreferences:com.apple.Internet-Accounts-Settings.extension">Open Internet Accounts ↗</a>
    <p class="cal-permission">macOS asks for Full Access to read calendars. Athens lists calendar names and only reads events from the calendar you select. Edit Google events in Google Calendar.</p>
    <div class="cal-choice" hidden><label>Calendar<select name="calendar"></select></label></div>
    <div class="cal-feedback" role="status"></div>
    <div class="cal-form-actions"><button type="button" class="cal-primary" data-list>Show calendars</button><button type="button" class="cal-primary" data-use hidden>Connect calendar</button></div>`;
  const list = area.querySelector('[data-list]'), use = area.querySelector('[data-use]');
  const choice = area.querySelector('.cal-choice');
  const select = area.querySelector('select'), feedback = area.querySelector('[role=status]');
  list.onclick = async () => {
    list.disabled = true;
    use.hidden = choice.hidden = true;
    feedback.textContent = 'Waiting for Mac calendar access…';
    try {
      const {calendars} = await request({action:'list'});
      select.replaceChildren(new Option('Choose a calendar…', ''));
      for (const {id, account, name} of calendars) {
        select.add(new Option([account, name].filter(Boolean).join(' — '), id));
      }
      feedback.textContent = calendars.length ? 'Missing your Google calendar? Check Internet Accounts, then refresh.' : 'No calendars found. Add Google in Internet Accounts, then refresh.';
      list.textContent = 'Refresh list';
      if (calendars.length) {
        select.value = savedMacCalendar() || '';
        use.hidden = choice.hidden = false;
        use.disabled = !select.value;
        list.classList.remove('cal-primary');
        select.focus();
      }
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      list.disabled = false;
    }
  };
  select.onchange = () => { use.disabled = !select.value; };
  use.onclick = () => { if (select.value) choose(select.value); };
}

// Split overnight events at local midnights, including weeks with a DST transition.
export function daySegments(events, days) {
  const result = new Map();
  for (const day of days) {
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const items = [];
    for (const event of events) {
      const start = new Date(event.start * 1000), end = new Date(event.end * 1000);
      if (start >= next || end <= day) continue;
      const minutes = date => date.getHours() * 60 + date.getMinutes();
      const from = start < day ? 0 : minutes(start);
      const to = end >= next ? 1440 : minutes(end);
      items.push({title:event.title || '(No title)', from, to, allDay:event.allDay});
    }
    result.set(day.getTime(), items.sort((a,b) => a.from - b.from));
  }
  return result;
}

export async function readWeek(id, days) {
  const end = new Date(days[6]);
  end.setDate(end.getDate() + 1);
  const {events} = await request({action:'week', id, start:days[0].getTime()/1000, end:end.getTime()/1000});
  return daySegments(events, days);
}
