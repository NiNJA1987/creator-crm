const checks = {
  optin: [
    { name: 'HELP language', pattern: /HELP/i },
    { name: 'STOP language', pattern: /STOP/i },
    { name: 'Privacy Policy link (hyphenated)', pattern: /privacy-policy/i },
    { name: 'Terms link (hyphenated)', pattern: /terms-and-conditions/i },
    { name: 'Small Ideas LLC DBA', pattern: /Small Ideas LLC/i },
    { name: 'Message frequency varies', pattern: /frequency varies/i },
    { name: 'Msg data rates', pattern: /data rates may apply/i },
    { name: 'Waitlist/launch messaging (not course delivery)', pattern: /waiting list|launch announcement|not yet launched|academy is not/i },
    { name: 'No course funnel implication', pattern: /course delivery|enrollment funnel|enroll now/i, invert: true },
    { name: 'SMS checkbox optional (not required)', pattern: /aria-required="true".*terms_and_conditions|data-required="true".*terms_and_conditions/, invert: true },
  ],
  privacy: [
    { name: 'SMS / Text Messaging section', pattern: /SMS\s*\/\s*Text Messaging/i },
    { name: 'TCR non-sharing clause', pattern: /No mobile information will not be shared/i },
    { name: 'Small Ideas LLC operator', pattern: /Small Ideas LLC/i },
    { name: 'Aug 2026 last updated', pattern: /Aug.*2026|August.*2026/i },
    { name: 'Copyright 2026', pattern: /©\s*2026|2026 Lawn Masters/i },
    { name: 'Mailing address', pattern: /1762 N 280 W.*Orem.*84057/i },
  ],
  terms: [
    { name: 'SMS Messaging Terms section', pattern: /SMS Messaging Terms/i },
    { name: 'HELP clause', pattern: /HELP/i },
    { name: 'Carrier Liability', pattern: /Carriers are not liable/i },
    { name: 'Age Restriction 18+', pattern: /18 years/i },
    { name: 'No FTFM typo', pattern: /FTFM/, invert: true },
    { name: 'Copyright 2026', pattern: /©\s*2026|2026 Lawn Masters/i },
    { name: 'Email vs SMS consent separation', pattern: /SMS consent is not required|waiting list or submit/i },
    { name: 'Academy not launched disclaimer', pattern: /not yet launched|no course content/i },
  ],
};

const urls = {
  optin: 'https://lawnmastersacademy.com/optin',
  privacy: 'https://lawnmastersacademy.com/privacy-policy',
  terms: 'https://lawnmastersacademy.com/terms-and-conditions',
};

const results = {};

for (const [page, url] of Object.entries(urls)) {
  const resp = await fetch(url);
  const text = await resp.text();
  const failed = [];
  const passed = [];
  for (const c of checks[page]) {
    const m = c.pattern.test(text);
    const ok = c.invert ? !m : m;
    (ok ? passed : failed).push(c.name);
  }
  results[page] = { url, status: failed.length === 0 ? 'PASS' : 'FAIL', passed, failed };
  console.log(`${page.toUpperCase()}: ${results[page].status} (${passed.length}/${checks[page].length} checks)`);
  if (failed.length) console.log(`  Missing: ${failed.join(', ')}`);
}

import fs from 'fs';
fs.writeFileSync('/workspace/verification-results.json', JSON.stringify(results, null, 2));
