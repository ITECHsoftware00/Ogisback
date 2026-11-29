async(page)=>{
 const user={id:'00000000-0000-0000-0000-000000000001',email:'preview@example.test',aud:'authenticated',role:'authenticated',user_metadata:{name:'Alex Morgan'}};
 const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test-signature';
 await page.addInitScript(({user,token})=>localStorage.setItem('sb-dbhwfsgjdqjbvtbpotdw-auth-token',JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})),{user,token});

 const names=['North Studio','Field & Form','Bloom Beauty','Atlas Coffee','Sunday Goods'];
 const conversations=names.map((name,i)=>({id:'conversation-'+i,creator_id:user.id,brand_id:'brand-'+i,brand_profiles:{name,logo_url:null},unread_creator:i===0?2:i===2?1:0,unread_brand:0,last_message:['We loved your portfolio. Could we talk about our next launch?','The moodboard looks great, thank you!','Are you available for a skincare collaboration?','Thanks for sharing the first edit.','Looking forward to working together.'][i],last_message_at:'2026-11-21T10:00:00Z'}));
 const messages=conversations.map((c,i)=>({id:'message-'+i,conversation_id:c.id,sender_id:c.brand_id,sender_role:'brand',body:c.last_message,created_at:'2026-11-21T10:00:00Z'}));
 let failSend=false;let delaySend=false;let releaseSend;const sent=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*.supabase.co/**',async route=>{const req=route.request();const url=new URL(req.url());const path=url.pathname;let body=[];
 if(path.includes('/auth/v1/'))body=user;
 else if(path.includes('/rest/v1/creator_profiles'))body={id:user.id,name:'Alex Morgan',username:'alex-preview'};
 else if(path.includes('/rest/v1/profiles'))body={id:user.id,role:'creator',plan:'free',profile_complete:true};
 else if(path.includes('/rest/v1/brand_profiles'))body=conversations.map(c=>({id:c.brand_id,...c.brand_profiles}));
 else if(path.includes('/rpc/mark_inbox_read')){const data=req.postDataJSON();conversations.find(c=>c.id===data.p_conversation_id).unread_creator=0;body=null;}
 else if(path.includes('/rest/v1/conversations'))body=url.searchParams.has('id')?conversations.find(c=>'eq.'+c.id===url.searchParams.get('id')):conversations;
 else if(path.includes('/rest/v1/messages')){if(req.method()==='POST'){if(failSend)return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Simulated failure'})});if(delaySend)await new Promise(resolve=>{releaseSend=resolve;});body={...req.postDataJSON(),id:'sent-'+sent.length,created_at:new Date().toISOString()};sent.push(body);messages.push(body);}else body=messages.filter(m=>'eq.'+m.conversation_id===url.searchParams.get('conversation_id')).reverse();}
 await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 if(page.routeWebSocket)await page.routeWebSocket('**/*.supabase.co/**',s=>s.close());
 await page.setViewportSize({width:1440,height:960});await page.goto('http://127.0.0.1:4174/creator/work?view=orders');
 await page.locator('.inbox-launcher').waitFor();
 if(await page.getByRole('navigation',{name:'Work sections'}).getByRole('link').count()!==3)throw Error('Work still includes Messages');
 await page.locator('.inbox-launcher').click();await page.locator('.inbox-conversation').first().waitFor();
 if(await page.locator('.inbox-conversation').count()!==5)throw Error('Missing conversations');
 await page.getByRole('button',{name:/Unread/}).click();if(await page.locator('.inbox-conversation').count()!==2)throw Error('Unread filter failed');
 await page.getByRole('button',{name:'All messages',exact:true}).click();await page.getByLabel('Search conversations').fill('Atlas');if(await page.locator('.inbox-conversation').count()!==1)throw Error('Search failed');await page.getByLabel('Search conversations').fill('');
 await page.locator('.inbox-conversation').first().click();await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).waitFor();
 await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).fill('I would love to hear more about your launch.');
 await page.screenshot({path:'.playwright-mcp/inbox-desktop.png',fullPage:true});
 await page.locator('.inbox-conversation').nth(1).click();await page.getByRole('textbox',{name:'Reply to Field & Form',exact:true}).waitFor();await page.locator('.inbox-conversation').first().click();
 if(await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).inputValue()!=='I would love to hear more about your launch.')throw Error('Draft lost across conversations');
 await page.getByLabel('Close inbox',{exact:true}).click();if(!page.url().endsWith('view=orders'))throw Error('Closing did not preserve underlying page');await page.locator('.inbox-launcher').click();await page.locator('.inbox-conversation').first().click();
 if(await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).inputValue()!=='I would love to hear more about your launch.')throw Error('Draft lost after closing');
 failSend=true;await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByRole('alert').filter({hasText:'not sent'}).waitFor();if(!(await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).inputValue()))throw Error('Failure lost reply');
 failSend=false;delaySend=true;await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByLabel('Close inbox',{exact:true}).click();await page.locator('.inbox-launcher').click();await page.locator('.inbox-conversation').first().click();await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).waitFor();if(!await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).isDisabled())throw Error('Pending reply unlocked after reopen');if(!releaseSend)throw Error('Send never started');releaseSend();delaySend=false;await page.waitForFunction(()=>document.querySelector('#inbox-reply')?.value==='');if(sent.length!==1)throw Error('Duplicate send');
 const metrics=[];for(const width of [768,390]){await page.setViewportSize({width,height:844});await page.screenshot({path:'.playwright-mcp/inbox-'+width+'.png',fullPage:true});metrics.push(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth})));}
 await page.getByRole('button',{name:'Back to conversations',exact:true}).click();await page.screenshot({path:'.playwright-mcp/inbox-mobile-list.png',fullPage:true});await page.locator('.inbox-conversation').nth(2).click();await page.getByRole('textbox',{name:'Reply to Bloom Beauty',exact:true}).waitFor();
 await page.evaluate(()=>document.documentElement.classList.add('dark'));await page.screenshot({path:'.playwright-mcp/inbox-dark.png',fullPage:true});await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'hidden'});
 await page.goto('http://127.0.0.1:4174/creator/messages/conversation-0');await page.getByRole('textbox',{name:'Reply to North Studio',exact:true}).waitFor();if(!page.url().includes('/creator/dashboard?inbox=conversation-0'))throw Error('Legacy route failed');
 if(errors.length)throw Error(errors.join(';'));if(metrics.some(m=>m.overflow))throw Error('Horizontal overflow');return {passed:true,conversations:5,metrics,checks:['three Work sections','search/unread filter','read and reply','drafts survive switch and close','failure recovery','single submission across close/reopen','mobile back','Escape','legacy redirect'],backend:'All requests mocked; no real messages sent.'};
}
