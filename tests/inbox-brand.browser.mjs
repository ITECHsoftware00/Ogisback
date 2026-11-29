async(page)=>{
 const user={id:'00000000-0000-0000-0000-000000000001',email:'preview@example.test',aud:'authenticated',role:'authenticated',user_metadata:{name:'Alex Morgan'}};
 const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test-signature';
 await page.addInitScript(({user,token})=>localStorage.setItem('sb-dbhwfsgjdqjbvtbpotdw-auth-token',JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})),{user,token});

 const names=['North Studio','Field & Form','Bloom Beauty','Atlas Coffee','Sunday Goods'];
 const conversations=names.map((name,i)=>({id:'conversation-'+i,brand_id:user.id,creator_id:'creator-'+i,creator_profiles:{name,avatar_url:null},unread_brand:i===0?2:i===2?1:0,unread_creator:0,last_message:['We loved your portfolio. Could we talk about our next launch?','The moodboard looks great, thank you!','Are you available for a skincare collaboration?','Thanks for sharing the first edit.','Looking forward to working together.'][i],last_message_at:'2026-11-21T10:00:00Z'}));
 const messages=conversations.map((c,i)=>({id:'message-'+i,conversation_id:c.id,sender_id:c.creator_id,sender_role:'creator',body:c.last_message,created_at:'2026-11-21T10:00:00Z'}));
 let failSend=false;let delaySend=false;let releaseSend;const sent=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*.supabase.co/**',async route=>{const req=route.request();const url=new URL(req.url());const path=url.pathname;let body=[];
 if(path.includes('/auth/v1/'))body=user;
 else if(path.includes('/rest/v1/creator_profiles'))body=[];
 else if(path.includes('/rest/v1/profiles'))body={id:user.id,role:'brand',plan:'free',profile_complete:true};
 else if(path.includes('/rest/v1/brand_profiles'))body={id:user.id,name:'North Studio',slug:'north-studio'};
 else if(path.includes('/rpc/mark_inbox_read')){const data=req.postDataJSON();conversations.find(c=>c.id===data.p_conversation_id).unread_brand=0;body=null;}
 else if(path.includes('/rest/v1/conversations'))body=url.searchParams.has('id')?conversations.find(c=>'eq.'+c.id===url.searchParams.get('id')):conversations;
 else if(path.includes('/rest/v1/messages')){if(req.method()==='POST'){if(failSend)return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Simulated failure'})});if(delaySend)await new Promise(resolve=>{releaseSend=resolve;});body={...req.postDataJSON(),id:'sent-'+sent.length,created_at:new Date().toISOString()};sent.push(body);messages.push(body);}else body=messages.filter(m=>'eq.'+m.conversation_id===url.searchParams.get('conversation_id')).reverse();}
 await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 if(page.routeWebSocket)await page.routeWebSocket('**/*.supabase.co/**',s=>s.close());

 await page.setViewportSize({width:1440,height:960});await page.goto('http://127.0.0.1:4174/brand/messages/conversation-0');await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).waitFor();await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).fill('Thanks for sharing your idea.');await page.getByRole('button',{name:'Send message',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#inbox-reply')?.value==='');if(sent.length!==1||sent[0].sender_role!=='brand'||sent[0].sender_id!==user.id)throw Error('Brand sender identity incorrect');await page.getByLabel('Close inbox',{exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});if(!page.url().includes('/brand/dashboard'))throw Error('Wrong underlying dashboard');if(errors.length)throw Error(errors.join(';'));return {passed:true,checks:['brand legacy inbox link','creator contact list','brand reply identity','close to dashboard'],backend:'Mocked only'};
}