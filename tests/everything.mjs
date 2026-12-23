// A made-up website that uses every kind of section, in English and Arabic: the layout check runs on it in every look.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** A small PNG with a soft gradient, so tests need no photo files. */
export function picture(width, height, [r, g, b]) {
  const raw = Buffer.alloc((width * 3 + 1) * height); let p = 0;
  for (let y = 0; y < height; y++) { raw[p++] = 0; for (let x = 0; x < width; x++) { const k = 0.55 + 0.45 * Math.sin((x / width) * 3 + (y / height) * 2); raw[p++] = r * k; raw[p++] = g * k; raw[p++] = b * k; } }
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }); const crc = (d) => { let c = 0xffffffff; for (const x of d) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const t = Buffer.concat([Buffer.from(type), data]); const n = Buffer.alloc(4); n.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(t)); return Buffer.concat([n, t, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export const PICTURES = { 'wide.png': [1600, 900, [210, 130, 70]], 'tall.png': [900, 1200, [70, 130, 190]], 'square.png': [1000, 1000, [120, 160, 90]], 'house.png': [1200, 800, [190, 90, 110]], 'sea.png': [1500, 1000, [60, 150, 170]], 'face.png': [400, 400, [200, 170, 140]] };

export function everything(photos = {}) {
  const p = (k) => photos[k] || k;
  return {
    name: 'Harbour House', type: 'stay', lang: 'en', languages: ['ar'], sample: true, look: { style: 'ledger' }, notice: { text: 'Closed from 7 to 20 January. [See the dates](contact)' },
    contact: { phone: '+1 555 0142', whatsapp: '+1 555 0143', email: 'hello@example.com', address: '14 Harbour Street\nAnytown, CA 90000', hours: [{ days: 'mon-fri', open: '7:30', close: '11' }, { days: 'mon-fri', open: '14', close: '19:30' }, { days: 'sat, sun', open: '8', close: '12' }, { days: 'tue', closed: true }], hoursNote: 'On holidays we open at nine.', social: { instagram: 'https://www.instagram.com/example', youtube: 'https://www.youtube.com/@example' } },
    nav: { button: { text: 'Ask for dates', to: '#contact' }, bar: true },
    footer: { text: 'A small house with nine rooms, two minutes from the ferry.', small: 'All rights reserved', links: [{ text: 'House rules', to: 'rules' }] },
    photos: { [p('wide.png')]: { alt: 'The house seen from the quay', credit: '[The quay](https://example.org/quay) by A. Person, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)' }, [p('tall.png')]: { alt: 'Stairs with morning light' }, [p('square.png')]: { alt: 'Breakfast table with fruit' }, [p('house.png')]: { alt: 'The garden gate' }, [p('sea.png')]: { alt: 'View over the bay', focus: '50% 40%' }, [p('face.png')]: { alt: 'Portrait of the host' } },
    pages: [
      { slug: 'index', title: 'Harbour House: rooms by the sea', nav: 'House', description: 'Nine rooms by the harbour, breakfast with bread from next door, and the ferry two minutes away.', sections: [
        { kind: 'hero', label: 'Guest house by the ferry', title: 'Wake up to the sound of the harbour', text: 'Nine rooms above the old rope store. Breakfast until eleven, the ferry two minutes away.', photo: p('wide.png'), button: { text: 'Ask for dates', to: '#contact' }, button2: { text: 'See the rooms', to: '#rooms' }, note: 'Children under six stay free.' },
        { kind: 'features', nav: 'Included', label: 'Every stay', title: 'What is included', text: 'No extras at the end: this is part of every booking.', items: [{ title: 'Breakfast until eleven', text: 'Bread from the bakery next door, eggs as you like them, fruit from the market.' }, { title: 'Bicycles', text: 'Six of them in the yard. Take one and bring it back in the evening.' }, { title: 'A quiet room', text: 'Thick walls and windows to the garden.', to: 'rules', more: 'House rules' }, { title: 'Late arrival', text: 'The key waits in the box by the door, with a code only you know.' }] },
        { kind: 'cards', id: 'rooms', nav: 'Rooms', title: 'Rooms', text: 'All with their own bathroom.', items: [{ title: 'Quay room', text: 'Two windows to the harbour, bed 160 cm.', photo: p('house.png'), price: 'from $120', meta: 'Sleeps two', to: 'rules' }, { title: 'Garden room', text: 'Ground floor, terrace, good for families.', photo: p('square.png'), price: 'from $140', meta: 'Sleeps four' }, { title: 'Tower room', text: 'Forty-two steps up, and worth every one of them.', photo: p('sea.png'), price: 'from $160', meta: 'Sleeps two' }] },
        { kind: 'story', title: 'A rope store until 1962', text: 'Ropes for half the fleet were made here. We kept the beams, the hooks and the wide doors.\n\nSince then the house has had **three owners** and one cat at a time.', photo: p('tall.png'), caption: 'The stairs to the tower room', button: { text: 'Write to us', to: 'email' } },
        { kind: 'stats', title: 'The house in numbers', items: [{ value: '9', text: 'rooms' }, { value: '42', text: 'steps to the tower' }, { value: '2 min', text: 'to the ferry', source: 'https://example.org/ferry', sourceName: 'Ferry map' }] },
        { kind: 'gallery', title: 'Around the house', photos: [p('sea.png'), { photo: p('tall.png'), text: 'Morning light on the stairs' }, p('square.png'), p('house.png'), p('wide.png')] },
        { kind: 'quote', text: 'We came for one night and stayed for four. The bread alone would have been a reason.', by: 'A made-up guest', role: 'Sample text for the layout check', photo: p('face.png') },
        { kind: 'steps', title: 'How booking goes', items: [{ title: 'Ask', text: 'Tell us the dates and how many you are.' }, { title: 'Confirm', text: 'We answer the same day with the free rooms.' }, { title: 'Arrive', text: 'Pay here, by card or cash.' }] },
        { kind: 'faq', title: 'Good to know', items: [{ q: 'Can we bring a dog?', a: 'Yes, in the garden rooms. It costs $10 a night for cleaning.' }, { q: 'Where can we park?', a: 'In the yard behind the house. Please tell us the size of the car, because the gate is narrow.\n\nLarger vans park at the ferry.' }, { q: 'Until when can we cancel?', a: 'Up to seven days before arrival, without cost.' }] },
        { kind: 'visit', title: 'How to find us', photo: p('house.png') },
        { kind: 'cta', title: 'Which week suits you?', text: 'We answer the same day.', button: { text: 'Send a message', to: 'whatsapp' }, button2: { text: 'Call us', to: 'phone' } },
      ] },
      { slug: 'offers', title: 'Prices, food and dates', nav: 'Prices', description: 'Room prices by season, the breakfast menu, and what happens in the house this spring.', sections: [
        { kind: 'hero', layout: 'type', title: 'Prices without small print', text: 'Per room and night, breakfast included.' },
        { kind: 'plans', title: 'By season', items: [{ title: 'Winter', price: '$95', per: 'per night', text: 'November to March', points: ['Fire in the lounge', 'Late breakfast'], button: { text: 'Ask for dates', to: 'contact' } }, { title: 'Spring', price: '$120', per: 'per night', text: 'April to June', points: ['Bicycles included', 'Garden open', 'Boat trips on Sundays'], featured: true, tag: 'Most asked for', button: { text: 'Ask for dates', to: 'contact' } }, { title: 'Summer', price: '$160', per: 'per night', text: 'July to October', points: ['At least two nights', 'Terrace until late'], button: { text: 'Ask for dates', to: 'contact' } }], note: 'City tax of $2 per person is not included.' },
        { kind: 'menu', title: 'Breakfast and evenings', groups: [{ title: 'Breakfast', items: [{ name: 'Eggs from the farm', price: '$6', text: 'Fried, boiled or scrambled with chives' }, { name: 'Porridge with stewed plums', price: '$5', tags: ['vegan'] }, { name: 'Rolls, butter and three kinds of jam', price: '$4.50' }] }, { title: 'Evenings', text: 'Thursday to Saturday', items: [{ name: 'Fish of the day with potatoes and lemon butter', price: '$18' }, { name: 'Bean stew', price: '$12', tags: ['vegan', 'no gluten'] }] }], note: 'Tell us about allergies when you book.' },
        { kind: 'schedule', title: 'This spring', days: [{ title: 'Saturday 11 April', items: [{ time: '9:00', title: 'Market breakfast', place: 'Yard' }, { time: '19:30', title: 'Songs from the harbour', who: 'The Ropewalk Choir', text: 'Free entry, a hat goes round.' }] }, { title: 'Sunday 12 April', items: [{ time: '10:00 – 12:00', title: 'Boat trip around the island', place: 'Pier 3' }] }] },
        { kind: 'table', title: 'What fits where', columns: ['Room', 'Bed', 'Floor', 'Extra bed'], rows: [['Quay room', '160 cm', 'First', 'No'], ['Garden room', '180 cm and bunk bed', 'Ground', 'Yes, two'], ['Tower room', '140 cm', 'Third', 'No']], note: 'Cots are free.' },
        { kind: 'video', title: 'A walk through the house', url: 'https://www.youtube.com/watch?v=example', poster: p('sea.png') },
        { kind: 'logos', title: 'Friends of the house', items: [{ name: 'Harbour Bakery' }, { name: 'Ferry Lines' }, { name: 'Ropewalk Choir' }, { name: 'Bay Cycles' }] },
      ] },
      { slug: 'rules', title: 'House rules and people', nav: 'People', description: 'Who looks after you, the few rules of the house, and how to connect to the wireless network.', sections: [
        { kind: 'people', title: 'Who looks after you', items: [{ name: 'Mara Quill', role: 'Host', text: 'Knows every ferry captain by name.', photo: p('face.png') }, { name: 'Jon Ferrow', role: 'Kitchen', text: 'Bakes on Fridays.', photo: p('square.png') }, { name: 'Ada Lind', role: 'Garden and bicycles', photo: p('house.png') }] },
        { kind: 'text', title: 'House rules', text: '## Quiet hours\n\nFrom ten in the evening to seven in the morning. The walls are thick, but the yard echoes.\n\n## Kitchen\n\n- Tea and coffee are free at any time\n- Please wash what you use\n- The large knife is **very** sharp\n\n1. Close the gate\n2. Lock the bicycle\n\n> The cat has eaten already, whatever it says.' },
        { kind: 'code', title: 'Wireless network', items: [{ title: 'Name and password', text: 'Works in every room:', code: 'network: harbour-house\npassword: ask-at-the-desk' }] },
        { kind: 'links', title: 'Around here', items: [{ title: 'Ferry times', to: 'https://example.org/ferry', text: 'Every hour until ten' }, { title: 'WhatsApp', to: 'whatsapp' }, { title: 'Prices', to: 'offers' }] },
        { kind: 'custom', file: 'own.html' },
        { kind: 'contact', nav: 'Contact', title: 'Ask for your dates', text: 'Write what you need; the form opens WhatsApp with everything filled in.', form: { fields: ['name', { name: 'from', type: 'date', label: 'From' }, { name: 'to', type: 'date', label: 'To' }, 'people', { name: 'room', label: 'Room', options: ['Quay room', 'Garden room', 'Tower room'] }, 'message'] } },
      ] },
      { slug: 'contact', title: 'Contact', description: 'Phone, WhatsApp, email and the way to the house, with opening hours of the front desk.', sections: [{ kind: 'contact', title: 'Write or call', form: { via: 'email', fields: ['name', 'email', 'message'] } }] },
    ],
  };
}

export function writeEverything(dir, { look = 'ledger', languages = ['ar'], photos = null, accent = null } = {}) {
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true }); const names = {};
  if (photos) for (const [k, f] of Object.entries(photos)) { names[k] = path.basename(f); fs.copyFileSync(f, path.join(dir, 'photos', names[k])); } else for (const [k, a] of Object.entries(PICTURES)) fs.writeFileSync(path.join(dir, 'photos', k), picture(...a));
  fs.mkdirSync(path.join(dir, 'custom'), { recursive: true }); fs.writeFileSync(path.join(dir, 'custom', 'own.html'), `<div class="in"><div class="hd"><h2 class="h2" style="--w:8;--k:1">Own part</h2></div><p>HTML written for this site only.</p><img alt="The house seen from the quay" src="photos/${names['wide.png'] || 'wide.png'}" sizes="(min-width: 900px) 50vw, 100vw" width="10" loading="lazy"></div>\n`);
  const site = everything(names); site.look = { style: look, ...(accent ? { accent } : {}) }; site.languages = languages; if (!languages.length) delete site.languages; fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify(site, null, 2)); return dir;
}

const ARABIC = ['في', 'من', 'على', 'بيت', 'بحر', 'غرفة', 'صباح', 'حديقة', 'الميناء', 'المدينة', 'الإفطار', 'مفتوح', 'العائلات', 'الاستقبال', 'المفروشات'];
/** Arabic-looking words of about the same length: enough to check the layout from right to left. */
export const pseudoArabic = (text) => { let n = 0; return text.split(/(\[[^\]]+\]\([^)]+\)|\*\*|[\s]+)/).map((w) => { const link = w.match(/^\[([^\]]+)\](\([^)]+\))$/); if (link) return `[${pseudoArabic(link[1])}]${link[2]}`; return /\p{L}{2,}/u.test(w) && !/^\(/.test(w) ? ARABIC.filter((x) => Math.abs(x.length - Math.min(9, w.length)) < 3)[n++ % 3] || ARABIC[n++ % ARABIC.length] : w; }).join(''); };
