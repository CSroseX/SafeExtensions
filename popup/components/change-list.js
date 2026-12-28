import { describeChange } from '../../libs/text.js';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// Creates an element with a class and text
export function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Creates a link to the research behind a report
export function renderReportLink({ source }) {
  const link = element('a', 'report-link', `Read the report (${new URL(source).hostname})`);
  link.href = source;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

export function renderMuteButton({ extensionId, name }, muted) {
  const button = element('button', 'btn-view mute-btn', muted ? 'Unmute alerts' : 'Mute alerts');
  button.type = 'button';
  button.dataset.extensionId = extensionId;
  button.dataset.muted = String(muted);
  button.setAttribute('aria-label', `${button.textContent} for ${name}`);
  return button;
}

export function renderHistory(changes) {
  const list = element('ul', 'change-list');
  for (const change of changes) {
    const item = element('li', 'text-xs text-slate-600', describeChange(change));
    item.prepend(element('span', 'change-date', dateFormat.format(change.at)));
    list.appendChild(item);
  }
  return list;
}

export function renderAlert(alert, muted) {
  const item = element('li', 'alert-item');
  item.classList.toggle('is-unread', !alert.read);

  const title = element('div', 'alert-title');
  title.append(
    element('strong', 'truncate', alert.name),
    element('span', 'change-date', dateFormat.format(alert.at))
  );
  if (!alert.read) title.append(element('span', 'alert-new', 'New'));

  item.append(title, element('p', 'text-xs text-slate-700', describeChange(alert)));
  if (alert.reported) item.append(renderReportLink(alert.reported));
  item.append(renderMuteButton(alert, muted));
  return item;
}
