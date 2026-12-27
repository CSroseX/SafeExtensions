// The Groups window: a list of groups, and a form to create or edit one
import { DEFAULT_EMOJI, deleteGroup, findEmoji, getGroups, saveGroup } from '../libs/groups.js';
import { element } from './components/change-list.js';

const EMOJIS = [
  '📁', '💼', '🏠', '🛒', '🎓', '💻', '🎨', '🤖',
  '🎮', '🎬', '🎵', '📚', '📝', '📷', '✈️', '🍔',
  '💰', '📈', '🔒', '🛡️', '🔧', '🧪', '🚀', '⚡',
  '⭐', '❤️', '🔥', '💡', '🌐', '💬', '📧', '📅',
  '🌙', '☀️', '🌱', '🐱', '🐶', '🧩', '🎯', '🧘'
];

const byId = id => document.getElementById(id);
let getExtensions;
let onSwitch;
let onChange;
let groups = [];
let editing = null; // The group in the form, {} for a new one, or null when the list is showing

export function initGroupsWindow(options) {
  ({ getExtensions, onSwitch, onChange } = options);

  byId('groups-btn').addEventListener('click', openGroups);
  byId('group-new').addEventListener('click', () => openForm({}));
  byId('group-cancel').addEventListener('click', showList);
  byId('group-form').addEventListener('submit', submitForm);
  byId('group-emoji').addEventListener('click', () => showPicker(byId('emoji-picker').hidden));
  byId('emoji-own').addEventListener('input', () => {
    const emoji = findEmoji(byId('emoji-own').value);
    if (emoji) pickEmoji(emoji);
  });
  byId('emoji-own').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') event.preventDefault(); // It would save the group
  });
  byId('emoji-grid').append(...EMOJIS.map((emoji) => {
    const button = element('button', 'emoji-choice', emoji);
    button.type = 'button';
    button.addEventListener('click', () => pickEmoji(emoji));
    return button;
  }));
  byId('groups-list').addEventListener('click', handleListClick);
  byId('groups-modal').addEventListener('click', (event) => {
    // A click beside the window would lose what was typed in the form
    if (event.target.closest('[data-close-groups]') || (event.target.id === 'groups-modal' && !editing)) closeGroups();
  });
}

const isOpen = () => byId('groups-modal').classList.contains('show');

async function openGroups() {
  await showList();
  byId('groups-modal').classList.add('show');
  byId('group-new').focus();
}

function closeGroups() {
  editing = null;
  byId('groups-modal').classList.remove('show');
  byId('groups-btn').focus();
}

// The picker takes the place of the extension list, so the window stays the same size
function showPicker(open) {
  byId('emoji-picker').hidden = !open;
  byId('group-extensions').hidden = open;
  byId('group-emoji').setAttribute('aria-expanded', String(open));
  byId('emoji-own').value = '';
}

function pickEmoji(emoji) {
  byId('group-emoji').textContent = emoji;
  showPicker(false);
  byId('group-emoji').focus();
}

// Escape goes back one step: from the emojis to the form, to the list, then closes the window
export function escapeGroups() {
  if (!isOpen()) return;
  if (editing && !byId('emoji-picker').hidden) {
    showPicker(false);
    byId('group-emoji').focus();
  } else if (editing) showList();
  else closeGroups();
}

// Call when extensions changed. The form is left alone while someone is using it.
export async function refreshGroups() {
  if (isOpen() && !editing) await loadList();
}

async function showList() {
  editing = null;
  await loadList();
  byId('groups-title').textContent = 'Your groups';
  byId('groups-view').hidden = false;
  byId('group-form').hidden = true;
  if (isOpen()) byId('group-new').focus();
}

async function loadList() {
  groups = await getGroups();
  byId('groups-empty').hidden = groups.length > 0;

  // Rendering replaces every row, so keep the user's place
  const focusedId = document.activeElement?.id;
  byId('groups-list').replaceChildren(...groups.map(renderGroup));
  if (focusedId) byId(focusedId)?.focus({ preventScroll: true });
}

