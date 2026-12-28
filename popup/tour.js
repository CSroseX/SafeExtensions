// The first-run tour: five steps, and the second one waits for a click on an extension
import { closeWindow, openWindow } from './windows.js';

const COMPLETED_KEY = 'tourCompleted';
const MARGIN = 12;
const STEPS = [
  { target: '#extensions-list', text: 'These are your extensions, with the most access first.' },
  { target: '.extension-card .ext-row', text: 'Click this extension to see what it can do.', waitsForClick: true },
  { target: '.extension-card.is-open', text: 'This is what it can do. "View details" shows everything, with its permissions and history.' },
  { target: '#groups-btn', text: 'Put extensions in a group, like Work or Shopping, and turn them all on or off together.' },
  { target: '#alerts-btn', text: 'The bell tells you when an update gives an extension more access, or when security researchers report one as malware.' }
];

const byId = id => document.getElementById(id);
let current = null; // The number of the step, or null when the tour is closed
let closeRow;

export const isTourOpen = () => current !== null;

// Starts the tour the first time the list has extensions
export async function initTour(options) {
  ({ closeRow } = options);
  byId('tour-next').addEventListener('click', () => (current === STEPS.length - 1 ? endTour() : showStep(current + 1)));
  byId('tour-prev').addEventListener('click', () => showStep(current - 1));
  byId('tour-skip').addEventListener('click', endTour);

  const stored = await chrome.storage.local.get({ [COMPLETED_KEY]: false });
  if (stored[COMPLETED_KEY] || !document.querySelector('.extension-card')) return;

  byId('tour-overlay').classList.remove('hidden');
  openWindow(byId('tour-overlay'), byId('tour-next'));
  showStep(0);
}

export function endTour() {
  current = null;
  byId('tour-overlay').classList.add('hidden');
  byId('extensions-list').classList.remove('is-locked');
  document.querySelectorAll('#extensions-list [inert]').forEach((node) => { node.inert = false; });
  closeWindow(byId('tour-overlay'));
  chrome.storage.local.set({ [COMPLETED_KEY]: true })
    .catch(error => console.error('Saving the end of the tour failed:', error));
}

// Goes on when the extension of the second step was clicked
export function continueTour() {
  if (STEPS[current]?.waitsForClick) showStep(current + 1);
}

function showStep(number) {
  current = number;
  const { text, waitsForClick = false } = STEPS[current];
  byId('extensions-list').scrollTop = 0;
  if (waitsForClick) closeRow();

  byId('tour-count').textContent = `${current + 1}/${STEPS.length}`;
  byId('tour-step-text').textContent = text;
  byId('tour-prev').disabled = current === 0;
  byId('tour-next').hidden = waitsForClick;
  byId('tour-next').textContent = current === STEPS.length - 1 ? 'Done' : 'Next';
  refreshTour();
  (waitsForClick ? document.querySelector('.ext-expand') : byId('tour-next')).focus({ preventScroll: true });
}

// Points at the step's target again, because the list may have been drawn again
export function refreshTour() {
  if (!isTourOpen()) return;
  const { target, waitsForClick = false } = STEPS[current];
  const node = document.querySelector(target);
  if (!node) {
    endTour();
    return;
  }

  // Unlocks only the extension to click
  const list = byId('extensions-list');
  list.classList.add('is-locked');
  list.inert = !waitsForClick;
  if (waitsForClick) {
    const card = node.parentElement;
    [...list.children].forEach((child) => { child.inert = child !== card; });
    node.querySelector('.toggle-switch-container').inert = true;
  }

  const box = node.getBoundingClientRect();
  const pad = box.width > 300 ? 0 : 4;
  const cutout = byId('tour-cutout');
  cutout.classList.toggle('is-waiting', waitsForClick);
  cutout.style.left = `${box.left - pad}px`;
  cutout.style.top = `${box.top - pad}px`;
  cutout.style.width = `${box.width + pad * 2}px`;
  cutout.style.height = `${box.height + pad * 2}px`;

  // Goes below the target, or over its end when there is no room
  const popover = byId('tour-popover');
  const maxLeft = window.innerWidth - popover.offsetWidth - MARGIN;
  const maxTop = window.innerHeight - popover.offsetHeight - 40;
  popover.style.left = `${Math.max(MARGIN, Math.min(box.left, maxLeft))}px`;
  popover.style.top = `${Math.min(box.bottom + MARGIN, maxTop)}px`;
}
