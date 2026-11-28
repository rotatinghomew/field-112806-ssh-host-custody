import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { once } from 'node:events';
import ssh2 from 'ssh2';

const digest = bytes => createHash('sha256').update(bytes).digest('base64').replace(/=+$/, '');

test('回环端点保留 SSH 握手中的真实主机指纹', async () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048, privateKeyEncoding: { format: 'pem', type: 'pkcs1' },
    publicKeyEncoding: { format: 'pem', type: 'pkcs1' },
  });
  const expected = digest(ssh2.utils.parseKey(privateKey).getPublicSSH());
  const server = new ssh2.Server({ hostKeys: [privateKey] }, session => {
    session.on('authentication', request => {
      if (request.username === 'lab' && request.method === 'none') request.accept();
      else request.reject();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const client = new ssh2.Client();
  try {
    let observed;
    client.connect({
      host: '127.0.0.1', port: server.address().port, username: 'lab',
      readyTimeout: 3000,
      hostVerifier(key) {
        observed = digest(key);
        return observed === expected;
      },
    });
    await once(client, 'ready');
    assert.equal(observed, expected);
  } finally {
    const closed = once(client, 'close');
    client.end();
    await closed;
    await new Promise(resolve => server.close(resolve));
  }
});
