import { SaveStore } from '@appslab/core';

export interface Photo {
  /** ISO time. */
  at: string;
  /** Days with the kitten so far. */
  day: number;
  /** A JPEG as a data URL. */
  src: string;
}

const PAGES = 12;

/** Photos of the kitten. They have a save of their own: the game saves often, and pictures are heavy. */
export class Album {
  readonly photos: Photo[];
  private readonly store: SaveStore<{ photos: Photo[] }>;

  static async load(): Promise<Album> {
    const store = new SaveStore<{ photos: Photo[] }>('kitten-album', { photos: [] });
    return new Album(store, (await store.load()).photos);
  }

  private constructor(store: SaveStore<{ photos: Photo[] }>, photos: Photo[]) {
    this.store = store;
    this.photos = photos;
  }

  get latest(): Photo | null {
    return this.photos.at(-1) ?? null;
  }

  add(photo: Photo): void {
    this.photos.push(photo);
    this.photos.splice(0, this.photos.length - PAGES);
    void this.store.save({ photos: this.photos });
  }

  remove(photo: Photo): void {
    const at = this.photos.indexOf(photo);
    if (at >= 0) this.photos.splice(at, 1);
    void this.store.save({ photos: this.photos });
  }

  clear(): Promise<void> {
    return this.store.clear();
  }
}
