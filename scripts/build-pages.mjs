// Assemble plain text at build time. No requests, secrets, bundler or runtime includes.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Script } from 'node:vm';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const output = join(root, 'sfmc/cloudpages');
const source = join(root, 'sfmc/src');
const read = path => readFileSync(join(source, path), 'utf8').trimEnd();
export const config = JSON.parse(read('config.json'));
export const expected = ['overview', 'campaigns', 'database', 'audience-health', 'engagement'];
export const sha256 = text => createHash('sha256').update(text).digest('hex');
const json = value => JSON.stringify(value, null, 2).replaceAll('<', '\\u003c');
const indent = text => text.replace(/^(?=.)/gm, '  ');
const block = (label, body) => '/* ' + label + ' */\n' + body;
const urls = Object.fromEntries(expected.map(id => [id, config.gateway + config.views[id].route]));
const links = Object.fromEntries(expected.map(id => [config.views[id].file, id]));

// One recipe per view. These lists also determine the reading order in SFMC.
const recipes = {
  overview: {
    server: ['report-period', 'email'],
    browser: ['controls', 'navigation', 'calendar', 'send-detail', 'download'],
    styles: ['page', 'selects', 'calendar']
  },
  campaigns: {
    server: ['report-period', 'pagination', 'email'],
    browser: ['controls', 'navigation', 'send-detail', 'download', 'paged-export'],
    styles: ['page', 'selects', 'paged-export']
  },
  database: {
    server: ['report-period', 'audience'],
    browser: ['controls', 'navigation', 'calendar', 'population', 'download'],
    styles: ['selects', 'calendar']
  },
  'audience-health': {
    server: ['report-period', 'pagination', 'audience'],
    browser: ['controls', 'navigation', 'population', 'download', 'paged-export'],
    styles: ['selects', 'paged-export']
  },
  engagement: {server: [], browser: [], styles: ['selects', 'page']}
};

function server(id, view, recipe) {
  const shared = name => read('shared/server/' + name + '.js');
  const de = Object.fromEntries(['run', 'period', ...view.data].map(key => [key, config.de[key]]));
  const settings = {
    dashboard: config.dashboard, definition: config.definition, area: view.area, de,
    markets: Object.keys(config.markets).filter(key => key !== 'UNKNOWN'),
    tiers: Object.keys(config.tiers), views: expected, urls
  };
  if (id === 'engagement') {
    settings.engagementMarkets = config.engagementMarkets;
    settings.engagementDefinition = config.engagementDefinition;
  }
  const reader = ['lookups', 'published-run', ...recipe.server]
    .map(name => block('Shared reader / ' + name, shared(name)));
  reader.push(block(view.title + ' / prepared data', read('pages/' + id + '/reader.js')));
  reader.push('return payload;');
  return [
    '/*\n * Hertz EMEA | ' + view.title + ' | ' + config.release +
    '\n * Generated file. Edit sfmc/src/pages/' + id + '/ and sfmc/src/shared/.' +
    '\n * Rebuild with node scripts/build-pages.mjs. Keep deployment credentials private.' +
    '\n * Sources | ' + Object.values(de).join(', ') +
    '\n * ' + view.rule +
    '\n * 01 Access   02 Settings   03 Reader   04 SFMC adapter   05 JSON' +
    '\n * 06 Styles   07 Markup     08 Browser  09 CSV            10 Start\n */',
    block('01 / Authorise before any lookup', shared('access')),
    block('02 / Configuration', "var VIEW = '" + id + "';\nvar CONFIG = " + json(settings) + ';'),
    block('03 / Read one published run', 'function loadHertzReport(adapter, config, page, authorised) {\n'
      + indent(reader.join('\n\n')) + '\n}'),
    block('04 / Native Marketing Cloud functions', shared('adapter')),
    ...(id === 'campaigns' ? [read('pages/campaigns/rankings.js')] : []),
    block('05 / Safe handover to the browser', shared('serialise'))
  ].join('\n\n');
}

