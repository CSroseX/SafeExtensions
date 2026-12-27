export function renderToggle(ext) {
  const container = document.createElement('div');
  container.className = 'toggle-switch-container';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = `toggle-${ext.extensionId}`;
  input.className = 'toggle-switch-input toggle-disable-btn';
  input.dataset.extensionId = ext.extensionId;
  input.checked = ext.enabled === true;
  input.setAttribute('aria-label', `Turn ${ext.name} on or off`);

  const label = document.createElement('label');
  label.className = 'toggle-switch-label';
  label.htmlFor = input.id;

  // Switching ourselves off would close the popup with no way back
  if (ext.extensionId === chrome.runtime.id) {
    input.disabled = true;
    label.title = 'SafeExtensions can\'t turn itself off';
  }

  container.append(input, label);
  return container;
}

export function renderUninstallButton(extensionId) {
  const button = document.createElement('button');
  button.className = 'btn-uninstall uninstall-btn';
  button.dataset.extensionId = extensionId;
  button.type = 'button';
  button.textContent = 'Uninstall';
  return button;
}
