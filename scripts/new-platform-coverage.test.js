const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const load = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'));

test('current catalog uses unique slugs and valid entity references', () => {
  const platforms = load('platforms.json').platforms,
    plans = load('plans.json').plans,
    models = load('models.json').models;
  assert.ok(platforms.length && plans.length && models.length);
  for (const records of [platforms, plans, models]) {
    assert.equal(new Set(records.map((record) => record.slug)).size, records.length);
  }
  const modelSlugs = new Set(models.map((model) => model.slug));
  const platformSlugs = new Set(platforms.map((platform) => platform.slug));
  for (const plan of plans) {
    assert.ok(platformSlugs.has(plan.platformSlug), `${plan.slug}: ${plan.platformSlug}`);
    for (const relation of plan.planModels) {
      assert.ok(modelSlugs.has(relation.modelSlug), `${plan.slug}: ${relation.modelSlug}`);
    }
  }
});
