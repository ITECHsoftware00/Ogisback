import test from 'node:test';
import assert from 'node:assert/strict';
import { unreadFor, inboxUrl, mergeMessages, filterConversations } from '../src/lib/inbox.js';
test('unread counts belong to the active role',()=>{assert.equal(unreadFor({unread_creator:3,unread_brand:7},'creator'),3);assert.equal(unreadFor({unread_creator:3,unread_brand:7},'brand'),7);assert.equal(unreadFor({},'creator'),0);});
test('opening inbox preserves current filters and closing removes only inbox',()=>{assert.equal(inboxUrl('/creator/work','?view=orders','c1'),'/creator/work?view=orders&inbox=c1');assert.equal(inboxUrl('/creator/work','?view=orders&inbox=c1',null),'/creator/work?view=orders');});
test('realtime and send response merge without duplicates in chronological order',()=>{assert.deepEqual(mergeMessages([{id:'b',created_at:'2026-11-02'}],[{id:'a',created_at:'2026-11-01'},{id:'b',created_at:'2026-11-02'}]).map(x=>x.id),['a','b']);});
test('conversation search combines name and unread filter',()=>{const c=[{id:1,brand_profiles:{name:'North Studio'},unread_creator:1},{id:2,brand_profiles:{name:'Field'},unread_creator:0}];assert.deepEqual(filterConversations(c,'creator',' NORTH ',true).map(x=>x.id),[1]);});
