export const SITE = {
  name: 'irARM',
  legal: 'irARM LTD',
  url: 'https://irarm.com',
  email: 'sales@irarm.com',
  phone: '602-284-8038',
  tel: 'tel:+16022848038',
  phoneLabel: 'General Manager',
  address: '7g Rozova Dolina Blvd, Kazanlak 6100, Bulgaria',
  maps: 'https://www.google.com/maps/search/?api=1&query=7g+Rozova+Dolina+Blvd%2C+Kazanlak+6100%2C+Bulgaria',
  hours: 'We’re open Monday – Friday, 8 a.m. – 7:30 p.m. EST',
  erglon: 'https://erglon.com/',
  year: __BUILD_YEAR__,
  socials: [
    ['Facebook', 'https://www.facebook.com/irarmltd'],
    ['X', 'https://twitter.com/irARM_'],
    ['LinkedIn', 'https://www.linkedin.com/company/irarm'],
    ['Instagram', 'https://www.instagram.com/arm.infrared'],
    ['Pinterest', 'https://www.pinterest.com/irarmltd'],
  ],
} as const;

export const LINES = [
  { slug: 'hawk-thermal-scope-line', name: 'Hawk Thermal Scope Line', short: 'Rifle scopes, 320 and 640', model: 'hawk', variant: '50' },
  { slug: 'mini-thermal-scope', name: 'Mini Thermal Scope Line', short: 'Monoculars, clip-ons and fusion', model: 'mini', variant: '19' },
  { slug: 'night-vision-scope', name: 'Night Vision Scope Line', short: 'The PVS-14 monocular', model: 'pvs14', variant: '19' },
  { slug: 'components-oem', name: 'Components and OEM', short: 'Cores and rangefinders', model: null, variant: '' },
] as const;

export const NAV = [
  ['Latest News', '/latest-news/'],
  ['About', '/about-us/'],
  ['Support', '/support/'],
  ['Contact', '/contact/'],
] as const;

export const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'irARM',
  legalName: SITE.legal,
  url: `${SITE.url}/`,
  logo: `${SITE.url}/icons/logo.png`,
  email: SITE.email,
  telephone: '+1-602-284-8038',
  address: { '@type': 'PostalAddress', streetAddress: '7g Rozova Dolina Blvd', addressLocality: 'Kazanlak', postalCode: '6100', addressCountry: 'BG' },
  sameAs: SITE.socials.map((s) => s[1]),
  parentOrganization: { '@type': 'Organization', name: 'Erglon', url: SITE.erglon },
};
