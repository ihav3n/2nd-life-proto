import { studyPath } from '../shared/study-routes.js';

// Preserve the keys used by the separately published A/B builds.
export const storagePrefix = studyPath ? `emsi:${studyPath}:` : '';
const testPrefix = storagePrefix + 'uptou-preview:';

export function isTestFrame() {
  return typeof window !== 'undefined' && window.parent !== window &&
    new URLSearchParams(location.search).get('frame') === '1';
}

export function previewScene() {
  return isTestFrame() ? new URLSearchParams(location.search).get('scene') : null;
}

function progressStorage() {
  return isTestFrame() ? window.sessionStorage : window.localStorage;
}

export function getProgressItem(key) {
  return progressStorage().getItem((isTestFrame() ? testPrefix : storagePrefix) + key);
}

export function setProgressItem(key, value) {
  progressStorage().setItem((isTestFrame() ? testPrefix : storagePrefix) + key, value);
}

export function clearTestProgress() {
  try {
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith(testPrefix)) window.sessionStorage.removeItem(key);
    }
    return true;
  } catch {
    return false;
  }
}
