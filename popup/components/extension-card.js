import { renderActionButtons } from './action-buttons.js';

const MAX_CARD_FACTS = 3;

export function getExtensionCard(ext) {
  const card = document.createElement('div');
  card.className = 'extension-card';

  const header = document.createElement('div');
  header.className = 'flex items-start justify-between mb-3';

  const headerLeft = document.createElement('div');
  headerLeft.className = 'flex items-start gap-3 flex-1 mr-3 min-w-0';

  const icon = document.createElement('img');
  icon.id = `icon-${ext.extensionId}`;
  icon.className = 'ext-icon';
  icon.src = '';
  icon.alt = '';
  icon.style.width = '48px';
  icon.style.height = '48px';
  icon.style.borderRadius = '8px';
  icon.style.flexShrink = '0';
  icon.style.background = '#f1f5f9';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'flex-1 min-w-0';

  const titleRow = document.createElement('div');
  titleRow.className = 'flex items-center gap-1 mb-1';

  const title = document.createElement('h3');
  title.className = 'font-semibold text-slate-800 text-sm truncate';
  title.textContent = ext.name || '';
  titleRow.appendChild(title);

  const version = document.createElement('p');
  version.className = 'text-xs text-slate-500';
  version.textContent = `Version ${ext.version || ''}`;

  titleWrap.appendChild(titleRow);
  titleWrap.appendChild(version);

  headerLeft.appendChild(icon);
  headerLeft.appendChild(titleWrap);
  header.appendChild(headerLeft);

  card.appendChild(header);

  card.appendChild(renderFacts(ext.facts));

  const footer = document.createElement('div');
  footer.className = 'flex items-center justify-between pt-3 border-t border-slate-100 gap-2 flex-wrap';

  const viewDetails = document.createElement('button');
  viewDetails.className = 'btn-view view-details-btn';
  viewDetails.dataset.extensionId = ext.extensionId;
  viewDetails.type = 'button';
  viewDetails.style.flex = '1 1 auto';
  viewDetails.style.minWidth = 'fit-content';
  viewDetails.style.whiteSpace = 'nowrap';
  viewDetails.textContent = 'View Details →';

  const actionsWrap = document.createElement('div');
  actionsWrap.style.flex = '0 0 auto';
  actionsWrap.style.display = 'flex';
  actionsWrap.style.gap = '8px';
  actionsWrap.appendChild(renderActionButtons(ext.extensionId, ext.enabled));

  footer.appendChild(viewDetails);
  footer.appendChild(actionsWrap);
  card.appendChild(footer);

  // Load extension icon asynchronously
  setTimeout(() => {
    const iconImg = card.querySelector(`#icon-${ext.extensionId}`);
    if (iconImg && ext.extensionId) {
      loadExtensionIcon(ext.extensionId, iconImg);
    }
  }, 0);

  return card;
}

function renderFacts(facts) {
  const wrap = document.createElement('ul');
  wrap.className = 'fact-list mb-3 space-y-1.5';

  const addLine = (text, className) => {
    const line = document.createElement('li');
    line.className = className;
    line.textContent = text;
    wrap.appendChild(line);
  };

  if (!facts) {
    // Records saved by v1 have no facts until the next scan
    addLine('Not checked yet', 'text-xs text-slate-500');
  } else if (facts.length === 0) {
    addLine('No special access', 'text-xs text-slate-500');
  } else {
    facts.slice(0, MAX_CARD_FACTS).forEach(fact => addLine(fact.text, 'text-xs text-slate-600'));
    if (facts.length > MAX_CARD_FACTS) {
      addLine(`+${facts.length - MAX_CARD_FACTS} more`, 'text-xs text-slate-500');
    }
  }

  return wrap;
}

export function loadExtensionIcon(extensionId, imgElement) {
  // Try to get icon from chrome.management API
  if (chrome && chrome.management) {
    chrome.management.get(extensionId, (ext) => {
      if (ext && ext.icons && ext.icons.length > 0) {
        // Get the largest icon available
        const icon = ext.icons[ext.icons.length - 1];
        imgElement.src = icon.url;
        imgElement.style.background = 'transparent';
      } else {
        // Fallback: gradient background
        imgElement.style.background = 'linear-gradient(135deg, #3b82f6 0%, #4f46e5 100%)';
      }
    });
  }
}
