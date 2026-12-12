import { expect, test } from 'vitest';

import { isOwnStoragePath } from '../src/services/request-auth.js';

const owner = '6f1c1f3e-8d4a-4b8e-9a51-0c2f7d1e5a10';
const other = '0b7d2c9a-3e5f-4a61-8c7b-2d9e4f6a1b23';

test('a path inside the caller’s own folder is accepted', () => {
  expect(isOwnStoragePath(`${owner}/cover-1.jpg`, owner)).toBe(true);
  expect(isOwnStoragePath(`${owner}/trips/abc/cover.webp`, owner)).toBe(true);
});

test('a path outside the caller’s folder is refused', () => {
  expect(isOwnStoragePath(`${other}/cover.jpg`, owner)).toBe(false);
  expect(isOwnStoragePath(`${owner}cover.jpg`, owner)).toBe(false);
  expect(isOwnStoragePath(owner, owner)).toBe(false);
});

test('a path that climbs out of the caller’s folder is refused', () => {
  expect(isOwnStoragePath(`${owner}/../${other}/cover.jpg`, owner)).toBe(false);
  expect(isOwnStoragePath(`${owner}/./cover.jpg`, owner)).toBe(false);
  expect(isOwnStoragePath(`${owner}/..\\${other}\\cover.jpg`, owner)).toBe(false);
});
