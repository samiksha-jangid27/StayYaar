import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SMTPServer } from 'smtp-server';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMailer } from '../src/mail.js';

test('SMTP delivery requires TLS, validates the certificate, and authenticates', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'stayyaar-smtp-'));
  const config = join(directory, 'openssl.cnf'),
    key = join(directory, 'key.pem'),
    cert = join(directory, 'cert.pem');
  writeFileSync(
    config,
    '[req]\ndistinguished_name=dn\nprompt=no\nx509_extensions=ext\n[dn]\nCN=localhost\n[ext]\nsubjectAltName=DNS:localhost,IP:127.0.0.1\nbasicConstraints=critical,CA:TRUE\nkeyUsage=digitalSignature,keyEncipherment,keyCertSign\nextendedKeyUsage=serverAuth\n',
  );
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-config',
      config,
      '-keyout',
      key,
      '-out',
      cert,
    ],
    { stdio: 'ignore' },
  );
  const deliveries = [];
  const server = new SMTPServer({
    secure: false,
    key: readFileSync(key),
    cert: readFileSync(cert),
    logger: false,
    onAuth(auth, _session, done) {
      if (auth.username === 'fixture-user' && auth.password === 'fixture-password')
        done(null, { user: 'fixture-user' });
      else done(new Error('Invalid fixture login'));
    },
    onData(stream, session, done) {
      let raw = '';
      stream.on('data', (chunk) => {
        raw += chunk;
      });
      stream.on('end', () => {
        deliveries.push({ secure: session.secure, raw });
        done();
      });
    },
  });
  server.on('error', () => {});
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const options = {
    host: '127.0.0.1',
    port: server.server.address().port,
    user: 'fixture-user',
    password: 'fixture-password',
    from: 'StayYaar <sender@example.test>',
  };
  const mailer = createMailer({ ...options, ca: readFileSync(cert) }),
    untrusted = createMailer(options);
  try {
    await mailer.send({
      to: 'recipient@example.test',
      subject: 'StayYaar fixture delivery',
      text: 'This is an isolated SMTP integration test.',
      messageId: '<fixture-message@stayyaar.test>',
    });
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].secure, true);
    assert.match(deliveries[0].raw, /Subject: StayYaar fixture delivery/);
    await assert.rejects(
      untrusted.send({
        to: 'recipient@example.test',
        subject: 'Must not deliver',
        text: 'Untrusted certificate.',
      }),
    );
    assert.equal(deliveries.length, 1);
  } finally {
    mailer.close();
    untrusted.close();
    await new Promise((resolve) => server.close(resolve));
    rmSync(directory, { recursive: true, force: true });
  }
});

test('HTTPS email uses a fixed endpoint, a stable retry key and redacted errors', async () => {
  const { createBrevoMailer } = await import('../src/mail.js');
  const requests = [];
  const message = {
    to: 'fixture@example.test',
    subject: 'Fixture',
    text: 'Secure link fixture',
    messageId: '<fixture-job@stayyaar.mail>',
  };
  const mailer = createBrevoMailer({
    apiKey: 'fixture-private-key',
    from: 'sender@example.test',
    fetcher: async (url, options) => {
      requests.push({ url, ...options });
      return new Response('{}', { status: 201 });
    },
  });
  await mailer.send(message);
  await mailer.send(message);
  assert.equal(requests[0].url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(requests[0].headers['api-key'], 'fixture-private-key');
  assert.equal(requests[0].redirect, 'error');
  assert.deepEqual(JSON.parse(requests[0].body), JSON.parse(requests[1].body));
  assert.equal(JSON.parse(requests[0].body).headers.IdempotencyKey, message.messageId);
  const failing = createBrevoMailer({
    apiKey: 'fixture-private-key',
    from: 'sender@example.test',
    fetcher: async () => new Response('private echoed address', { status: 429 }),
  });
  await assert.rejects(
    failing.send(message),
    (error) => error.code === 'MAIL_HTTP_429' && !error.message.includes('private echoed'),
  );
  const timeout = createBrevoMailer({
    apiKey: 'fixture-private-key',
    from: 'sender@example.test',
    timeoutMs: 5,
    fetcher: async (_url, { signal }) =>
      new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
      ),
  });
  await assert.rejects(timeout.send(message), (error) => error.code === 'MAIL_TIMEOUT');
});
