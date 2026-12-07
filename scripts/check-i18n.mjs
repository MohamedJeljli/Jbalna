// npm run i18n:check
// Lists every English text the site translates (t pipe, t(), marker(), and the API's error
// messages) and checks that src/app/core/i18n/fr.json and ar.json translate all of them.
// Exits with an error when a translation is missing, so it can run before each commit.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function files(dir, exts) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, exts);
    return exts.some((ext) => name.endsWith(ext)) && !name.endsWith('.spec.ts') ? [path] : [];
  });
}

const QUOTED = /'((?:[^'\\]|\\.)*)'/g;
const unescape = (s) => s.replace(/\\(.)/g, '$1');
const keys = new Map(); // key -> first file using it

function add(key, file) {
  // a letter outside the {placeholders}: '{n} h' counts, '{n}' alone does not
  if (/[A-Za-z]/.test(key.replace(/\{\w+\}/g, '')) && !keys.has(key)) keys.set(key, file);
}

for (const file of files(join(root, 'src/app'), ['.ts', '.html'])) {
  if (file.includes('i18n')) continue;
  const src = readFileSync(file, 'utf8');
  // 'Text' | t
  for (const m of src.matchAll(/'((?:[^'\\]|\\.)*)'\s*\|\s*t\b/g)) add(unescape(m[1]), file);
  // "Text with an apostrophe" | t   (Prettier uses double quotes there)
  for (const m of src.matchAll(/"([^"]*)"\s*\|\s*t\b/g)) add(m[1], file);
  // (a() ? 'One' : b() ? 'Two' : 'Other') | t   -> every quoted text before the pipe on that line
  for (const m of src.matchAll(/^.*\?.*\)\s*\|\s*t\b/gm)) {
    for (const q of m[0].replace(/\|\s*t\b.*$/, '').matchAll(QUOTED)) add(unescape(q[1]), file);
  }
  // t('Text') and t(cond ? 'One' : 'Other', ...) and marker('Text')
  for (const m of src.matchAll(/\b(?:t|marker)\(\s*((?:[^()'"]|'(?:[^'\\]|\\.)*')*?)\s*[,)]/g)) {
    for (const q of m[1].matchAll(QUOTED)) add(unescape(q[1]), file);
  }
}

// Data shown with the t pipe whose values come from the code or the database
for (const word of ['Easy', 'Medium', 'Hard', 'Arabic', 'French', 'English']) add(word, 'data');

// Error messages of the API (apiMessage() translates them)
for (const file of files(join(root, 'server/src'), ['.ts'])) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/HttpError\(\s*\d+,\s*'((?:[^'\\]|\\.)*)'/g))
    add(unescape(m[1]), file);
  for (const m of src.matchAll(/message: '((?:[^'\\]|\\.)*)'/g)) add(unescape(m[1]), file);
}

let missing = 0;
for (const lang of ['fr', 'ar']) {
  const dict = JSON.parse(readFileSync(join(root, `src/app/core/i18n/${lang}.json`), 'utf8'));
  const absent = [...keys.keys()].filter((key) => !(key in dict));
  const unused = Object.keys(dict).filter((key) => !keys.has(key));
  const badParams = Object.entries(dict).filter(([key, value]) => {
    const names = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    return keys.has(key) && names(key) !== names(value);
  });
  for (const key of absent) console.log(`missing in ${lang}: ${JSON.stringify(key)}`);
  for (const key of unused) console.log(`unused in ${lang}: ${JSON.stringify(key)}`);
  for (const [key] of badParams)
    console.log(`placeholders differ in ${lang}: ${JSON.stringify(key)}`);
  missing += absent.length + badParams.length;
}
console.log(`${keys.size} texts, ${missing} problems.`);
if (process.argv.includes('--list')) console.log(JSON.stringify([...keys.keys()], null, 1));
process.exit(missing ? 1 : 0);
