// Copies demo-data/dataset.json into src/lib/sampleData.js, so the in-app
// "Load sample project" button and the load-demo.mjs script load the same data.
// Run after editing dataset.json:  npm run sync-sample

import { readFileSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../../demo-data/dataset.json', import.meta.url)));
const out = `// The infusion pump sample that the "Load sample project" page loads.
// Generated from demo-data/dataset.json by scripts/sync-sample.mjs, so Forge
// bundles it with the app. Don't edit by hand: edit dataset.json, then run
//   npm run sync-sample
// A test fails if the two drift apart.

const sample = ${JSON.stringify(data, null, 2)};

export default sample;
`;
writeFileSync(new URL('../src/lib/sampleData.js', import.meta.url), out);
console.log('src/lib/sampleData.js updated');
