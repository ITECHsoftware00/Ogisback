async(page)=>{
 const user={id:'00000000-0000-0000-0000-000000000001',email:'preview@example.test',aud:'authenticated',role:'authenticated',user_metadata:{name:'Alex Morgan'}};
 const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test-signature';
 await page.addInitScript(({user,token})=>localStorage.setItem('sb-dbhwfsgjdqjbvtbpotdw-auth-token',JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user})),{user,token});
 const brand={id:'brand-one',name:'North Studio',industry:'Lifestyle',logo_url:null};
 const campaigns=[{id:'campaign-one',brand_id:brand.id,title:'Everyday stories, extraordinary style',description:'Create an honest, behind-the-scenes look at our new everyday collection. Bring your own perspective and tell a story your audience will connect with.',budget_min:500,budget_max:1500,niche:['Lifestyle','Fashion'],platforms:['Instagram','TikTok'],status:'active',deadline:'2026-11-30T23:59:59Z',applicant_count:12,deliverables:['One short video','Three lifestyle photos'],brand_profiles:brand},{id:'campaign-two',brand_id:brand.id,title:'A fresh perspective on city life',description:'Share the places, people and little moments that inspire you. We are looking for creators with a distinctive visual voice.',budget_min:800,budget_max:2000,niche:['Travel','Photography'],platforms:['Instagram'],status:'active',deadline:'2026-12-05T23:59:59Z',applicant_count:8,brand_profiles:{...brand,name:'Field & Form'}}];
 let applications=[];
 const orders=[{id:'order-one',brand_id:brand.id,title:'Autumn collection launch',amount:1200,status:'active',due_date:'2026-11-28',deliverables:['Instagram reel','Three story frames'],brand_profiles:brand},{id:'order-two',brand_id:brand.id,title:'Behind the studio',amount:750,status:'completed',due_date:'2026-11-10',deliverables:['Short-form video'],brand_profiles:{...brand,name:'Field & Form'}}];
 const conversation={id:'conversation-one',brand_id:brand.id,creator_id:user.id,last_message:'Love the direction. Shall we talk through the next steps?',last_message_at:'2026-11-19T03:00:00Z',unread_count:2,brand_profiles:brand};
 let failMessage=false,failOrders=false; const sent=[];
 await page.route('**/*.supabase.co/**',async route=>{
  const req=route.request();const url=new URL(req.url());const path=url.pathname;let body=[];
  if(path.includes('/auth/v1/'))body=user;
  else if(path.includes('/rest/v1/creator_profiles'))body={id:user.id,name:'Alex Morgan',username:'alex-preview'};
  else if(path.includes('/rest/v1/profiles'))body={id:user.id,role:'creator',plan:'free',profile_complete:true};
  else if(path.includes('/rest/v1/brand_profiles'))body=[brand,{...brand,id:'brand-two',name:'Field & Form'}];
  else if(path.includes('/rest/v1/campaign_applications')){if(req.method()==='POST'){body={...req.postDataJSON(),id:'application-one',status:'pending',campaigns:campaigns[0]};applications.push(body);}else body=applications;}
  else if(path.includes('/rest/v1/campaigns'))body=url.searchParams.has('id')?campaigns.find(c=>'eq.'+c.id===url.searchParams.get('id')):campaigns;
  else if(path.includes('/rest/v1/orders')){if(failOrders)return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Simulated order fetch failure'})});body=url.searchParams.has('id')?orders.find(o=>'eq.'+o.id===url.searchParams.get('id')):orders;}
  else if(path.includes('/rest/v1/conversations'))body=url.searchParams.has('id')||url.searchParams.has('brand_id')?conversation:[conversation];
  else if(path.includes('/rest/v1/messages')){if(req.method()==='POST'){if(failMessage)return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Simulated message failure'})});body={...req.postDataJSON(),id:'sent-message',created_at:new Date().toISOString()};sent.push(body);}else body=[];}
  else if(path.includes('escrow'))body=null;
  await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
 });
 if(page.routeWebSocket)await page.routeWebSocket('**/*.supabase.co/**',socket=>socket.close());
 await page.setViewportSize({width:1440,height:960});
 await page.goto('http://127.0.0.1:4174/creator/campaigns');
 await page.waitForURL('**/creator/work?view=campaigns');
 await page.locator('.work-campaign-card').first().waitFor();
 const nav=page.getByRole('navigation',{name:'Work sections'});
 if(await nav.getByRole('link').count()!==3)throw Error('Missing work options');
 if(await page.locator('.dashboard-nav-link.active').innerText()!=='Work2') {const text=await page.locator('.dashboard-nav-link.active').innerText();if(!text.startsWith('Work'))throw Error('Sidebar Work not active');}
 await page.screenshot({path:'.playwright-mcp/work-campaigns-desktop.png',fullPage:true});
 await page.getByLabel('Search campaigns').fill('everyday');
 await nav.getByRole('link',{name:/Orders/}).click();
 await page.locator('.work-order-row').first().waitFor();
 await page.getByLabel('Order status').selectOption('completed');
 if(await page.locator('.work-order-row').count()!==1)throw Error('Order filter failed');
 await nav.getByRole('link',{name:/Campaigns/}).click();
 if(await page.getByLabel('Search campaigns').inputValue()!=='everyday')throw Error('Tab switch lost campaign search');
 await page.getByRole('button',{name:'Apply now',exact:true}).click();
 await page.getByRole('dialog').getByLabel('Your pitch',{exact:true}).fill('A test application with a specific creative idea.');
 await page.getByRole('button',{name:'Submit application',exact:true}).click();
 await page.getByRole('button',{name:'Applied',exact:true}).waitFor();
 if(applications.length!==1)throw Error('Application not submitted exactly once');
 await nav.getByRole('link',{name:/Orders/}).click();
 if(await page.getByLabel('Order status').inputValue()!=='completed')throw Error('Order filter lost');
 await page.getByLabel('Order status').selectOption('all');
 await page.locator('.work-order-row').first().click();
 await page.getByRole('heading',{name:'Autumn collection launch',exact:true}).waitFor();
 if(await nav.getByRole('link').count()!==3)throw Error('Detail page lost work navigation');
 await nav.getByRole('link',{name:/Pitch Brands/}).click();
 await page.getByLabel('Choose a brand',{exact:true}).selectOption(brand.id);
 await page.getByLabel('Subject',{exact:true}).fill('A studio collaboration');
 await page.getByLabel('Your pitch',{exact:true}).fill('A tailored creative proposal for the new collection.');
 await nav.getByRole('link',{name:/Campaigns/}).click();
 await nav.getByRole('link',{name:/Pitch Brands/}).click();
 if(await page.getByLabel('Subject',{exact:true}).inputValue()!=='A studio collaboration')throw Error('Unsent pitch lost on tab switch');
 const metrics=[];
 for(const width of [1440,768,390]){await page.setViewportSize({width,height:960});await page.screenshot({path:'.playwright-mcp/work-pitch-'+width+'.png',fullPage:true});metrics.push(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth})));}
 await page.evaluate(()=>{document.documentElement.classList.add('dark');window.confirm=()=>false;});
 await page.screenshot({path:'.playwright-mcp/work-pitch-dark.png',fullPage:true});
 await page.locator('.work-recent-conversation').first().click();
 await page.getByLabel('Close inbox',{exact:true}).click();
 if(await page.getByLabel('Subject',{exact:true}).inputValue()!=='A studio collaboration')throw Error('Opening inbox lost pitch');
 await page.evaluate(()=>document.documentElement.classList.remove('dark'));
 failMessage=true;
 await page.getByRole('button',{name:'Send pitch',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Simulated message failure'}).waitFor();
 if(await page.getByLabel('Your pitch',{exact:true}).inputValue()!=='A tailored creative proposal for the new collection.')throw Error('Failed pitch lost input');
 failMessage=false;
 await page.getByRole('button',{name:'Send pitch',exact:true}).click();
 await page.waitForURL('**/creator/work?view=pitch&inbox=conversation-one');
 await page.getByLabel('Close inbox',{exact:true}).click();
 if(sent.length!==1||!sent[0].body.includes('A studio collaboration'))throw Error('Wrong pitch payload');
 await nav.getByRole('link',{name:/Orders/}).click();
 failOrders=true;
 await page.reload();await page.getByRole('alert').filter({hasText:'could not load your orders'}).waitFor();
 failOrders=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await page.locator('.work-order-row').first().waitFor();
 await nav.getByRole('link',{name:/Campaigns/}).click();await page.getByLabel('Search campaigns').fill('');
 for(const width of [1440,768,390]){await page.setViewportSize({width,height:960});await page.screenshot({path:'.playwright-mcp/work-campaigns-'+width+'.png',fullPage:true});metrics.push(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth})));}
 if(metrics.some(m=>m.overflow))throw Error('Horizontal overflow');
 return {passed:true,metrics,checks:['legacy route redirect','persistent work navigation','retained campaign search/order filters','application form','order detail','retained pitch','inbox preserves pitch','failed pitch recovery','successful pitch opens conversation','load error retry','responsive light/dark layouts'],backend:'All backend calls intercepted; no real applications or messages sent.'};
}
