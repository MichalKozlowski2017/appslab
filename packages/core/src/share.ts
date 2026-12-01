/**
 * Udostępnianie obrazka (systemowy arkusz „Udostępnij”: zapis do zdjęć, wiadomość, mail).
 * Osobny moduł (`@appslab/core/share`), żeby gry bez udostępniania nie potrzebowały wtyczek.
 * W przeglądarce: pobranie pliku.
 */
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './platform.ts';

/**
 * `dataUrl`: a "data:image/png;base64,..." or jpeg image; `name`: file name with its extension; `text`: text sent
 * with the image (a result like the Wordle squares and a link), which pastes where an image does not go.
 */
export async function shareImage(dataUrl: string, name: string, title = '', text?: string): Promise<boolean> {
  try {
    if (isNative()) {
      const data = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const file = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
      await Share.share({ title, files: [file.uri], ...(text ? { text } : {}) });
      return true;
    }
    if (text) void navigator.clipboard?.writeText(text).catch(() => undefined);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = name;
    a.click();
    return true;
  } catch {
    // Anulowane przez użytkownika albo brak wtyczki.
    return false;
  }
}
