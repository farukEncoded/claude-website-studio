// A small made-up website of the kind people bring along: fixed width, a table with prices, a cookie bar, an old form.
import fs from 'node:fs';
import path from 'node:path';
import { picture } from './everything.mjs';

const page = (title, body, extra = '') => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${title} | Miller's Garage</title><meta name="description" content="Car repairs in Anytown since 1987.">
<style>body{width:980px;margin:0 auto;font:13px Verdana,sans-serif;color:#777;background:#e8e4da}h1{font-family:Georgia;color:#8a1c1c}nav a{color:#8a1c1c;margin-right:14px}.btn{display:inline-block;background:#8a1c1c;color:#fff;padding:9px 20px}td{border:1px solid #bbb;padding:4px}#cookie-bar{position:fixed;bottom:0;background:#333;color:#fff;width:100%}.hidden{display:none}</style>${extra}</head><body>
<header><a class="logo" href="index.html"><img src="logo.png" alt="Miller's Garage" width="180" height="60"></a><nav><a href="index.html">Home</a> <a href="about-us.html">About us</a> <a href="prices.html">Prices</a> <a href="contact.html">Contact</a></nav></header><main>${body}</main>
<footer><p>Miller's Garage, 8 Station Road, Anytown, CA 90000</p><p>Call <a href="tel:+15550110">+1 555 0110</a> or write to <a href="mailto:garage@example.com">garage@example.com</a></p><p><a href="https://www.facebook.com/example.garage">Facebook</a> <a href="price-list.pdf">Price list (PDF)</a></p><svg width="120" height="40" role="img" aria-label="Map"><a href="contact.html"><text y="24">Find us</text></a></svg></footer>
<div id="cookie-bar">We use cookies to improve your experience. <button>Accept all</button></div></body></html>`;

export function writeOldSite(dir) {
  fs.mkdirSync(dir, { recursive: true }); const put = (f, d) => fs.writeFileSync(path.join(dir, f), d);
  put('logo.png', picture(180, 60, [150, 30, 30])); put('workshop.png', picture(1200, 800, [120, 120, 130])); put('team.png', picture(900, 600, [90, 130, 110])); put('price-list.pdf', '%PDF-1.4 made up');
  put('index.html', page('Home', `<h1>Car repairs without surprises</h1><img src="workshop.png" alt="Our workshop" width="700"><p>We tell you the price before we start. Repairs of all makes, inspections and tyres.</p><a class="btn" href="contact.html">Book a slot</a><h2>Opening hours</h2><p>Monday to Friday 7:30 am - 6 pm</p><p>Saturday 8:00 am - 12:30 pm</p><p>Sunday closed</p><h2>Courtesy car</h2><p>You get a car from us while yours is here, free for the first day.</p>`,
    '<script type="application/ld+json">{"@context":"https://schema.org","@type":"AutoRepair","@id":"#a","name":"Miller\'s Garage","telephone":"+1 555 0110","address":{"@type":"PostalAddress","streetAddress":"8 Station Road","postalCode":"90000","addressLocality":"Anytown"}}</script><script type="application/ld+json">{"@type":"LocalBusiness","name":"Miller\'s Garage","telephone":"+1 555 0110","address":{"streetAddress":"8 Station Road","postalCode":"90000","addressLocality":"Anytown"}}</script>'));
  put('about-us.html', page('About us', '<h1>About us</h1><img src="team.png" alt="Five mechanics in front of the workshop"><p>Founded in 1987 by Ray Miller. Five mechanics work here today.</p><h2>Our apprentices</h2><p>Two young people learn the trade with us every year.</p>'));
  put('prices.html', page('Prices', '<h1>Prices</h1><table><tr><th>Work</th><th>Price</th></tr><tr><td>Oil change</td><td>$59</td></tr><tr><td>Inspection</td><td>$120</td></tr><tr><td>Four tyres changed and balanced</td><td>$79.50</td></tr><tr><td>Brake pads, front</td><td>from $180</td></tr></table><p class="hidden">Students get 10 % off.</p>'));
  put('contact.html', page('Contact', '<h1>Contact</h1><form action="mail.php" method="post"><label>Name <input name="name"></label><label>Phone <input type="tel" name="phone"></label><label>Licence plate <input name="plate"></label><textarea name="message" placeholder="What is wrong with the car?"></textarea><button type="submit">Send</button></form><div><style>.night{color:#a00}</style>Breakdown service <b class="night">at night<style>.x{top:0}</style></b>: +1 555 0187<p>Ring twice.</p></div>'));
  return dir;
}
