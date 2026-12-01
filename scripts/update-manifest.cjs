#!/usr/bin/env node
/* Coffee Lab — refresh updates/manifest.json from data/catalog.json.
   Sets catalogVersion (from the catalog), publishedAt (today), catalogUrl (the GitHub Pages copy)
   and checksum (SHA-256 of the catalog text as GitHub Pages serves it: LF line endings, no BOM).
   Usage: node scripts/update-manifest.cjs [--url <catalogUrl>] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const CATALOG = path.join(ROOT, 'data', 'catalog.json');
const MANIFEST = path.join(ROOT, 'updates', 'manifest.json');
const DEFAULT_URL = 'https://mahdiirannezhad.github.io/coffee_lab/data/catalog.json';

const urlArg = process.argv.indexOf('--url');
const catalogUrl = urlArg > -1 ? process.argv[urlArg + 1] : DEFAULT_URL;

// Git stores the file with LF endings, so hash the same text the browser receives.
const text = fs.readFileSync(CATALOG, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
const catalog = JSON.parse(text);
if (!catalog.catalogVersion) { console.error('✖ data/catalog.json has no catalogVersion'); process.exit(1); }

const previous = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8').replace(/^﻿/, '')) : {};
const manifest = {
  catalogVersion: catalog.catalogVersion,
  publishedAt: new Date().toLocaleDateString('sv-SE'), // local YYYY-MM-DD
  source: 'Coffee Lab — GitHub Pages',
  summary: previous.summary && !/نمونهٔ مانیفست/.test(previous.summary)
    ? previous.summary
    : 'کاتالوگ رسمی Coffee Lab روی GitHub Pages.',
  catalogUrl,
  checksum: crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
};

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`✔ updates/manifest.json → catalog ${manifest.catalogVersion}, sha256 ${manifest.checksum.slice(0, 12)}…`);
