import { renderToggle, renderUninstallButton } from './action-buttons.js';
import { describeReport } from '../../libs/text.js';
import { element, renderHistory, renderMuteButton, renderReportLink } from './change-list.js';

const MAX_CARD_FACTS = 3;
const MAX_CARD_CHANGES = 3;
const iconUrls = new Map();

export function getExtensionCard(ext, { expanded = false, changes = [], muted = false, showAllSites = true } = {}) {
  const card = element('div', 'extension-card');
  card.classList.toggle('is-off', ext.enabled !== true);
  card.classList.toggle('is-open', expanded);

  const row = element('div', 'ext-row');
  const panelId = `panel-${ext.extensionId}`;

  const expand = element('button', 'ext-expand');
  expand.type = 'button';
  expand.id = `expand-${ext.extensionId}`;
  expand.dataset.extensionId = ext.extensionId;
  expand.setAttribute('aria-expanded', String(expanded));
  expand.setAttribute('aria-controls', panelId);

  const icon = element('span', 'ext-icon');
  icon.setAttribute('aria-hidden', 'true');
  loadExtensionIcon(ext, icon);

  const name = element('span', 'ext-name', ext.name || '');
  name.title = ext.name || '';
  expand.append(icon, name);
  if (ext.reported) expand.appendChild(element('span', 'ext-tag is-reported', 'Reported'));
  if (ext.allSites && showAllSites) expand.appendChild(element('span', 'ext-tag', 'All sites'));

  row.append(expand, renderToggle(ext));

  const panel = element('div', 'ext-panel');
  panel.id = panelId;
  panel.hidden = !expanded;

  const viewDetails = element('button', 'btn-view view-details-btn', 'View details');
  viewDetails.id = `details-${ext.extensionId}`;
  viewDetails.dataset.extensionId = ext.extensionId;
  viewDetails.type = 'button';

  const actions = element('div', 'ext-actions');
  actions.append(viewDetails, renderMuteButton(ext, muted), renderUninstallButton(ext.extensionId));
  if (ext.reported) panel.append(renderReport(ext));
  panel.append(renderFacts(ext.facts));
  if (changes.length > 0) {
    panel.append(element('p', 'history-title', 'What changed'), renderHistory(changes.slice(0, MAX_CARD_CHANGES)));
  }
  panel.append(actions);

  card.append(row, panel);
  return card;
}

export function renderReport({ reported, version }) {
  const box = element('div', 'report-box');
  box.append(element('p', '', describeReport(reported, version)), renderReportLink(reported));
  return box;
}

function renderFacts(facts) {
  const wrap = document.createElement('ul');
  wrap.className = 'fact-list';

  const addLine = (text, className) => {
    const line = document.createElement('li');
    line.className = className;
    line.textContent = text;
    wrap.appendChild(line);
  };

  if (!facts) {
    addLine('Not checked yet', 'note');
  } else if (facts.length === 0) {
    addLine('No special access', 'note');
  } else {
    facts.slice(0, MAX_CARD_FACTS).forEach(fact => addLine(fact.text, ''));
    if (facts.length > MAX_CARD_FACTS) {
      addLine(`+${facts.length - MAX_CARD_FACTS} more`, 'note');
    }
  }

  return wrap;
}

// Shows the extension's icon, or its first letter if it has none
async function loadExtensionIcon({ extensionId, name }, holder) {
  if (!iconUrls.has(extensionId)) {
    try {
      const { icons } = await chrome.management.get(extensionId);
      iconUrls.set(extensionId, icons?.at(-1)?.url ?? null); // The largest icon
    } catch (_error) {
      return;
    }
  }

  const url = iconUrls.get(extensionId);
  if (url) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = url;
    holder.replaceChildren(img);
  } else {
    holder.classList.add('is-letter');
    holder.textContent = /[\p{L}\p{N}]/u.exec(name || '')?.[0].toUpperCase() ?? '?';
  }
}
