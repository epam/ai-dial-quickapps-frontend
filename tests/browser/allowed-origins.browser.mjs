/* global document, window */
// Run explicitly with: node --test tests/browser/allowed-origins.browser.mjs
// Requires an installed Google Chrome (or PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import process from 'node:process';
import { URL, fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ts from 'typescript';

let browser;
let servers = [];
let origins = [];
let moduleSource;

const startServer = async () => {
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (request.url === '/allowed-origins.js') {
      response.setHeader('Content-Type', 'text/javascript');
      response.end(moduleSource);
    } else {
      response.setHeader('Content-Type', 'text/html');
      response.end(
        '<!doctype html><title>Browser test</title><script>window.received = []; addEventListener("message", event => window.received.push({data: event.data, origin: event.origin}));</script>',
      );
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return server;
};

before(async () => {
  const sourcePath = fileURLToPath(new URL('../../src/utils/allowed-origins.ts', import.meta.url));
  moduleSource = ts.transpileModule(await readFile(sourcePath, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  servers = await Promise.all([startServer(), startServer(), startServer()]);
  origins = servers.map((server) => `http://127.0.0.1:${server.address().port}`);
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
});

after(async () => {
  await browser?.close();
  await Promise.all(
    servers.map(
      (server) =>
        new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        ),
    ),
  );
});

const addChild = async (parent) => {
  await parent.evaluate((origin) => {
    const iframe = document.createElement('iframe');
    iframe.name = 'child';
    iframe.src = `${origin}/child`;
    document.body.append(iframe);
  }, origins[2]);
  await parent.waitForSelector('iframe');
  const frame = await (await parent.$('iframe')).contentFrame();
  await frame.waitForLoadState();
  return frame;
};

const sendAndWait = async (parent, child, allowedOrigins) => {
  await parent.evaluate(() => {
    window.received = [];
  });
  await child.evaluate(
    async ({ moduleUrl, allowed }) => {
      const { postToHost } = await import(moduleUrl);
      postToHost({ kind: 'protected' }, allowed);
      // A same-sender postMessage barrier ensures earlier messages have been dispatched.
      window.parent.postMessage({ kind: 'barrier' }, '*');
    },
    { moduleUrl: `${origins[2]}/allowed-origins.js`, allowed: allowedOrigins },
  );
  await parent.waitForFunction(() =>
    window.received.some((event) => event.data.kind === 'barrier'),
  );
  return parent.evaluate(() => window.received);
};

test('exact targets deliver only one copy and invalid entries fail closed', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origins[0]);
    const child = await addChild(page);
    let events = await sendAndWait(page, child, [
      origins[1],
      '*',
      `${origins[0]}/`,
      origins[0],
      'null',
    ]);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['protected', 'barrier'],
    );
    assert.equal(events[0].origin, origins[2]);
    events = await sendAndWait(page, child, [origins[1], '*', 'null']);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['barrier'],
    );
  } finally {
    await page.close();
  }
});

test('after parent navigation the old origin no longer receives protected messages', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origins[0]);
    let child = await addChild(page);
    let events = await sendAndWait(page, child, [origins[0]]);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['protected', 'barrier'],
    );
    await page.goto(origins[1]);
    child = await addChild(page);
    events = await sendAndWait(page, child, [origins[0]]);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['barrier'],
    );
    events = await sendAndWait(page, child, [origins[0], origins[1]]);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['protected', 'barrier'],
    );
  } finally {
    await page.close();
  }
});

test('opaque sandboxed parent receives no protected message and opaque sender is rejected', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(origins[0]);
    await page.evaluate((origin) => {
      const iframe = document.createElement('iframe');
      iframe.name = 'opaque-parent';
      iframe.sandbox = 'allow-scripts';
      iframe.src = `${origin}/parent`;
      document.body.append(iframe);
    }, origins[1]);
    const parent = page.frameLocator('iframe').owner();
    const parentFrame = await (await parent.elementHandle()).contentFrame();
    await parentFrame.waitForLoadState();
    const child = await addChild(parentFrame);
    const events = await sendAndWait(parentFrame, child, [origins[1], origins[2], '*', 'null']);
    assert.deepEqual(
      events.map((event) => event.data.kind),
      ['barrier'],
    );
    assert.equal(events[0].origin, 'null');
    const isAllowed = await parentFrame.evaluate(
      async ({ moduleUrl, senderOrigin, allowed }) => {
        const { isOriginAllowed } = await import(moduleUrl);
        return isOriginAllowed(senderOrigin, allowed);
      },
      {
        moduleUrl: `${origins[2]}/allowed-origins.js`,
        senderOrigin: events[0].origin,
        allowed: [origins[1], origins[2], '*', 'null'],
      },
    );
    assert.equal(isAllowed, false);
  } finally {
    await page.close();
  }
});
