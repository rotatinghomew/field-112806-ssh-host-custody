import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import net from 'node:net';
import {
  NodeStream, SshAlgorithms, SshClientSession, SshServerSession, SshSessionConfiguration,
} from '@microsoft/dev-tunnels-ssh';

const digest = bytes => createHash('sha256').update(bytes).digest('base64url');

test('回环端点保留 SSH 握手中的真实主机指纹', { timeout: 5000 }, async () => {
  const algorithm = SshAlgorithms.publicKey.rsaWithSha256;
  const key = await algorithm.generateKeyPair(2048);
  const expected = digest(await key.getPublicKeyBytes());
  const config = new SshSessionConfiguration();
  const serverSession = new SshServerSession(config);
  serverSession.credentials = { publicKeys: [key] };
  let accepted;
  const server = net.createServer(socket => {
    accepted = socket;
    serverSession.connect(new NodeStream(socket)).catch(error => socket.destroy(error));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const socket = net.connect(server.address().port, '127.0.0.1');
  const client = new SshClientSession(config);
  let observed;
  client.onAuthenticating(event => {
    event.authenticationPromise = (async () => {
      observed = digest(await event.publicKey.getPublicKeyBytes());
      return observed === expected ? { laboratory: true } : null;
    })();
  });
  try {
    await once(socket, 'connect');
    await client.connect(new NodeStream(socket));
    assert.equal(await client.authenticateServer(), true);
    assert.equal(observed, expected);
  } finally {
    client.dispose();
    serverSession.dispose();
    socket.destroy();
    accepted?.destroy();
    await new Promise(resolve => server.close(resolve));
    key.dispose();
  }
});
