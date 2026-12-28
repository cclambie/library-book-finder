// Your Amazon Associates settings. The tag only counts on the marketplace it was issued for.
window.CONFIG = {
  amazonDomain: 'www.amazon.com.au', // or www.amazon.com, www.amazon.co.uk, www.amazon.ca
  amazonTag: '',                  // your tracking ID, e.g. yourname-20
  // Where each library takes purchase requests. A missing title shows yellow for these, red otherwise.
  requests: {
    melbournelib: 'https://librarysearch.melbourne.vic.gov.au/cgi-bin/spydus.exe/MSGTRNGEN/OPAC/FAQ?HOMEPRMS=FAQPARAMS',
  },
  // Display names for known libraries. The list itself starts empty. "spydus:<host>" is a Spydus
  // catalogue, anything else is a Libby short name.
  libraries: {
    melbournelib: 'Melbourne',
    'spydus:librarysearch.melbourne.vic.gov.au': 'Melbourne',
    portphillip: 'Port Phillip',
    'spydus:catalogue.portphillip.vic.gov.au': 'Port Phillip',
    baysidelibrary: 'Bayside',
    'spydus:bayside.spydus.com': 'Bayside',
  },
};
