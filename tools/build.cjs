'use strict';

const {mkdirSync, readFileSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');
const {Script} = require('node:vm');

const root = resolve(__dirname, '..');
const read = file => readFileSync(resolve(root, file), 'utf8').replace(/\r\n/g, '\n');
const scripts = {
  DECODER: 'extension/pad.js',
  HAPTICS: 'extension/haptics.js',
  TOUCH: 'extension/touch.js',
  MAIN: 'demo/play.js'
};

function render(template, slots) {
  let html = read(template);
  for (const slot of slots) {
    const marker = '/*__' + slot + '__*/';
    const source = read(scripts[slot]);
    if (html.split(marker).length !== 2) {
      throw Error(template + ' must contain exactly one ' + marker);
    }
    if (!source.trim() || /<\/script/i.test(source)) {
      throw Error('Cannot embed ' + scripts[slot]);
    }
    html = html.replace(marker, () => source);
  }
  if (/\/\*__\w+__\*\//.test(html)) throw Error('Unresolved marker in ' + template);
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/gi)) {
    new Script(match[1], {filename: template});
  }
  return html;
}

function pages() {
  return {
    'ChartPad-Test.html': render('demo/padlab.html', ['TOUCH', 'HAPTICS', 'DECODER']),
    'ChartPad-Demo.html': render('demo/sandbox.html', ['DECODER', 'MAIN'])
  };
}

if (require.main === module) {
  const output = pages();
  const dir = resolve(root, 'dist');
  mkdirSync(dir, {recursive: true});
  for (const [name, html] of Object.entries(output)) {
    writeFileSync(resolve(dir, name), html);
    console.log('Built dist/' + name);
  }
}

module.exports = {pages};
