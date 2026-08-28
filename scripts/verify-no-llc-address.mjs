/**
 * Verify no LLC/DBA/address on public pages (visible content only)
 */
const urls = {
  home: 'https://lawnmastersacademy.com/',
  optin: 'https://lawnmastersacademy.com/optin',
  privacy: 'https://lawnmastersacademy.com/privacy-policy',
  terms: 'https://lawnmastersacademy.com/terms-and-conditions',
  contact: 'https://lawnmastersacademy.com/contact',
  book: 'https://lawnmastersacademy.com/book-a-call',
  shop: 'https://lawnmastersacademy.com/shop',
  cart: 'https://lawnmastersacademy.com/cart',
  products: 'https://lawnmastersacademy.com/products-list',
};

function visible(html) {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ');
}

const results = {};
for (const [name, url] of Object.entries(urls)) {
  const html = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } }).then(r => r.text());
  const text = visible(html);
  const fail = [];
  if (/Small Ideas|DBA Lawn Masters Academy/i.test(text)) fail.push('Small Ideas/DBA');
  if (/1762 N 280|84057/i.test(text)) fail.push('street address');
  results[name] = { url, status: fail.length ? 'FAIL' : 'PASS', fail };
  console.log(`${name}: ${results[name].status}${fail.length ? ' (' + fail.join(', ') + ')' : ''}`);
}

import fs from 'fs';
fs.writeFileSync('/workspace/verification-llc-removal.json', JSON.stringify(results, null, 2));
