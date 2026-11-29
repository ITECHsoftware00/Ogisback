import test from 'node:test';
import assert from 'node:assert/strict';
const posts = await import('../src/lib/posts.js').catch(() => ({}));
const rows = [
 {id:'a',caption:'Studio shoot',type:'photo',status:'published'},
 {id:'b',caption:'Studio notes',type:'text',status:'draft'},
 {id:'c',caption:'Evening',type:'reel',status:null},
 {id:'d',caption:null,type:'video',status:'archived'},
];
test('search combines status and type without losing text-only drafts', () => {
 assert.equal(typeof posts.filterPosts,'function');
 assert.deepEqual(posts.filterPosts(rows,{status:'draft',type:'text',query:' STUDIO '}).map(p=>p.id),['b']);
 assert.deepEqual(posts.filterPosts(rows,{status:'published',type:'all',query:''}).map(p=>p.id),['a','c']);
});
test('counts exclude drafts and unknown states from published',()=>{
 assert.equal(typeof posts.countPostStatuses,'function');
 assert.deepEqual(posts.countPostStatuses(rows),{all:4,published:2,draft:1});
});
test('media classification supports text, photos, videos and mixed carousels',()=>{
 assert.equal(typeof posts.detectPostType,'function');
 assert.equal(posts.detectPostType([]),'text');
 assert.equal(posts.detectPostType([{type:'image/png'}]),'photo');
 assert.equal(posts.detectPostType([{type:'video/mp4'}]),'reel');
 assert.equal(posts.detectPostType([{type:'image/png'},{type:'video/mp4'}]),'carousel');
});
test('reject unsupported and oversized files before uploading',()=>{
 assert.equal(typeof posts.validatePostFiles,'function');
 assert.equal(posts.validatePostFiles([{name:'ok.png',type:'image/png',size:20*1024*1024}]),'');
 assert.match(posts.validatePostFiles([{name:'big.png',type:'image/png',size:20*1024*1024+1}]),/20 MB/);
 assert.match(posts.validatePostFiles([{name:'big.mp4',type:'video/mp4',size:200*1024*1024+1}]),/200 MB/);
 assert.match(posts.validatePostFiles([{name:'bad.pdf',type:'application/pdf',size:10}]),/image or video/);
});
test('empty posts cannot publish; text or media alone can',()=>{
 assert.equal(typeof posts.validatePost,'function');
 assert.match(posts.validatePost({caption:'  ',files:[]}),/Add/);
 assert.equal(posts.validatePost({caption:'Hello',files:[]}), '');
 assert.equal(posts.validatePost({caption:'',files:[{type:'image/png'}]}), '');
 assert.match(posts.validatePost({caption:'x'.repeat(2201),files:[]}),/2,200/);
});
test('publishing waits for uploads and preserves media order in the saved payload',async()=>{
 assert.equal(typeof posts.savePostSubmission,'function');
 let payload; const files=[{name:'first.png',type:'image/png'},{name:'second.mp4',type:'video/mp4'}];
 const result=await posts.savePostSubmission({creatorId:'creator',files,caption:' Hello ',tags:['studio'],location:'London',asDraft:false},{upload:async(_,file)=>'https://media/'+file.name,create:async value=>{payload=value;return {id:'saved'};}});
 assert.deepEqual(result,{id:'saved'});
 assert.deepEqual(payload.mediaUrls,['https://media/first.png','https://media/second.mp4']);
 assert.equal(payload.type,'carousel'); assert.equal(payload.status,'published'); assert.equal(payload.caption,'Hello');
 assert.equal(payload.thumbnailUrl,'https://media/first.png');
});
test('a text draft saves without uploading and a video is not used as an image cover',async()=>{
 assert.equal(typeof posts.savePostSubmission,'function');
 let payload; const deps={upload:async()=>{throw new Error('unexpected upload');},create:async value=>{payload=value;return value;}};
 await posts.savePostSubmission({creatorId:'creator',files:[],caption:'Draft',asDraft:true},deps);
 assert.equal(payload.status,'draft'); assert.equal(payload.type,'text'); assert.equal(payload.mediaUrl,null);
 await posts.savePostSubmission({creatorId:'creator',files:[{type:'video/mp4'}],caption:''},{upload:async()=>'/movie.mp4',create:async value=>{payload=value;return value;}});
 assert.equal(payload.thumbnailUrl,null);
});
test('failed upload never creates a post; persistence errors propagate',async()=>{
 assert.equal(typeof posts.savePostSubmission,'function');
 let saved=false;
 await assert.rejects(posts.savePostSubmission({creatorId:'creator',files:[{type:'image/png'}],caption:''},{upload:async()=>{throw new Error('Upload failed');},create:async()=>{saved=true;}}),/Upload failed/);
 assert.equal(saved,false);
 await assert.rejects(posts.savePostSubmission({creatorId:'creator',files:[],caption:'Hello'},{upload:async()=>{},create:async()=>{throw new Error('Save failed');}}),/Save failed/);
});

test('Ogg video in a saved mixed carousel remains playable media',()=>{
 assert.deepEqual(posts.mediaFromPost({type:'carousel',media_urls:['/photo.jpg','/clip.ogv']}),[{url:'/photo.jpg',type:'image'},{url:'/clip.ogv',type:'video'}]);
});
