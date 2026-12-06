import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyBmi } from '../src/domain/bmiCategory.ts';

test('adult BMI categories use exact thresholds and do not classify rounded values', () => {
  for (const [value, expected] of [[18.4999, 'underweight'], [18.5, 'normal'], [24.9999, 'normal'], [25, 'overweight'], [29.9999, 'overweight'], [30, 'obesity'], [45, 'obesity']]) {
    assert.equal(classifyBmi(value)?.id, expected);
  }
});
test('missing and invalid BMI values have no category', () => {
  for (const value of [null, 0, -1, NaN, Infinity, -Infinity]) assert.equal(classifyBmi(value), null);
});
