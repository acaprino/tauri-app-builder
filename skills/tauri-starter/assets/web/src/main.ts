import { getTauriVersion, getVersion } from '@tauri-apps/api/app';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { TauriEvent } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

const el = (id: string) => document.getElementById(id)!;
const native = isTauri();
const lifetime = new AbortController();
const { signal } = lifetime;
const theme = matchMedia('(prefers-color-scheme: dark)');
const filter = el('filter') as HTMLInputElement;
const log = el('log');
const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' });

function applyFilter() {
  const query = filter.value.trim().toLocaleLowerCase();
  let visible = 0;
  for (const row of Array.from(log.children) as HTMLElement[]) {
    row.hidden = !row.textContent?.toLocaleLowerCase().includes(query);
    if (!row.hidden) visible++;
  }
  el('empty').textContent = query ? 'No matching events' : 'No events yet';
  el('empty').hidden = visible > 0;
  log.hidden = !visible;
}

function record(message: string) {
  if (signal.aborted) return;
  const row = document.createElement('li');
  const time = document.createElement('time');
  const now = new Date();
  time.dateTime = now.toISOString();
  time.textContent = clock.format(now);
  row.append(message, time);
  log.prepend(row);
  if (log.childElementCount > 50) log.lastElementChild?.remove();
  applyFilter();
}

filter.addEventListener('input', applyFilter, { signal });
el('clear').addEventListener('click', () => {
  log.replaceChildren();
  filter.value = '';
  applyFilter();
}, { signal });

// One history entry for the detail view. Android's system Back owns the
// WebView history and predictive exit at the root. No parallel JS Back handler.
const inEvents = () => history.state?.screen === 'events';
function renderScreen(focus: boolean) {
  const events = inEvents();
  const active = events ? 'events' : 'overview';
  const panel = events ? 'activity' : 'summary';
  el('activity').hidden = !events;
  el('summary').hidden = events;
  el(events ? 'overview' : 'events').removeAttribute('aria-current');
  el(active).setAttribute('aria-current', 'page');
  if (focus) {
    document.querySelector('main')!.scrollTop = 0;
    el(panel + '-title').focus({ preventScroll: true });
  }
}
renderScreen(false);
el('events').addEventListener('click', () => {
  if (inEvents()) return;
  history.pushState({ screen: 'events' }, '', '#events');
  renderScreen(true);
}, { signal });
let returning = false;
function returnToOverview() {
  if (returning || !inEvents()) return;
  returning = true;
  history.back();
}
el('overview').addEventListener('click', returnToOverview, { signal });
window.addEventListener('popstate', () => {
  returning = false;
  renderScreen(true);
}, { signal });
window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.isComposing || event.repeat || !inEvents()) return;
  if (event.key === 'Escape' && event.target !== filter) {
    event.preventDefault();
    returnToOverview();
  }
}, { signal });

function measure() {
  el('size').textContent = `${innerWidth} × ${innerHeight}`;
  el('appearance').textContent = theme.matches ? 'Dark' : 'Light';
}
measure();
let resizeTimer = 0;
window.addEventListener('resize', () => {
  measure();
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => record('Resized to ' + el('size').textContent), 180);
}, { signal });
theme.addEventListener('change', () => {
  measure();
  record(el('appearance').textContent + ' appearance');
}, { signal });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) measure();
  record(document.hidden ? 'Page hidden' : 'Page visible');
}, { signal });

function status(message: string) {
  if (signal.aborted) return;
  el('out').textContent = message;
  record(message);
}

// A subscription can finish registering after page disposal or a hot update.
async function watch(event: TauriEvent, message: string) {
  try {
    const off = await getCurrentWindow().listen(event, () => {
      if (signal.aborted) return;
      measure();
      record(message);
    });
    const dispose = () => void Promise.resolve(off()).catch(console.warn);
    if (signal.aborted) dispose();
    else signal.addEventListener('abort', dispose, { once: true });
  } catch {
    status('Could not subscribe to ' + event);
  }
}

