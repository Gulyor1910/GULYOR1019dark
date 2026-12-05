const net = require('node:net');
const tls = require('node:tls');
const { config } = require('./config');

function isEmailConfigured(mailCfg = config) {
  if (mailCfg.RESEND_API_KEY && (mailCfg.EMAIL_FROM || mailCfg.SMTP_USER)) {
    return true;
  }
  if (mailCfg.SMTP_HOST && mailCfg.SMTP_USER && mailCfg.SMTP_PASS) {
    return true;
  }
  return false;
}

function sendViaSmtp(mailCfg, { from, to, subject, text, html }) {
  return new Promise((resolve, reject) => {
    const port = mailCfg.SMTP_PORT || 587;
    const host = mailCfg.SMTP_HOST;
    let socket = mailCfg.SMTP_SECURE || port === 465
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    socket.setTimeout(12000);
    let buffer = '';
    const waiters = [];

    const attachSocket = (sock) => {
      sock.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        while (waiters.length > 0) {
          const lines = buffer.split(/\r?\n/);
          let completeIdx = -1;
          for (let i = 0; i < lines.length - 1; i++) {
            if (/^\d{3} /.test(lines[i])) {
              completeIdx = i;
              break;
            }
          }
          if (completeIdx === -1) break;
          const resp = lines.slice(0, completeIdx + 1).join('\n');
          buffer = lines.slice(completeIdx + 1).join('\n');
          const { res: resolveWaiter } = waiters.shift();
          resolveWaiter(resp);
        }
      });
      sock.on('error', (err) => {
        while (waiters.length > 0) waiters.shift().rej(err);
        reject(err);
      });
      sock.on('timeout', () => {
        sock.destroy();
        reject(new Error('SMTP ulanish vaqti tugadi.'));
      });
    };

    const readReply = () =>
      new Promise((res, rej) => {
        const lines = buffer.split(/\r?\n/);
        for (let i = 0; i < lines.length - 1; i++) {
          if (/^\d{3} /.test(lines[i])) {
            const resp = lines.slice(0, i + 1).join('\n');
            buffer = lines.slice(i + 1).join('\n');
            res(resp);
            return;
          }
        }
        waiters.push({ res, rej });
      });

    const cmd = async (line, expectedPrefix) => {
      socket.write(`${line}\r\n`);
      const reply = await readReply();
      if (!reply.startsWith(expectedPrefix)) {
        throw new Error(`SMTP xatosi (${line.split(' ')[0]}): ${reply}`);
      }
      return reply;
    };

    attachSocket(socket);

    (async () => {
      const greeting = await readReply();
      if (!greeting.startsWith('220')) throw new Error(`SMTP salomlashuv xatosi: ${greeting}`);
      await cmd('EHLO edupath.local', '250');

      if (!mailCfg.SMTP_SECURE && port !== 465) {
        await cmd('STARTTLS', '220');
        socket = tls.connect({ socket, servername: host });
        buffer = '';
        attachSocket(socket);
        await cmd('EHLO edupath.local', '250');
      }

      await cmd('AUTH LOGIN', '334');
      await cmd(Buffer.from(mailCfg.SMTP_USER, 'utf8').toString('base64'), '334');
      await cmd(Buffer.from(mailCfg.SMTP_PASS, 'utf8').toString('base64'), '235');
      await cmd(`MAIL FROM:<${from}>`, '250');
      await cmd(`RCPT TO:<${to}>`, '250');
      await cmd('DATA', '354');

      const mimeBoundary = `edupath_${Date.now().toString(16)}`;
      const msg = [
        `From: EduPath <${from}>`,
        `To: <${to}>`,
        `Subject: =?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/alternative; boundary="${mimeBoundary}"`,
        '',
        `--${mimeBoundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        '',
        text,
        `--${mimeBoundary}`,
        'Content-Type: text/html; charset=UTF-8',
        '',
        html || `<p>${text}</p>`,
        `--${mimeBoundary}--`,
        '.',
      ].join('\r\n');

      await cmd(msg, '250');
      socket.write('QUIT\r\n');
      socket.end();
      resolve({ sent: true, provider: 'smtp' });
    })().catch((err) => {
      try { socket.destroy(); } catch {}
      reject(err);
    });
  });
}

async function sendEmail({ to, subject, text, html }, { mailConfig = config, fetchImpl = fetch } = {}) {
  if (!isEmailConfigured(mailConfig)) {
    return {
      sent: false,
      configured: false,
      reason: 'EMAIL_SERVICE_NOT_CONFIGURED',
    };
  }

  const from = mailConfig.EMAIL_FROM || mailConfig.SMTP_USER;

  if (mailConfig.RESEND_API_KEY) {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mailConfig.RESEND_API_KEY}`,
      },
      body: JSON.stringify({ from, to: [to], subject, text, html }),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Email API xatosi (${res.status}): ${errBody.slice(0, 150)}`);
    }
    return { sent: true, configured: true, provider: 'resend' };
  }

  return await sendViaSmtp(mailConfig, { from, to, subject, text, html });
}

module.exports = { isEmailConfigured, sendEmail };
