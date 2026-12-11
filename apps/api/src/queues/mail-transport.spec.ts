import { BrevoMailTransport, parseSender } from './brevo-mail-transport.js';
import { FallbackMailTransport } from './fallback-mail-transport.js';
import {
  TransportUnavailableError,
  type MailTransport,
  type OutgoingMail,
} from './mail-transport.js';

const mail: OutgoingMail = {
  from: 'OrthoPro Lab <lab@orthoprolab.com>',
  to: ['a@x.co'],
  subject: 'Hola',
  html: '<p>hi</p>',
  attachments: [{ filename: 'f.pdf', content: Buffer.from('pdf') }],
};

const fake = (
  name: string,
  behavior: () => Promise<void>,
): MailTransport & { calls: number } => {
  const t = {
    name,
    calls: 0,
    async send() {
      t.calls += 1;
      await behavior();
      return { via: name };
    },
  };
  return t;
};
const down = (name: string) =>
  fake(name, async () => {
    throw new TransportUnavailableError(name, 'connect ETIMEDOUT');
  });
const ok = (name: string) => fake(name, async () => undefined);

describe('FallbackMailTransport', () => {
  it('uses the first transport when it works and never touches the second', async () => {
    const smtp = ok('smtp');
    const brevo = ok('brevo');
    const result = await new FallbackMailTransport([smtp, brevo]).send(mail);
    expect(result).toEqual({ via: 'smtp' });
    expect(brevo.calls).toBe(0);
  });

  it('falls back to Brevo when SMTP is unreachable', async () => {
    const smtp = down('smtp');
    const brevo = ok('brevo');
    const result = await new FallbackMailTransport([smtp, brevo]).send(mail);
    expect(result).toEqual({ via: 'brevo' });
  });

  it('does NOT retry on another provider when the mail itself is rejected', async () => {
    const smtp = fake('smtp', async () => {
      throw new Error('550 mailbox unavailable');
    });
    const brevo = ok('brevo');
    await expect(new FallbackMailTransport([smtp, brevo]).send(mail)).rejects.toThrow(
      '550',
    );
    expect(brevo.calls).toBe(0);
  });

  it('skips a transport that just failed until the cooldown passes', async () => {
    let now = 1_000;
    const smtp = down('smtp');
    const brevo = ok('brevo');
    const fallback = new FallbackMailTransport([smtp, brevo], 60_000, () => now);

    await fallback.send(mail);
    await fallback.send(mail);
    expect(smtp.calls).toBe(1); // second mail skipped the dead channel

    now += 61_000;
    await fallback.send(mail);
    expect(smtp.calls).toBe(2); // probed again after the cooldown
  });

  it('fails with every reason when all transports are unavailable', async () => {
    const fallback = new FallbackMailTransport([down('smtp'), down('brevo')]);
    await expect(fallback.send(mail)).rejects.toThrow(
      /No mail transport available: smtp unavailable.*brevo unavailable/,
    );
  });
});

describe('BrevoMailTransport', () => {
  const respond = (status: number, body = '{}') =>
    vi.fn().mockResolvedValue(new Response(body, { status }));

  it('posts the mail to the Brevo API with the key and a base64 attachment', async () => {
    const fetchFn = respond(201);
    const result = await new BrevoMailTransport('xkeysib-1', fetchFn).send(mail);

    expect(result).toEqual({ via: 'brevo' });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init.headers as Record<string, string>)['api-key']).toBe('xkeysib-1');
    expect(JSON.parse(init.body as string)).toEqual({
      sender: { name: 'OrthoPro Lab', email: 'lab@orthoprolab.com' },
      to: [{ email: 'a@x.co' }],
      subject: 'Hola',
      htmlContent: '<p>hi</p>',
      attachment: [{ name: 'f.pdf', content: Buffer.from('pdf').toString('base64') }],
    });
  });

  it('treats a rejected key and a network failure as an unavailable channel', async () => {
    await expect(
      new BrevoMailTransport('bad', respond(401)).send(mail),
    ).rejects.toBeInstanceOf(TransportUnavailableError);
    await expect(
      new BrevoMailTransport('k', vi.fn().mockRejectedValue(new Error('fetch failed'))).send(
        mail,
      ),
    ).rejects.toBeInstanceOf(TransportUnavailableError);
  });

  it('treats a rejection about the mail itself as a plain failure', async () => {
    const error = await new BrevoMailTransport('k', respond(400, 'invalid email'))
      .send(mail)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(TransportUnavailableError);
    expect((error as Error).message).toContain('400');
  });
});

describe('parseSender', () => {
  it('splits a display name and an address', () => {
    expect(parseSender('OrthoPro Lab <lab@x.co>')).toEqual({
      name: 'OrthoPro Lab',
      email: 'lab@x.co',
    });
  });
  it('accepts a bare address', () => {
    expect(parseSender('lab@x.co')).toEqual({ email: 'lab@x.co' });
  });
});
