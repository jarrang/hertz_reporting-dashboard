// Small deterministic checks for UI regressions. Local DOM objects simulate events.
// Use a browser for layout, keyboard handling and real downloads.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {display} from './display.mjs';
import {expected} from '../scripts/build-pages.mjs';

function checkFocus(ui) {
  const doc = ui.sandbox.document;
  const button = ui.el('definitions');
  const dialog = ui.el('dialog');
  const close = ui.el('close-dialog');
  button.isConnected = true;
  button.focus = () => { doc.activeElement = button; };
  dialog.contains = node => node === close;
  button.focus();
  button.events.click();
  doc.activeElement = close;
  close.events.click();
  assert.equal(doc.activeElement, button);
  // A later close event must leave a user's new focus alone.
  doc.activeElement = ui.el('market');
  dialog.events.close();
  assert.equal(doc.activeElement, ui.el('market'));

  button.focus();
  button.events.click();
  doc.activeElement = doc.body;
  dialog.close();
  dialog.events.close();
  assert.equal(doc.activeElement, button);
}

function checkRedraw() {
  const {sandbox, el} = display('overview');
  const box = el('email-chart');
  const queued = new Map();
  let frame = 0;
  sandbox.ResizeObserver = class {
    constructor(callback) { this.resize = callback; }
    observe() {}
    disconnect() { this.resize = null; }
  };
  sandbox.requestAnimationFrame = fn => { queued.set(++frame, fn); return frame; };
  sandbox.cancelAnimationFrame = id => queued.delete(id);
  const select = value => el('chart-metric').events.change({target:{value}});
  select('sent');
  box.clientWidth = 360;
  box.trendObserver.resize();
  box.trendObserver.resize();
  assert.equal(queued.size, 1);
  select('ctr');
  assert.equal(queued.size, 0, 'Stale send volume redraw was not cancelled');
  box.clientWidth = 510;
  box.trendObserver.resize();
  assert.equal(queued.size, 1);
  queued.get(frame)();
  assert.match(box.innerHTML, /viewBox="0 0 470 /);
  assert.match(box.innerHTML, /Click through rate/);
}

export function checkBrowserBehaviour() {
  for (const id of expected) {
    const ui = display(id);
    checkFocus(ui);
    // Only remove the method in this isolated test context.
    runInNewContext('String.prototype.replaceAll = undefined;', ui.sandbox);
    assert.equal(ui.sandbox.csvText([['a"b"c', -14.35]]), '\ufeff"a""b""c","-14.35"');
  }
  checkRedraw();
  console.log('Browser logic | focus return, CSV quoting on all five pages and queued chart redraws');
}
