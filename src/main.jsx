import { isTestFrame } from './preview/preview-environment.js';

const query = new URLSearchParams(location.search);
const hasPointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const desktop = hasPointer && (query.get('desk') === '1' || matchMedia('(min-width: 860px)').matches);
const devPreview = import.meta.env.DEV && query.has('preview');

if (!query.has('frame') && !query.has('plain') && !devPreview && desktop) {
  import('./preview/desktop-preview.js').then(({ mountDesktopPreview }) => mountDesktopPreview());
} else {
  if (isTestFrame()) document.documentElement.dataset.previewFrame = '';
  import('./app/start.jsx').then(({ start }) => start(document.getElementById('root')));
}
