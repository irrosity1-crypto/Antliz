// Opening the phone's photo picker or camera briefly hides the page. Without
// this, the vault would lock itself every time you tried to send a picture.
let until = 0;

export function suspendAutoLock(ms: number) {
  until = ms > 0 ? Date.now() + ms : 0;
}

export function autoLockSuspended(): boolean {
  return Date.now() < until;
}
