const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadExtensionScript(relPath, apiGlobalName, windowsById, currentWindowId) {
  const code = fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8');
  let listener = null;
  const queryCalls = [];
  const createCalls = [];

  const api = {
    runtime: {
      onMessage: {
        addListener(fn) {
          listener = fn;
        },
      },
    },
    tabs: {
      query(queryInfo, cb) {
        queryCalls.push({ ...queryInfo });
        const wid = queryInfo.windowId !== undefined ? queryInfo.windowId : currentWindowId;
        cb((windowsById[wid] || []).map(t => ({ ...t })));
      },
      create(props) {
        createCalls.push(props);
      },
    },
    downloads: {
      download() {},
    },
  };

  const sandbox = { [apiGlobalName]: api, console };
  vm.runInNewContext(code, sandbox, { filename: relPath });
  assert.ok(listener, 'message listener should be registered');
  return { listener, queryCalls, createCalls };
}

for (const [label, relPath, globalName] of [
  ['chromium', 'chromium/eventpage.js', 'chrome'],
  ['firefox', 'firefox/background-script.js', 'browser'],
]) {
  test(`${label}: opens single dragged URL in sender tab window when another window is currentWindow`, () => {
    const windows = {
      10: [{ id: 101, index: 2, active: true, windowId: 10, url: 'https://a.example' }],
      20: [{ id: 201, index: 0, active: true, windowId: 20, url: 'https://b.example' }],
    };
    const { listener, queryCalls, createCalls } = loadExtensionScript(relPath, globalName, windows, 20);

    listener(
      { flag: 'openTable', url: 'https://target.example', active: true },
      { tab: { id: 101, windowId: 10 } },
      () => {},
    );

    assert.deepEqual(queryCalls, [{ windowId: 10 }]);
    assert.equal(createCalls.length, 1);
    assert.equal(createCalls[0].windowId, 10);
    assert.equal(createCalls[0].index, 3);
    assert.equal(createCalls[0].openerTabId, 101);
    assert.equal(createCalls[0].url, 'https://target.example');
  });

  test(`${label}: opens multiple dragged URLs in sender tab window`, () => {
    const windows = {
      10: [{ id: 101, index: 1, active: true, windowId: 10, url: 'https://a.example' }],
      20: [{ id: 201, index: 0, active: true, windowId: 20, url: 'https://b.example' }],
    };
    const { listener, queryCalls, createCalls } = loadExtensionScript(relPath, globalName, windows, 20);

    listener(
      { flag: 'openTable', url: [{ url: 'https://one.example' }, { url: 'https://two.example' }], active: true },
      { tab: { id: 101, windowId: 10 } },
      () => {},
    );

    assert.deepEqual(queryCalls, [{ windowId: 10 }]);
    assert.equal(createCalls.length, 2);
    assert.equal(createCalls[0].windowId, 10);
    assert.equal(createCalls[1].windowId, 10);
    assert.equal(createCalls[0].active, true);
    assert.equal(createCalls[1].active, false);
  });

  test(`${label}: falls back to currentWindow when sender.tab is absent`, () => {
    const windows = {
      20: [{ id: 201, index: 0, active: true, windowId: 20, url: 'https://b.example' }],
    };
    const { listener, queryCalls, createCalls } = loadExtensionScript(relPath, globalName, windows, 20);

    listener(
      { flag: 'openTable', url: 'https://fallback.example', active: false },
      {},
      () => {},
    );

    assert.deepEqual(queryCalls, [{ currentWindow: true }]);
    assert.equal(createCalls.length, 1);
    assert.equal(createCalls[0].windowId, 20);
  });
}
