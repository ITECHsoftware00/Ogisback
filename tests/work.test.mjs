import test from 'node:test';
import assert from 'node:assert/strict';
const work = await import('../src/lib/work.js').catch(()=>({}));
test('Work view URLs are shareable and unknown sections fall back safely',()=>{
 assert.equal(typeof work.workHref,'function');
 assert.equal(work.workHref('orders'),'/creator/work?view=orders');
 assert.equal(work.getWorkView('messages'),'campaigns');
 assert.equal(work.getWorkView('pitch'),'pitch');
 assert.equal(work.getWorkView('unexpected'),'campaigns');
});
test('Work sidebar stays active for each legacy detail route without matching unrelated routes',()=>{
 assert.equal(typeof work.isCreatorWorkPath,'function');
 for(const path of ['/creator/work','/creator/campaigns/123','/creator/orders/123','/creator/pitch']) assert.equal(work.isCreatorWorkPath(path),true,path);
 for(const path of ['/brand/orders','/creator/messages/123','/creator/withdraw','/creator/orders-extra'])assert.equal(work.isCreatorWorkPath(path),false,path);
});
test('order filters combine status and a trimmed case-insensitive brand search',()=>{
 assert.equal(typeof work.filterWorkOrders,'function');
 const rows=[{id:1,title:'Video',brandName:'North Studio',status:'active'},{id:2,title:'Photo',brandName:'North Studio',status:'completed'},{id:3,title:null,brandName:null,status:'active'}];
 assert.deepEqual(work.filterWorkOrders(rows,'active',' NORTH ').map(o=>o.id),[1]);
});
test('pitch validation rejects whitespace, overlong messages and invalid rates',()=>{
 assert.equal(typeof work.validatePitch,'function');
 const valid={brand:'b',subject:'An idea',message:'A tailored proposal',rate:''};
 assert.equal(work.validatePitch(valid),'');
 assert.match(work.validatePitch({...valid,subject:'  '}),/subject/i);
 assert.match(work.validatePitch({...valid,message:'x'.repeat(5001)}),/5,000/);
 assert.match(work.validatePitch({...valid,rate:'-5'}),/rate/i);
 assert.match(work.validatePitch({...valid,rate:'abc'}),/rate/i);
});
test('application rate is optional but must be a finite nonnegative number',()=>{
 assert.equal(typeof work.validateApplication,'function');
 assert.equal(work.validateApplication('A thoughtful pitch',''),'');
 assert.equal(work.validateApplication('A thoughtful pitch','0'),'');
 assert.match(work.validateApplication(' ','100'),/pitch/i);
 assert.match(work.validateApplication('A thoughtful pitch','Infinity'),/rate/i);
});
