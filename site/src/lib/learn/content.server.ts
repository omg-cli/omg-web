import { LEARNING_PAGES } from './catalog';

const loaders = {
  node: () => import('./content/node'),
  bun: () => import('./content/bun'),
  python: () => import('./content/python'),
  go: () => import('./content/go'),
  rust: () => import('./content/rust'),
  'task-runner': () => import('./content/task-runner'),
  'migrate-from-yay': () => import('./content/migrate-from-yay'),
  'node-npm-pnpm': () => import('./content/node-npm-pnpm'),
  'migrate-from-nvm': () => import('./content/migrate-from-nvm'),
  'migrate-from-asdf': () => import('./content/migrate-from-asdf'),
  'reproducible-dev-environments': () => import('./content/reproducible-dev-environments'),
  'omg-vs-yay': () => import('./content/omg-vs-yay'),
  'omg-vs-mise': () => import('./content/omg-vs-mise'),
  'omg-vs-asdf': () => import('./content/omg-vs-asdf'),
  'omg-vs-nvm': () => import('./content/omg-vs-nvm'),
  'omg-vs-pyenv': () => import('./content/omg-vs-pyenv'),
  'omg-vs-volta': () => import('./content/omg-vs-volta'),
  'omg-vs-fnm': () => import('./content/omg-vs-fnm'),
  'omg-vs-paru': () => import('./content/omg-vs-paru'),
  'omg-vs-homebrew': () => import('./content/omg-vs-homebrew'),
  'omg-vs-nix': () => import('./content/omg-vs-nix'),
  'omg-vs-uv': () => import('./content/omg-vs-uv'),
  'omg-vs-sdkman': () => import('./content/omg-vs-sdkman'),
  'omg-vs-rustup': () => import('./content/omg-vs-rustup'),
  'omg-vs-rbenv': () => import('./content/omg-vs-rbenv'),
  'omg-vs-conda': () => import('./content/omg-vs-conda'),
  'omg-vs-snyk': () => import('./content/omg-vs-snyk'),
  'omg-vs-socket': () => import('./content/omg-vs-socket'),
};

export async function loadLearningPage(category: string, slug: string) {
  const meta = LEARNING_PAGES.find(page => page.category === category && page.slug === slug);
  if (!meta) return undefined;
  const { content } = await loaders[meta.slug]();
  return { meta, content };
}