function membersOf(group) {
  return getExtensions()
    .filter(ext => group.extensionIds.includes(ext.extensionId))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function renderGroup(group) {
  const members = membersOf(group);
  const on = members.filter(ext => ext.enabled).length;

  const memberNames = members.map(ext => ext.name).join(', ');
  const text = element('div', 'group-text');
  const names = element('span', 'group-members truncate', memberNames || 'No extensions left');
  names.title = memberNames;
  text.append(element('strong', 'truncate', group.name), names);

  const icon = element('span', 'group-icon', group.emoji || DEFAULT_EMOJI);
  icon.setAttribute('aria-hidden', 'true');
  const count = element('span', 'group-count', `${on} of ${members.length} on`);
  count.classList.toggle('is-on', on > 0);

  const title = element('div', 'group-title');
  title.append(icon, text, count);

  const actions = element('div', 'group-actions');
  const addButton = (action, text, className) => {
    const button = element('button', className, text);
    button.type = 'button';
    button.id = `group-${action}-${group.id}`;
    button.dataset.action = action;
    button.dataset.groupId = group.id;
    button.setAttribute('aria-label', `${text} ${group.name}`);
    actions.append(button);
  };
  addButton('on', 'Turn on', 'plain-button');
  addButton('off', 'Turn off', 'plain-button');
  addButton('edit', 'Edit', 'btn-view');
  addButton('delete', 'Delete', 'btn-uninstall');

  const item = element('li', 'group-item');
  item.append(title, actions);
  return item;
}

async function handleListClick(event) {
  const button = event.target.closest('button[data-action]');
  const group = groups.find(({ id }) => id === button?.dataset.groupId);
  if (!group) return;

  switch (button.dataset.action) {
    case 'edit':
      openForm(group);
      break;
    case 'delete':
      // confirm() doesn't work in a popup, so the button asks instead
      if (button.dataset.sure) {
        await deleteGroup(group.id);
        await onChange();
        await showList();
      } else {
        button.dataset.sure = 'true';
        button.textContent = 'Delete group?';
        button.setAttribute('aria-label', `Delete group ${group.name}? Click again to confirm`);
      }
      break;
    default:
      await onSwitch(group, button.dataset.action === 'on');
  }
}

function openForm(group) {
  editing = group;
  byId('groups-title').textContent = group.id ? 'Edit group' : 'Add group';
  byId('groups-view').hidden = true;
  byId('group-form').hidden = false;
  byId('group-error').textContent = '';
  byId('group-name').value = group.name || '';
  byId('group-emoji').textContent = group.emoji || DEFAULT_EMOJI;
  showPicker(false);

  const choices = getExtensions()
    .filter(ext => ext.extensionId !== chrome.runtime.id)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((ext) => {
      const box = element('input', '');
      box.type = 'checkbox';
      box.value = ext.extensionId;
      box.checked = group.extensionIds?.includes(ext.extensionId) === true;
      const label = element('label', '');
      label.append(box, element('span', 'truncate', ext.name));
      return label;
    });
  byId('group-choices').replaceChildren(...choices);
  byId('group-choices').scrollTop = 0;
  byId('group-name').focus();
}

async function submitForm(event) {
  event.preventDefault();
  const name = byId('group-name').value.trim();
  const extensionIds = [...byId('group-choices').querySelectorAll('input:checked')].map(box => box.value);
  const sameName = groups.some(group => group.id !== editing.id && group.name.toLowerCase() === name.toLowerCase());

  let error = '';
  if (!name) error = 'Give the group a name.';
  else if (sameName) error = `You already have a group called "${name}".`;
  else if (extensionIds.length === 0) error = 'Choose at least one extension.';
  byId('group-error').textContent = error;
  if (error) {
    showPicker(false);
    return;
  }

  try {
    await saveGroup({ id: editing.id, name, emoji: byId('group-emoji').textContent, extensionIds });
  } catch (err) {
    console.error('Saving the group failed:', err);
    byId('group-error').textContent = `Couldn't save it: ${err.message}`;
    return;
  }
  await onChange();
  await showList();
}
