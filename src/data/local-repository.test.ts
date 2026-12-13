import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArchiveData } from './types';
import { deletePhoto, putPhoto } from './blobs';
import { localRepository } from './local-repository';

vi.mock('./blobs', () => ({
  deletePhoto: vi.fn().mockResolvedValue(undefined),
  putPhoto: vi.fn().mockResolvedValue(undefined),
  dropDatabase: vi.fn(),
  forgetOwnUrl: vi.fn(),
  getPhoto: vi.fn(),
  loadOwnUrls: vi.fn(),
  rememberOwnUrl: vi.fn(),
}));
const archive = (): ArchiveData => ({
  countries: [
    {
      id: '250',
      name: 'France',
      cities: [
        {
          key: 'paris',
          name: 'Paris',
          lat: 48.86,
          lon: 2.35,
          albums: [
            {
              id: 'a',
              title: 'Paris',
              year: 2026,
              month: 1,
              day: 1,
              time: '12:00',
              photoCount: 1,
              photos: [{ kind: 'own', id: 'original', name: 'photo.jpg' }],
            },
          ],
        },
      ],
    },
  ],
  trips: [],
});
let kept: string;
beforeEach(() => {
  vi.clearAllMocks();
  kept = JSON.stringify(archive());
  vi.stubGlobal('localStorage', {
    getItem: () => kept,
    setItem: (_key: string, value: string) => {
      kept = value;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('local backup restoration', () => {
  it('preserves the current archive and photos if the new graph cannot be saved', async () => {
    const original = kept;
    vi.stubGlobal('localStorage', {
      getItem: () => kept,
      setItem: () => {
        throw new Error('quota');
      },
    });
    await expect(
      localRepository([]).restore(archive(), new Map([['original', new Blob(['new'])]])),
    ).rejects.toThrow();
    expect(kept).toBe(original);
    expect(putPhoto).toHaveBeenCalledOnce();
    expect(putPhoto).not.toHaveBeenCalledWith('original', expect.anything());
    expect(deletePhoto).not.toHaveBeenCalledWith('original');
    expect(deletePhoto).toHaveBeenCalledWith(vi.mocked(putPhoto).mock.calls[0]?.[0]);
  });

  it('commits replacement photos under new ids before cleaning old photos', async () => {
    const source = archive();
    await localRepository([]).restore(source, new Map([['original', new Blob(['new'])]]));
    const saved: ArchiveData = JSON.parse(kept);
    const photo = saved.countries[0]?.cities[0]?.albums[0]?.photos[0];
    expect(photo?.kind === 'own' && photo.id !== 'original').toBe(true);
    expect(deletePhoto).toHaveBeenCalledWith('original');
    expect(source).toEqual(archive());
  });

  it('does not replace the current archive when a required backup photo is missing', async () => {
    const original = kept;
    await expect(localRepository([]).restore(archive(), new Map())).rejects.toThrow('missing');
    expect(kept).toBe(original);
    expect(deletePhoto).not.toHaveBeenCalled();
  });
});
