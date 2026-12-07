// Which banks the new engine (vendor/bank-scrapers) runs, and the ONLY servers it may reach
// for each. Taken from the library's own config (every URL in it is one of these).
// Hapoalim is not here yet: on the new engine it needs an SMS code again whenever its saved
// session expires, while our browser login stays approved for months.
export const NEW_ENGINE_DOMAINS = {
  max: ['max.co.il'],
  visaCal: ['cal-online.co.il'],
  isracard: ['isracard.co.il'],
  amex: ['americanexpress.co.il'],
  leumi: ['bankleumi.co.il', 'leumi.co.il'],
  discount: ['discountbank.co.il', 'telebank.co.il'],
  mercantile: ['mercantile.co.il', 'telebank.co.il'],
  mizrahi: ['mizrahi-tefahot.co.il'],
  beinleumi: ['fibi.co.il'],
  otsarHahayal: ['bankotsar.co.il'],
  massad: ['bankmassad.co.il'],
  pagi: ['pagi.co.il'],
  yahav: ['yahav.co.il'],
};

export const supportsNewEngine = (company) => Object.hasOwn(NEW_ENGINE_DOMAINS, company);

/** host → allowed for this company? (exact domain or a subdomain of it; no IPs, no ports in the name) */
export function hostAllowed(company, host) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!/^[a-z0-9.-]+$/.test(h) || /^[\d.]+$/.test(h)) return false;
  return (NEW_ENGINE_DOMAINS[company] || []).some((d) => h === d || h.endsWith(`.${d}`));
}
