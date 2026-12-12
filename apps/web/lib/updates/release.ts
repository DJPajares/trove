import { isSemver } from './version.ts';

export const RELEASE_SCHEMA_VERSION = 1;
export const WEB_APP_ID = 'trove-web';
export const RELEASE_MESSAGE = 'TROVE_GET_RELEASE';

/** Identifies one web build, shared by its pages and its service worker. */
export interface Release {
  schemaVersion: typeof RELEASE_SCHEMA_VERSION;
  appId: typeof WEB_APP_ID;
  buildId: string;
  /** Absent only on releases built before versioning; the field rides schema 1. */
  version?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createRelease(buildId: string, version: string): Release {
  if (!buildId.trim()) throw new Error('Missing web build ID');
  if (!isSemver(version)) throw new Error(`Invalid web version: ${version}`);
  return { schemaVersion: RELEASE_SCHEMA_VERSION, appId: WEB_APP_ID, buildId, version };
}

/** Workers built before the in-app changelog was removed add note fields; they are ignored. */
export function parseRelease(value: unknown): Release | null {
  if (
    !isRecord(value) ||
    value.schemaVersion !== RELEASE_SCHEMA_VERSION ||
    value.appId !== WEB_APP_ID ||
    typeof value.buildId !== 'string' ||
    !value.buildId.trim() ||
    (value.version !== undefined && !isSemver(value.version))
  ) {
    return null;
  }
  return {
    schemaVersion: RELEASE_SCHEMA_VERSION,
    appId: WEB_APP_ID,
    buildId: value.buildId,
    ...(isSemver(value.version) ? { version: value.version } : {}),
  };
}
