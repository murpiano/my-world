import { readJSON, writeJSON } from '@/lib/storage';
import {
  deletePhoto,
  dropDatabase,
  forgetOwnUrl,
  getPhoto,
  loadOwnUrls,
  putPhoto,
  rememberOwnUrl,
} from './blobs';
import { buildDemo } from './demo';
import { freshId } from './edits';
import { cleanArchive } from './repository';
import type { Repository } from './repository';
import type { ArchiveData, Credit, PhotoRef } from './types';

const KEY = 'archive';

const photoRefs = (data: ArchiveData): PhotoRef[] =>
  data.countries
    .flatMap((country) => country.cities)
    .flatMap((city) => city.albums)
    .flatMap((album) => album.photos);

/** The owner: the graph in localStorage, the photo files in IndexedDB. */
export const localRepository = (credits: Credit[]): Repository => ({
  editable: true,
  async load() {
    // the first login starts from a copy of the demo, so there is something to explore
    const data = cleanArchive(readJSON<unknown>(KEY, null)) ?? buildDemo(credits);
    await loadOwnUrls(data);
    return data;
  },
  save(data) {
    // the caller tells the owner: an edit that was not kept must not look as if it was
    if (!writeJSON(KEY, data)) throw new Error('the archive could not be kept');
  },
  async addPhoto(blob, name) {
    const id = freshId('p');
    await putPhoto(id, blob);
    rememberOwnUrl(id, URL.createObjectURL(blob));
    return { kind: 'own', id, name };
  },
  async dropPhotos(refs: PhotoRef[]) {
    for (const ref of refs) {
      if (ref.kind !== 'own') continue;
      forgetOwnUrl(ref.id);
      try {
        await deletePhoto(ref.id);
      } catch {
        // the file is already gone; the archive no longer points at it either
      }
    }
  },
  readPhoto: getPhoto,
  async restore(data, photos) {
    const previous = cleanArchive(readJSON<unknown>(KEY, null));
    const next = structuredClone(data);
    const remapped = new Map<string, string>();
    const staged: string[] = [];
    try {
      for (const ref of photoRefs(next)) {
        if (ref.kind !== 'own') continue;
        let id = remapped.get(ref.id);
        if (!id) {
          const blob = photos.get(ref.id);
          if (!blob) throw new Error('a backup photo is missing');
          id = freshId('p');
          staged.push(id);
          await putPhoto(id, blob);
          remapped.set(ref.id, id);
        }
        ref.id = id;
      }
      if (!writeJSON(KEY, next)) throw new Error('the archive could not be kept');
    } catch (error) {
      await Promise.all(staged.map((id) => deletePhoto(id).catch(() => undefined)));
      throw error;
    }
    // Cleanup after the commit is best-effort; the old graph survives every earlier failure.
    if (previous) {
      await Promise.all(
        photoRefs(previous)
          .filter((ref) => ref.kind === 'own')
          .map((ref) => {
            forgetOwnUrl(ref.id);
            return deletePhoto(ref.id).catch(() => undefined);
          }),
      );
    }
  },
  async clear() {
    if (!writeJSON(KEY, null)) throw new Error('the archive could not be cleared');
    await dropDatabase();
  },
});
