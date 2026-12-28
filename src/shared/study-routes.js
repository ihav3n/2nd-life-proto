export const studyPaths = { a: '/study/a/', b: '/study/b/' };

export function studyPathFor(pathname) {
  return Object.values(studyPaths).find(path =>
    pathname === path || pathname === path.slice(0, -1) || pathname === path + 'index.html',
  );
}

export const studyPath = studyPathFor(globalThis.location?.pathname);
export const softContour = studyPath === studyPaths.b;
