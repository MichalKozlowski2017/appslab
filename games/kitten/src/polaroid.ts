import { element } from './hud.ts';
import type { Photo } from './album.ts';
import { tx } from './locales/index.ts';

let open: HTMLElement | null = null;

/** A photo to look at, and to send where the phone can do it. */
export function showPhoto(photo: Photo, name: string, remove: () => void): void {
  open?.remove();
  const picture = element('img', '');
  Object.assign(picture, { src: photo.src, alt: name, draggable: false });
  const card = element('div', 'polaroid', picture, element('b', '', name), element('small', '', caption(photo)));
  const veil = element('div', 'gallery', card);
  const buttons = element('div', 'row');
  const close = element('button', '', tx.done);
  const shut = () => {
    veil.remove();
    open = null;
  };
  close.addEventListener('click', shut);
  const file = new File([bytes(photo.src)], `${name}.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    const send = element('button', 'plain', tx.send);
    // Closing the share sheet without sending is not an error.
    send.addEventListener('click', () => void navigator.share({ files: [file] }).catch(() => undefined));
    buttons.append(send);
  }
  const bin = element('button', 'plain', tx.remove);
  // A lost photo does not come back: the first tap only asks.
  bin.addEventListener('click', () => {
    if (bin.textContent !== tx.sure) {
      bin.textContent = tx.sure;
      return;
    }
    remove();
    shut();
  });
  buttons.prepend(bin);
  buttons.append(close);
  veil.append(buttons);
  veil.addEventListener('click', (e) => {
    if (e.target === veil) shut();
  });
  open = veil;
  document.body.append(veil);
}

export const photoOpen = (): boolean => open !== null;

export function hidePhoto(): void {
  open?.remove();
  open = null;
}

/** The camera has gone off. */
export function flash(): void {
  const light = element('div', 'flash');
  light.addEventListener('animationend', () => light.remove());
  document.body.append(light);
}

const caption = ({ at, day }: Photo): string => `${new Date(at).toLocaleDateString(tx.language, { day: 'numeric', month: 'long' })} · ${tx.dayNumber(day)}`;

function bytes(src: string): Uint8Array<ArrayBuffer> {
  const text = atob(src.slice(src.indexOf(',') + 1));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}
