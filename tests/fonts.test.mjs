// Which letters a page gets, without asking Google: the answers and files are put where the studio keeps downloaded fonts.
import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import test from 'node:test';

const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-fonts-')); process.env.WEBSITE_STUDIO_HOME = HOME; process.env.WEBSITE_STUDIO_OFFLINE = '1';
const { siteFonts } = await import('../skills/website-studio/scripts/lib/webfonts.mjs'); const { slugify } = await import('../skills/website-studio/scripts/lib/util.mjs');
test.after(() => fs.rmSync(HOME, { recursive: true, force: true }));

const LATIN = 'U+0000-00FF'; const VIET = 'U+0102-0103, U+0110-0111, U+1EA0-1EF9';
function known(spec, subsets) {
  const family = spec.split(':')[0]; const files = path.join(HOME, 'fonts', 'files'); fs.mkdirSync(files, { recursive: true });
  const css = Object.entries(subsets).map(([name, range]) => { const url = `https://fonts.example/${slugify(family)}/${name}.woff2`; fs.writeFileSync(path.join(files, `${slugify(family)}-${name}-${createHash('sha1').update(url).digest('hex').slice(0, 8)}.woff2`), 'not a real font'); return `/* ${name} */\n@font-face {\n  font-family: '${family}';\n  font-style: normal;\n  font-weight: 400 700;\n  src: url(${url}) format('woff2');\n  unicode-range: ${range};\n}`; }).join('\n');
  fs.writeFileSync(path.join(HOME, 'fonts', `${slugify(spec, 90)}.css`), css);
}
known('Tiny Slab:wght@400..700', { latin: LATIN }); known('Tiny Sans:wght@400..700', { latin: LATIN }); known('Be Vietnam Pro:wght@400..700', { latin: LATIN, vietnamese: VIET });
const page = (text) => siteFonts({ fonts: { head: 'Tiny Slab', body: 'Tiny Sans', load: ['Tiny Slab:wght@400..700', 'Tiny Sans:wght@400..700'] }, texts: [text] });

test('one foreign name does not change the letters of the whole page', async () => {
  const f = await page(`Dr. Nguyễn is here on Tuesdays. ${'We mend teeth, and we explain first what we do. '.repeat(20)}`);
  assert.match(f.stacks.head, /^'Tiny Slab', 'Be Vietnam Pro'/); assert.match(f.stacks.body, /^'Tiny Sans', 'Be Vietnam Pro'/); assert.equal(f.main.head.family, 'Tiny Slab');
  assert.deepEqual(f.files.map((x) => x.name.replace(/-\w{8}\.woff2$/, '')).sort(), ['be-vietnam-pro-vietnamese', 'tiny-sans-latin', 'tiny-slab-latin'], 'only the missing letters are added');
});

test('a Vietnamese page is written in one font, never two in one word', async () => {
  const f = await page('Bánh mì ra lò lúc bảy giờ. Tiệm bánh của chúng tôi mở cửa từ thứ Ba đến thứ Bảy.');
  assert.match(f.stacks.head, /^'Be Vietnam Pro', 'Tiny Slab'/); assert.equal(f.main.body.family, 'Be Vietnam Pro');
});
