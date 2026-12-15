const testPrefix = 'uptou-preview:';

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
  return progressStorage().getItem(isTestFrame() ? testPrefix + key : key);
}

export function setProgressItem(key, value) {
  progressStorage().setItem(isTestFrame() ? testPrefix + key : key, value);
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
