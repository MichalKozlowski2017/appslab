/**
 * Udostępnianie obrazka (systemowy arkusz „Udostępnij”: zapis do zdjęć, wiadomość, mail).
 * Osobny moduł (`@appslab/core/share`), żeby gry bez udostępniania nie potrzebowały wtyczek.
 * W przeglądarce: pobranie pliku.
 */
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './platform.ts';

/**
 * `dataUrl`: obraz „data:image/png;base64,…” albo jpeg; `name`: nazwa pliku z rozszerzeniem; `text`: tekst dołączony
 * do obrazka (wynik jak w Wordle: kratki i link), który da się wkleić także tam, gdzie obrazek nie wejdzie.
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