async function connect() {
  if (!native) {
    el('status').textContent = 'Browser preview';
    el('platform').textContent = 'Web';
    record('Preview started');
    return;
  }
  try {
    const [platform, app, tauri] = await Promise.all([
      invoke<string>('platform_name'), getVersion(), getTauriVersion(),
    ]);
    if (signal.aborted) return;
    const names: Record<string, string> = {
      macos: 'macOS', ios: 'iOS', linux: 'Linux', windows: 'Windows', android: 'Android',
    };
    const mobile = platform === 'android' || platform === 'ios';
    document.body.dataset.connected = platform;
    el('platform').textContent = names[platform] ?? platform;
    el('version').textContent = app;
    el('tauri').textContent = tauri;
    el('version-row').hidden = el('tauri-row').hidden = false;
    el('denied').hidden = mobile;
    el('status').textContent = 'Connected';
    record('Runtime connected');
    if (mobile) {
      void watch(TauriEvent.WINDOW_SUSPENDED, 'App suspended');
      void watch(TauriEvent.WINDOW_RESUMED, 'App resumed');
    } else {
      void watch(TauriEvent.WINDOW_FOCUS, 'Window focused');
      void watch(TauriEvent.WINDOW_BLUR, 'Window unfocused');
      void watch(TauriEvent.WINDOW_SCALE_FACTOR_CHANGED, 'Display scale changed');
    }
  } catch {
    if (signal.aborted) return;
    el('status').textContent = 'Disconnected';
    status('Could not read runtime details. Check IPC and app permissions.');
  }
}

// Keep the browser path usable. Inside Tauri only the scoped native command may open the URL.
if (native) {
  // Keep the OS editing and copy menus available on fields and readable data; preserve dev reload and Inspect.
  if (!import.meta.env.DEV) {
    document.addEventListener('contextmenu', event => {
      if (event.target instanceof Element && event.target.closest('header, nav, button, #open, h1, h2')) {
        event.preventDefault();
      }
    }, { signal });
    window.addEventListener('keydown', event => {
      if (event.isComposing || event.altKey || event.defaultPrevented) return;
      const command = event.metaKey || event.ctrlKey;
      if (event.key === 'F5' || (command && ['r', 'p'].includes(event.key.toLowerCase()))) {
        event.preventDefault();
      }
    }, { signal });
  }
  el('open').addEventListener('click', async (event) => {
    event.preventDefault();
    const link = el('open') as HTMLAnchorElement;
    if (link.hasAttribute('aria-disabled')) return;
    link.setAttribute('aria-disabled', 'true');
    try {
      await invoke('plugin:opener|open_url', { url: link.href });
      status('Sent to the system browser.');
    } catch {
      status('Could not open the system browser.');
    } finally {
      if (!signal.aborted) link.removeAttribute('aria-disabled');
    }
  }, { signal });
  el('denied').addEventListener('click', async () => {
    const button = el('denied') as HTMLButtonElement;
    button.disabled = true;
    try {
      await invoke('plugin:window-state|save_window_state', { flags: 63 });
      status('Unexpected access. Review the window-state capability.');
    } catch (error) {
      // Release builds omit the detailed ACL explanation. A missing plugin can also
      // produce "not allowed" in debug builds, so match only known denials for this command.
      const message = error instanceof Error ? error.message : String(error);
      const denied = message === 'Command plugin:window-state|save_window_state not allowed by ACL'
        || message.startsWith('window-state.save_window_state explicitly denied on origin ')
        || message.startsWith('window-state.save_window_state not allowed on window ')
        || message.startsWith('window-state.save_window_state not allowed on origin ')
        || message.startsWith('window-state.save_window_state not allowed. Permissions associated with this command:');
      status(denied
        ? 'Access blocked as expected. Only the native plugin can save window state.'
        : 'Window state check inconclusive. Check the plugin and IPC logs.');
    } finally {
      if (!signal.aborted) button.disabled = false;
    }
  }, { signal });
}

// The desktop window starts hidden: show it after the first frame, whatever the other native calls do.
if (native) {
  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    void invoke('app_ready', { dark: theme.matches }).catch(console.warn);
  };
  requestAnimationFrame(() => requestAnimationFrame(reveal));
  setTimeout(reveal, 250); // a hidden WebView can hold its frames back
}
void connect();

function teardown() {
  lifetime.abort();
  clearTimeout(resizeTimer);
}
window.addEventListener('pagehide', event => {
  if (!event.persisted) teardown();
}, { signal });
import.meta.hot?.dispose(teardown);