function browser(id, recipe) {
  const page = name => read('pages/' + id + '/' + name);
  const shared = name => block('Shared / ' + name, read('shared/browser/' + name + '.js'));
  const constants = {
    MARKETS: config.markets, AUDIENCES: config.audiences, PAGES: links, STALE_AFTER_HOURS: config.staleHours
  };
  if (id === 'engagement') {
    // The Engagement selectors iterate over the labels directly. Never offer UNKNOWN.
    for (const key of ['MARKETS', 'AUDIENCES']) {
      const {UNKNOWN, ...choices} = constants[key];
      constants[key] = choices;
    }
  } else {
    constants.TIERS = config.tiers;
    if (config.views[id].area === 'EMAIL_BAU') constants.STAGES = config.stages;
  }
  const parts = [
    "'use strict';", block('08 / Display and interaction', Object.entries(constants)
      .map(([key, value]) => 'const ' + key + ' = ' + json(value) + ';').join('\n')),
    shared('format'), shared('dialog'), ...recipe.browser.map(shared), block('Render / ' + id, page('render.js'))
  ];
  if (id !== 'engagement') {
    const paragraphs = page('definitions.html')
      .replace(/{{(email|ga4|audience)}}/g, (_, part) => read('shared/definitions/' + part + '.html'))
      .split('\n').map(line => '    ' + JSON.stringify(line));
    parts.push("function definitions() {\n  text('dialog-title', 'Metric definitions');\n" +
      "  html('dialog-body', [\n" + paragraphs.join(',\n') + "\n  ].join(''));\n  openReportDialog();\n}");
  }
  parts.push(shared('csv'), block('09 / CSV columns for ' + id, page('export.js')),
    block('10 / Start this view', page('init.js')));
  return parts.join('\n\n');
}

function markup(id) {
  const nav = expected.map(key => {
    const {file, label} = config.views[key];
    const selected = key === id ? ' aria-current="page" class="active"' : '';
    return '    <a href="' + urls[key] + '" data-page-link="' + file + '"' + selected + '>' + label + '</a>';
  });
  const sidebar = read('shared/sidebar.html')
    .replace('{{navigation}}', '<nav class="nav" aria-label="Report sections">\n' + nav.join('\n') + '\n  </nav>')
    .replace('{{home}}', urls.overview)
    .replace('{{logo}}', read('shared/logo.base64'));
  return sidebar + '\n' + read('pages/' + id + '/body.html');
}

export function assemble(id) {
  const view = config.views[id], recipe = recipes[id];
  const ssjs = server(id, view, recipe), js = browser(id, recipe);
  for (const code of [ssjs, js]) {
    new Script(code, {filename: view.file});
    assert(!/<\/script\b/i.test(code), 'Unexpected script end in ' + id);
  }
  const css = ['dashboard', ...recipe.styles].map(name => read(name === 'page'
    ? 'pages/' + id + '/styles.css' : 'shared/styles/' + name + '.css')).join('\n\n');
  const text = read('shell.html').replace(/{{(\w+)}}/g, (_, token) => {
    const slots = {ssjs, id, title: view.title, css, body: markup(id), js};
    assert(Object.hasOwn(slots, token), 'Unknown template token ' + token);
    return slots[token];
  }) + '\n';
  assert.equal(text.split('REPLACE_WITH_PRIVATE_GATEWAY_KEY').length, 2);
  assert(!/\b[a-f0-9]{64}\b/i.test(text), 'Unexpected private value');
  return {file: 'reporting-dashboard-' + view.file, view: id, text, sha256: sha256(text)};
}

export function build() {
  assert.deepEqual(Object.keys(config.views), expected);
  assert.equal(new Set(Object.values(urls)).size, 5);
  assert.equal(Object.keys(links).length, 5);
  assert(Object.values(urls).every(url => /^https:\/\/[\w.-]+\/[\w/-]*$/.test(url)));
  const pages = expected.map(assemble);
  mkdirSync(output, {recursive:true});
  const extras = readdirSync(output).filter(f => f.endsWith('.html') && !pages.some(p => p.file === f));
  assert(!extras.length, 'Unexpected HTML in output. Check the release inventory.');
  // Preserve any direct emergency edit until it has been reconciled with the editable source.
  const manifest = join(output,'snapshot.json');
  const prior = existsSync(manifest) ? JSON.parse(readFileSync(manifest,'utf8')).pages : [];
  for (const {file, sha256: next} of pages) {
    const path=join(output,file);
    if (!existsSync(path)) continue;
    const current=sha256(readFileSync(path));
    const saved=prior.find(p=>p.file===file);
    assert(current===next || current===saved?.sha256,
      'Direct changes in '+file+'. Preserve a private copy and reconcile the change before rebuilding.');
  }
  for (const {file, text} of pages) writeFileSync(join(output,file),text);
  const snapshot = {
    release: config.release, source: 'Generated from sfmc/src. Publication is tracked separately.',
    normalisation: 'Only the private gateway value is replaced.',
    pages: pages.map(({file, view, sha256}) => ({file, view, sha256}))
  };
  writeFileSync(join(output, 'snapshot.json'), JSON.stringify(snapshot,null,2)+'\n');
  console.log('Built ' + pages.length + ' standalone pages for ' + config.release);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) build();
