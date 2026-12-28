import test from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleNavigationItems } from '../client/src/components/navigationModel.js';

test('Admin sees every top-level menu while Guru does not see Settings', () => {
  const items=[{id:'dashboard'},{id:'calendar'},{id:'bank'},{id:'settings'}];
  assert.deepEqual(getVisibleNavigationItems(items,'admin'),items);
  assert.deepEqual(getVisibleNavigationItems(items,'teacher'),items.filter(item=>item.id!=='settings'));
});
