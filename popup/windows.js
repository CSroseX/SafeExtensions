// Opens and closes the windows drawn over the popup, and locks what is behind them
const openWindows = []; // The last one is on top

function lockBehind() {
  const top = openWindows.at(-1)?.win;
  [...document.body.children].forEach((child) => {
    child.inert = Boolean(top) && child !== top && child.id !== 'toast';
  });
}

export const isWindowOpen = win => openWindows.some(entry => entry.win === win);

export function openWindow(win, firstFocus) {
  if (isWindowOpen(win)) return;
  openWindows.push({ win, opener: document.activeElement });
  win.classList.add('show');
  lockBehind();
  firstFocus.focus();
}

export function closeWindow(win) {
  const index = openWindows.findIndex(entry => entry.win === win);
  if (index === -1) return;
  const [{ opener }] = openWindows.splice(index, 1);
  win.classList.remove('show');
  lockBehind();

  // Gives the focus back to what opened the window
  const target = opener?.isConnected ? opener : document.getElementById(opener?.id);
  target?.focus({ preventScroll: true });
}
