#!/usr/bin/env node
/**
 * Runs before `firebase deploy --only hosting` (firebase.json predeploy).
 * Refuses to publish the legal pages while any [BRACKETED] placeholder is left,
 * so a draft can't go live by accident. Pages in firebase.json's hosting "ignore" list
 * aren't published, so they aren't checked: take a page off that list to publish it.
 */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const { ignore = [] } = require('../firebase.json').hosting;
const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.html') && !ignore.includes(f));
const problems = [];
for (const file of pages) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const found = [...new Set(text.match(/\[[A-Z][A-Z ]{2}[^\]]*\]/g) || [])];
  if (found.length) problems.push(`${file}: ${found.join(', ')}`);
}
if (problems.length) {
  console.error('Legal pages still contain placeholders — fill them in before deploying:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log(`No placeholders left. Publishing: ${pages.join(', ')}`);
