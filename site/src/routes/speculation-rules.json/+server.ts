export const prerender = true;

const EXCLUDED_PATHS = [
  '/admin/*',
  '/dashboard/*',
  '/login/*',
  '/signup/*',
  '/api/*',
  '/mcp',
  '/install.sh',
  '/markdown/*',
  '/health*',
] as const;

const PUBLIC_DOCUMENT_WHERE = {
  and: [
    { href_matches: '/*' },
    ...EXCLUDED_PATHS.map(pattern => ({ not: { href_matches: pattern } })),
  ],
};

const SPECULATION_RULES_BODY = JSON.stringify({
  prerender: [
    {
      where: PUBLIC_DOCUMENT_WHERE,
      eagerness: 'conservative',
    },
  ],
  prefetch: [
    {
      where: PUBLIC_DOCUMENT_WHERE,
      eagerness: 'moderate',
    },
  ],
});

const SPECULATION_RULES_HEADERS = {
  'Cache-Control': 'public, max-age=3600',
  'Content-Type': 'application/speculationrules+json; charset=utf-8',
} as const;

export const GET = (): Response =>
  new Response(SPECULATION_RULES_BODY, {
    headers: SPECULATION_RULES_HEADERS,
  });
