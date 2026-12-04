import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import SecurityPage from './+page.svelte';

it('renders commit details as text, links to the revision and displays the UTC date', () => {
  const sha = 'a'.repeat(40);
  const date = '2026-10-03T23:59:00-08:00';
  const { body } = render(SecurityPage, {
    props: {
      data: {
        feed: {
          updates: [
            {
              sha,
              date,
              title: 'security: review',
              detail: '<b>reviewed</b>',
              branch: 'main',
              repository: 'omg-web',
              category: 'Website',
            },
          ],
          syncedAt: '2026-10-04T08:00:00Z',
          stale: true,
        },
      },
    },
  });
  expect(body).toContain('&lt;b>reviewed&lt;/b>');
  expect(body).not.toContain('<b>reviewed</b>');
  expect(body).toContain(`href="https://github.com/omg-cli/omg-web/commit/${sha}"`);
  expect(body).toContain('Oct 4, 2026');
  expect(body).toContain('Showing saved updates');
  expect(body).toContain('datetime="2026-10-04T08:00:00Z"');
});
