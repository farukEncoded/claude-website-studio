// Measures how wide the fonts of every look are compared with a font every device has, and writes it into presets/looks.json
// ("standIn"). Run it after changing the fonts of a look: node tools/stand-ins.mjs   (needs a browser and the internet)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const skill = path.join(root, 'skills', 'website-studio'); const lib = (f) => import(pathToFileURL(path.join(skill, 'scripts', 'lib', f)).href);
const { allLooks, lookCss } = await lib('looks.mjs'); const { siteFonts } = await lib('webfonts.mjs'); const { headingStyle, measure } = await lib('standins.mjs'); const file = path.join(skill, 'presets', 'looks.json'); let text = fs.readFileSync(file, 'utf8');
const wanted = []; for (const [id, look] of Object.entries(allLooks())) {
  const style = headingStyle(lookCss(id)); const f = await siteFonts({ fonts: look.fonts, kind: look.kind, texts: ['ABC abc'], heading: style }); if (f.missing.length) throw new Error(`${id}: ${f.missing[0].family} could not be loaded`);
  wanted.push({ id, role: 'head', kind: look.kind, ...style, ...f.main.head }, { id, role: 'body', kind: 'sans', weight: 400, stretch: '100%', upper: false, ...f.main.body });
}
const made = await measure(wanted); const by = {}; wanted.forEach((w, i) => { (by[w.id] ||= {})[w.role] = made[i]; });
for (const [id, v] of Object.entries(by)) {
  const at = text.indexOf(`"${id}": {`); const next = text.slice(at).search(/\n {4}\},?\n/) + at; let part = text.slice(at, next); const line = `"standIn": { "head": { "from": "${v.head.from}", "size": ${v.head.size} }, "body": { "from": "${v.body.from}", "size": ${v.body.size} } },`;
  part = /"standIn":/.test(part) ? part.replace(/"standIn": .*$/m, line) : part.replace(/^(\s*)("fonts": .*)$/m, (_, pad, x) => `${pad}${x}\n${pad}${line}`); text = text.slice(0, at) + part + text.slice(next); console.log(id.padEnd(10), JSON.stringify(v));
}
JSON.parse(text); fs.writeFileSync(file, text);
