import { describe, expect, it } from 'vitest';

import { formatRow } from '../commands/logs.js';

// stdout is not a TTY under vitest, so paint() leaves the text plain.
describe('crossly logs line', () => {
  it('reads like the dashboard when the server sent a view', () => {
    const line = formatRow({
      id: 'e1',
      createdAt: '2026-11-24T10:11:12.000Z',
      status: 'failure',
      platform: 'mercari',
      action: 'delist',
      errorMessage: 'HTTP 401 from api.mercari.com',
      view: {
        title: "Couldn't delist from Mercari",
        subtitle: 'Nike Air Max 90',
        by: { label: 'Rule “Weekly drop”' },
        failure: { headline: 'Mercari signed you out', advice: 'Reconnect Mercari, then try again.' },
      },
    });
    expect(line).toContain("10:11:12  failure  Couldn't delist from Mercari  Nike Air Max 90  Rule “Weekly drop”");
    expect(line).toContain('Mercari signed you out');
    expect(line).toContain('Reconnect Mercari, then try again.');
    expect(line).not.toContain('HTTP 401');
  });

  it('omits "You" and falls back to platform + action without a view', () => {
    expect(
      formatRow({
        createdAt: '2026-11-24T10:11:12.000Z',
        status: 'success',
        view: { title: 'Listed on eBay', by: { label: 'You' } },
      }),
    ).not.toContain('You');
    const raw = formatRow({ status: 'failure', platform: 'ebay', action: 'list', errorMessage: 'boom' });
    expect(raw).toContain('ebay');
    expect(raw).toContain('list');
    expect(raw).toContain('boom');
  });
});
