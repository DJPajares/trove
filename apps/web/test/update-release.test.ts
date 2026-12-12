import { afterEach, describe, expect, test, vi } from 'vitest';

import { createRelease, parseRelease } from '../lib/updates/release.ts';
import { checkVersions, type VersionCheckInput } from '../lib/updates/version-check.ts';
import { compareSemver, isSemver } from '../lib/updates/version.ts';
import { requestWorkerRelease } from '../lib/updates/worker.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('release identity', () => {
  test('orders versions numerically', () => {
    expect(compareSemver('1.10.0', '1.9.9')).toBe(1);
    expect(compareSemver('2.0.0', '2.0.0')).toBe(0);
    expect(compareSemver('0.9.0', '1.0.0')).toBe(-1);
    expect(isSemver('1.0.0-beta')).toBe(false);
    expect(isSemver('01.0.0')).toBe(false);
  });

  test('rejects incompatible worker metadata', () => {
    const valid = createRelease('build-a', '1.0.0');
    expect(parseRelease(valid)).toEqual(valid);
    for (const invalid of [
      null,
      { ...valid, appId: 'another-app' },
      { ...valid, schemaVersion: 2 },
      { ...valid, buildId: ' ' },
      { ...valid, version: 'next' },
    ])
      expect(parseRelease(invalid)).toBeNull();
    expect(() => createRelease('', '1.0.0')).toThrow(/build ID/);
    expect(() => createRelease('build-a', 'next')).toThrow(/web version/);
  });

  test('workers built with the old changelog still identify their release', () => {
    expect(
      parseRelease({
        schemaVersion: 1,
        appId: 'trove-web',
        buildId: 'old-build',
        version: '1.55.3',
        entryIds: ['days'],
        entries: [],
      }),
    ).toEqual(createRelease('old-build', '1.55.3'));
    expect(parseRelease({ schemaVersion: 1, appId: 'trove-web', buildId: 'unversioned' })).toEqual({
      schemaVersion: 1,
      appId: 'trove-web',
      buildId: 'unversioned',
    });
  });
});

describe('PR version bumps', () => {
  const input = (overrides: Partial<VersionCheckInput> = {}): VersionCheckInput => ({
    changedFiles: [],
    versions: { web: { base: '1.0.0', head: '1.0.0' }, api: { base: '1.0.0', head: '1.0.0' } },
    ...overrides,
  });
  const bumped = { base: '1.0.0', head: '1.0.1' };

  test('every deployed change bumps the app that ships it', () => {
    expect(() => checkVersions(input({ changedFiles: ['apps/web/app/page.tsx'] }))).toThrow(
      /bump apps\/web/,
    );
    expect(() =>
      checkVersions(
        input({
          changedFiles: ['apps/web/app/page.tsx'],
          versions: { web: bumped, api: { base: '1.0.0', head: '1.0.0' } },
        }),
      ),
    ).not.toThrow();
    expect(() =>
      checkVersions(input({ changedFiles: ['packages/db/prisma/schema.prisma'] })),
    ).toThrow(/bump apps\/api/);
    // Shared contracts deploy with both apps.
    expect(() =>
      checkVersions(
        input({
          changedFiles: ['packages/types/src/health.ts'],
          versions: { web: bumped, api: { base: '1.0.0', head: '1.0.0' } },
        }),
      ),
    ).toThrow(/bump apps\/api/);
  });

  test('tests, docs and tooling outside the apps need no bump', () => {
    expect(() =>
      checkVersions(
        input({
          changedFiles: [
            'apps/web/test/update-release.test.ts',
            'apps/api/src/services/health.test.ts',
            'apps/web/README.md',
            'AGENTS.md',
            'scripts/check-versions.mjs',
          ],
        }),
      ),
    ).not.toThrow();
  });

  test('versions never go backwards and stay well formed', () => {
    expect(() =>
      checkVersions(input({ versions: { web: { base: '1.2.0', head: '1.1.9' }, api: bumped } })),
    ).toThrow(/must not go back/);
    expect(() =>
      checkVersions(input({ versions: { web: { base: '1.0.0', head: 'next' }, api: bumped } })),
    ).toThrow(/major.minor.patch/);
  });
});

describe('worker metadata protocol', () => {
  test('unavailable message channels keep the generic update usable', async () => {
    vi.stubGlobal(
      'MessageChannel',
      class {
        constructor() {
          throw new Error('unavailable');
        }
      },
    );
    expect(
      await requestWorkerRelease({ postMessage: vi.fn() } as unknown as ServiceWorker),
    ).toBeNull();
  });

  test('requests the exact supplied worker and validates its reply', async () => {
    const release = createRelease('waiting-build', '1.0.0');
    const postMessage = vi.fn((_message, ports: MessagePort[]) => ports[0]?.postMessage(release));
    expect(await requestWorkerRelease({ postMessage } as unknown as ServiceWorker)).toEqual(
      release,
    );
    expect(postMessage.mock.calls[0]?.[0]).toEqual({ type: 'TROVE_GET_RELEASE' });
    const invalid = {
      postMessage: (_message: unknown, ports: MessagePort[]) =>
        ports[0]?.postMessage({ buildId: 'wrong' }),
    };
    expect(await requestWorkerRelease(invalid as unknown as ServiceWorker)).toBeNull();
  });

  test('legacy workers time out, and posting failures remain nonfatal', async () => {
    vi.useFakeTimers();
    const response = requestWorkerRelease({ postMessage: vi.fn() } as unknown as ServiceWorker);
    await vi.advanceTimersByTimeAsync(3000);
    expect(await response).toBeNull();
    expect(
      await requestWorkerRelease({
        postMessage() {
          throw new Error('redundant');
        },
      } as unknown as ServiceWorker),
    ).toBeNull();
  });
});
