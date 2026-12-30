import nodemailer from 'nodemailer';
export function createMailer({ host, port = 465, user, password, from, ca } = {}) {
  if (!host || !user || !password || !from) throw new Error('Incomplete SMTP configuration');
  if (!Number.isInteger(Number(port)) || Number(port) < 1 || Number(port) > 65535)
    throw new Error('Invalid SMTP port');
  const transport = nodemailer.createTransport({
    host,
    port: Number(port),
    secure: Number(port) === 465,
    requireTLS: true,
    auth: { user, pass: password },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000,
    tls: { minVersion: 'TLSv1.2', rejectUnauthorized: true, ...(ca ? { ca } : {}) },
    logger: false,
    debug: false,
  });
  return {
    async send({ to, subject, text, messageId }) {
      return transport.sendMail({ from, to, subject, text, messageId });
    },
    close: () => transport.close(),
  };
}

// Fixed HTTPS endpoint works on hosts that block outbound SMTP ports.
export function createBrevoMailer({ apiKey, from, fetcher = globalThis.fetch, timeoutMs = 10000 }) {
  if (!apiKey || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from || ''))
    throw new Error('Brevo requires API key and a verified MAIL_FROM email address');
  return {
    async send({ to, subject, text, messageId }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetcher('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          signal: controller.signal,
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            'api-key': apiKey,
            Accept: 'application/json',
          },
          body: JSON.stringify({
            sender: { name: 'StayYaar', email: from },
            to: [{ email: to }],
            subject,
            textContent: text,
            headers: { IdempotencyKey: messageId },
          }),
        });
        if (!response.ok) {
          // Do not retain response text: a provider error can echo private data.
          const error = new Error('Email provider did not accept the request');
          error.code = `MAIL_HTTP_${response.status}`;
          throw error;
        }
        await response.body?.cancel();
      } catch (error) {
        if (error.name === 'AbortError') {
          const timeout = new Error('Email request deadline exceeded');
          timeout.code = 'MAIL_TIMEOUT';
          throw timeout;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    },
    close() {},
  };
}
