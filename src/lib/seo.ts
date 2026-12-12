export const SITE_URL = 'https://bouncebackacademy.vercel.app';
export const SITE_NAME = 'Bounce Back Academy';

export interface SitelinkItem {
  name: string;
  path: string;
  description: string;
}

/**
 * Primary top-level destinations surfaced to search engines (Google & Bing)
 * via SiteNavigationElement, WebPage/ItemList, and internal linking.
 */
export const PRIMARY_SITELINKS: SitelinkItem[] = [
  {
    name: 'Study Notes',
    path: '/notes',
    description: 'Free chapter-wise NBSE study notes for Classes 8 to 12, CUET, JEE & NEET.',
  },
  {
    name: 'Question Papers',
    path: '/papers',
    description: 'NBSE previous year question papers and model papers from 2016 onwards.',
  },
  {
    name: 'Video Lectures',
    path: '/videos',
    description: 'Subject-wise video lectures and concept lessons for Classes 8 to 12, JEE & NEET.',
  },
  {
    name: 'Courses',
    path: '/courses',
    description: 'Browse Class 8 to 12, CUET, JEE, NEET, and Practical Skills learning hubs.',
  },
  {
    name: 'AI Tutor',
    path: '/ai-tutor',
    description: 'Free 24/7 AI doubt solver with step-by-step solutions for NBSE, JEE & NEET.',
  },
  {
    name: 'Practice Quizzes',
    path: '/quiz',
    description: 'Interactive chapter-wise MCQ quizzes and timed mock tests with instant scoring.',
  },
  {
    name: 'Study Library',
    path: '/library',
    description: 'Universal search across all NBSE notes, question papers, videos, and quizzes.',
  },
  {
    name: 'Premium Store',
    path: '/premium',
    description: 'Curated handwritten notes, solved past board papers, and structured courses.',
  },
];

export const DEFAULT_COURSE_HUBS: string[] = [
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'JEE',
  'NEET',
  'CUET',
  'Skills',
];

export function absoluteUrl(path: string): string {
  if (!path || path === '/') return `${SITE_URL}/`;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

/**
 * Safely serialize JSON-LD per Next.js XSS prevention recommendations.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function buildSiteGraphJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ['Bounce Back', 'BBA', 'Bounce Back Academy NBSE'],
      url: `${SITE_URL}/`,
      inLanguage: 'en-IN',
      publisher: {
        '@id': `${SITE_URL}/#organization`,
      },
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/library?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: ['Bounce Back', 'BBA'],
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/logo.png`,
      image: `${SITE_URL}/logo.png`,
      description:
        'Free NBSE study material for Classes 8 to 12, CUET, JEE & NEET. Download question papers, notes, and watch video lectures by Amit Sharma.',
      founder: {
        '@id': `${SITE_URL}/#founder`,
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'bouncebackacademy.edu@gmail.com',
        telephone: '+91-7628024274',
        availableLanguage: ['English', 'Hindi'],
      },
      sameAs: [
        'https://wa.me/917628024274',
        'https://www.instagram.com/bouncebackacdemy',
        'https://www.youtube.com/@BounceBackAcademy',
        'https://www.linkedin.com/in/amit-sharma-142a26359/',
        'https://t.me/amit292004',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Person',
      '@id': `${SITE_URL}/#founder`,
      name: 'Amit Sharma',
      givenName: 'Amit',
      familyName: 'Sharma',
      jobTitle: 'Founder & Educator',
      image: `${SITE_URL}/amit-sharma.jpg`,
      telephone: '+91-7628024274',
      email: 'bouncebackacademy.edu@gmail.com',
      url: `${SITE_URL}/contact`,
      worksFor: {
        '@id': `${SITE_URL}/#organization`,
      },
      sameAs: [
        'https://wa.me/917628024274',
        'https://www.instagram.com/bouncebackacdemy',
        'https://www.youtube.com/@BounceBackAcademy',
        'https://www.linkedin.com/in/amit-sharma-142a26359/',
        'https://t.me/amit292004',
      ],
    },
    ...PRIMARY_SITELINKS.map((item) => ({
      '@context': 'https://schema.org',
      '@type': 'SiteNavigationElement',
      name: item.name,
      description: item.description,
      url: absoluteUrl(item.path),
    })),
  ];
}

export function buildHomePageJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      name: 'Bounce Back Academy | Free NBSE Study Material for Classes 8 to 12',
      description:
        'Free NBSE study notes, past question papers, video lectures, AI doubt solving, and practical skill courses for Classes 8–12, JEE, NEET, and CUET.',
      inLanguage: 'en-IN',
      isPartOf: {
        '@id': `${SITE_URL}/#website`,
      },
      about: {
        '@id': `${SITE_URL}/#organization`,
      },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/opengraph-image.png`,
      },
      significantLink: PRIMARY_SITELINKS.map((item) => absoluteUrl(item.path)),
      mainEntity: {
        '@type': 'ItemList',
        name: 'Bounce Back Academy Key Sections',
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        numberOfItems: PRIMARY_SITELINKS.length,
        itemListElement: PRIMARY_SITELINKS.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          description: item.description,
          url: absoluteUrl(item.path),
        })),
      },
    },
  ];
}

export interface BreadcrumbCrumb {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(crumbs: BreadcrumbCrumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function buildCollectionPageJsonLd(options: {
  name: string;
  description: string;
  path: string;
  crumbs: BreadcrumbCrumb[];
}) {
  return [
    buildBreadcrumbJsonLd(options.crumbs),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${absoluteUrl(options.path)}#webpage`,
      url: absoluteUrl(options.path),
      name: options.name,
      description: options.description,
      inLanguage: 'en-IN',
      isPartOf: {
        '@id': `${SITE_URL}/#website`,
      },
      about: {
        '@id': `${SITE_URL}/#organization`,
      },
    },
  ];
}
