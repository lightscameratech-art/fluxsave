const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../desktop/main.cjs'), 'utf8');
const functions = source.slice(source.indexOf('function versionParts'), source.indexOf('async function checkForAppUpdate'));
test('version ordering is numeric', () => {
  const ctx = vm.createContext({process:{platform:'darwin',arch:'arm64'}});
  vm.runInContext(functions,ctx);
  assert.equal(ctx.isNewerVersion('1.10.0','1.9.0'),true);
  assert.equal(ctx.isNewerVersion('1.5.1','1.5.1'),false);
  assert.equal(ctx.isNewerVersion('1.4.0','1.5.1'),false);
});
test('Intel Mac never receives arm64 installer', () => {
  const ctx = vm.createContext({process:{platform:'darwin',arch:'x64'}});
  vm.runInContext(functions,ctx);
  assert.equal(ctx.updateAssetForRelease({assets:[{name:'FluxSave-1.5.2-Mac-arm64.dmg'}]}),undefined);
  assert.equal(ctx.updateAssetForRelease({assets:[{name:'FluxSave-universal.dmg'}]}).name,'FluxSave-universal.dmg');
});
test('Apple Silicon selects matching installer', () => {
  const ctx = vm.createContext({process:{platform:'darwin',arch:'arm64'}});
  vm.runInContext(functions,ctx);
  assert.equal(ctx.updateAssetForRelease({assets:[{name:'FluxSave-Intel.dmg'},{name:'FluxSave-arm64.dmg'}]}).name,'FluxSave-arm64.dmg');
});
