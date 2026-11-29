import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path: string) => readFile(new URL(path, import.meta.url), 'utf8');
const [navbar, features, directoryPage, libraryPage, redactPage] = await Promise.all([
  read('../src/components/navbar.tsx'),
  read('../src/lib/feature-directory.ts'),
  read('../src/app/directory/page.tsx'),
  read('../src/app/library/page.tsx'),
  read('../src/app/tools/redact/page.tsx'),
]);

for (const href of ['/directory', '/library', '/tools/redact']) {
  assert.doesNotMatch(navbar, new RegExp('href=["\\\\x27]' + href.replaceAll('/', '\\\\/')));
  assert.ok(!features.includes("href: '" + href + "'"), href + ' is absent from the feature directory');
}
assert.doesNotMatch(navbar, /دليل الخبراء والمترجمين|المكتبة والأدلة|إخفاء بيانات في صورة/);
for (const page of [directoryPage, libraryPage, redactPage]) {
  assert.match(page, /redirect\('\/features'\)/, 'old direct route redirects to the feature directory');
}
console.log('Removed site sections are absent from navigation and feature directory; legacy routes redirect.');
