/**
 * `crossly dev --forward` POSTs what a real delivery is (api-account/workers/webhook-delivery.ts): the
 * `{ id, type, created, data }` envelope, signed `Crossly-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">`.
 * It used to POST the bare payload unsigned, so a handler built against it read the wrong fields in production
 * and one that verified signatures rejected every forwarded event.
 */
import { createHmac } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { devSecret, forwardRequest } from '../commands/dev.js';

const event = {
  eventName: 'sale.created',
  eventId: 'evt_1',
  createdAt: '2026-11-27T12:00:00.000Z',
  payload: { saleId: 's1' },
};

describe('a forwarded event is a real delivery', () => {
  it('sends the delivery envelope, not the bare payload', () => {
    const { body } = forwardRequest(event, 'whsec_test', 1_800_000_000);
    expect(JSON.parse(body)).toEqual({
      id: 'evt_1',
      type: 'sale.created',
      created: '2026-11-27T12:00:00.000Z',
      data: { saleId: 's1' },
    });
  });

  it('signs the exact body bytes with the Crossly-Signature scheme', () => {
    const { body, headers } = forwardRequest(event, 'whsec_test', 1_800_000_000);
    const expected = createHmac('sha256', 'whsec_test').update(`1800000000.${body}`).digest('hex');
    expect(headers['Crossly-Signature']).toBe(`t=1800000000,v1=${expected}`);
    expect(headers['Crossly-Event']).toBe('sale.created');
    expect(headers['Crossly-Delivery-Id']).toBe('dev_evt_1');
  });
});

describe('the signing secret', () => {
  const saved = process.env.CROSSLY_WEBHOOK_SECRET;
  afterEach(() => {
    if (saved === undefined) delete process.env.CROSSLY_WEBHOOK_SECRET;
    else process.env.CROSSLY_WEBHOOK_SECRET = saved;
  });

  it('prefers --secret, then CROSSLY_WEBHOOK_SECRET', () => {
    process.env.CROSSLY_WEBHOOK_SECRET = 'from_env';
    expect(devSecret('given')).toEqual({ secret: 'given', generated: false });
    expect(devSecret()).toEqual({ secret: 'from_env', generated: false });
  });

  it('makes a fresh whsec_dev_ secret otherwise', () => {
    delete process.env.CROSSLY_WEBHOOK_SECRET;
    const a = devSecret();
    expect(a.generated).toBe(true);
    expect(a.secret).toMatch(/^whsec_dev_[0-9a-f]{48}$/);
    expect(devSecret().secret).not.toBe(a.secret);
  });
});
