import { SaveStore } from '@appslab/core';

export interface Photo {
  /** ISO time. */
  at: string;
  /** Days with the kitten so far. */
  day: number;
  /** A JPEG as a data URL. */
  src: string;
}

interface Pages { photos: Photo[]; painting?: Photo | null }

const PAGES = 12;

/** Photos of the kitten. They have a save of their own: the game saves often, and pictures are heavy. */
export class Album {
  readonly photos: Photo[];
  /** The picture in the living room. */
  painting: Photo | null;
  private readonly store: SaveStore<Pages>;

  static async load(): Promise<Album> {
    const store = new SaveStore<Pages>('kitten-album', { photos: [], painting: null });
    return new Album(store, await store.load());
  }

  private constructor(store: SaveStore<Pages>, { photos, painting }: Pages) {
    this.store = store;
    this.photos = photos;
    this.painting = painting ?? null;
  }

  get latest(): Photo | null {
    return this.photos.at(-1) ?? null;
  }

  add(photo: Photo): void {
    this.photos.push(photo);
    this.photos.splice(0, this.photos.length - PAGES);
    this.save();
  }

  hang(painting: Photo | null): void {
    this.painting = painting;
    this.save();
  }

  private save(): void {
    void this.store.save({ photos: this.photos, painting: this.painting });
  }

  remove(photo: Photo): void {
    const at = this.photos.indexOf(photo);
    if (at >= 0) this.photos.splice(at, 1);
    this.save();
  }

  clear(): Promise<void> {
    return this.store.clear();
  }
}
