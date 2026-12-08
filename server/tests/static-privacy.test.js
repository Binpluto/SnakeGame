const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const net = require('node:net');

test('game assets work while private files and backend sources stay inaccessible', async () => {
    // Run a copy against synthetic data; never start the real server or alter its records.
    const root = path.resolve(__dirname, '../..');
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'snake-static-privacy-'));
    fs.mkdirSync(path.join(fixture, 'server'));
    fs.mkdirSync(path.join(fixture, 'hey-welcome'));
    fs.mkdirSync(path.join(fixture, '.git'));
    fs.copyFileSync(path.join(root, 'server/index.js'), path.join(fixture, 'server/index.js'));
    for (const name of ['index.html', 'script.js', 'style.css', 'hey-welcome/vielspass.html']) {
        fs.copyFileSync(path.join(root, name), path.join(fixture, name));
    }
    fs.writeFileSync(path.join(fixture, 'miniprogram-config.json'), '{"appSecret":"synthetic-only"}');
    fs.writeFileSync(path.join(fixture, 'server/users.json'), '[]');
    fs.writeFileSync(path.join(fixture, '.git/config'), 'synthetic-only');
    const probe = net.createServer();
    await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
    const port = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    const child = spawn(process.execPath, [path.join(fixture, 'server/index.js')], {
        env: {
            ...process.env,
            PORT: String(port),
            JWT_SECRET: 'synthetic-test-secret-only',
            NODE_PATH: [path.join(root, 'server/node_modules'), path.join(root, 'node_modules')].join(path.delimiter)
        },
        stdio: ['ignore', 'pipe', 'pipe']
    });
    let diagnostic = '';
    child.stderr.on('data', chunk => { diagnostic += chunk; });
    const base = `http://127.0.0.1:${port}`;
    try {
        let ready = false;
        for (let attempt = 0; attempt < 50; attempt++) {
            if (child.exitCode !== null) throw new Error(diagnostic || 'Server exited');
            try {
                if ((await fetch(base + '/api/visit')).ok) { ready = true; break; }
            } catch {}
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        assert.ok(ready, 'test server must start');
        for (const route of ['/', '/index.html', '/script.js', '/style.css', '/hey-welcome/vielspass.html', '/api/leaderboard']) {
            assert.equal((await fetch(base + route)).status, 200, route);
        }
        for (const route of [
            '/miniprogram-config.json', '/MINIPROGRAM-CONFIG.JSON',
            '/server/users.json', '/%73erver/users.json', '/server%2fusers.json',
            '/server/index.js', '/node_modules/jsonwebtoken/package.json',
            '/.git/config', '/%2egit/config', '/project.private.config.json'
        ]) {
            assert.equal((await fetch(base + route)).status, 404, route);
        }
        assert.equal((await fetch(base + '/api/points/info')).status, 401);
        assert.equal(fs.readFileSync(path.join(fixture, 'server/users.json'), 'utf8'), '[]');
    } finally {
        if (child.exitCode === null) {
            const exited = new Promise(resolve => child.once('exit', resolve));
            child.kill();
            await exited;
        }
        fs.rmSync(fixture, { recursive: true, force: true });
    }
});
