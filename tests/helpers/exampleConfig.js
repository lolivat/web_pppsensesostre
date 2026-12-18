// Test helper: a copy of the Placeholder_Config where every placeholder value is replaced by an
// example value, so the tests can check the markup of links and rows that the real config hides
// while its values are still placeholders (owner decision D5).

export function withExampleValues(config) {
  const copy = structuredClone(config);
  copy.tiktok.url = 'https://www.tiktok.com/@ejemplo';
  copy.forms.foster = 'https://forms.gle/ejemploAcogida';
  const merch = copy.helpBlocks.find((block) => block.type === 'merch');
  if (merch) {
    for (const link of merch.links) link.url = `https://example.org/merch-${link.label.toLowerCase().replace(/\s+/g, '-')}`;
  }
  copy.donations.bizum.url = 'https://example.org/bizum';
  copy.donations.bizum.identifier = '00000';
  copy.donations.bank.iban = 'ES91 2100 0418 4502 0005 1332';
  copy.donations.bank.beneficiary = 'Asociación de ejemplo';
  return copy;
}
