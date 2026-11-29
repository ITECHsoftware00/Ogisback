async (page) => {
  // Run with Playwright's browser_run_code_unsafe against a fresh isolated tab.
  // All Supabase requests are intercepted. No account data is read or written.
  const user = {id:'00000000-0000-0000-0000-000000000001',email:'preview@example.test',aud:'authenticated',role:'authenticated',user_metadata:{name:'Alex Morgan'}};
  const token = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test-signature';
  await page.addInitScript(({user,token}) => {
    localStorage.setItem('sb-dbhwfsgjdqjbvtbpotdw-auth-token',JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user}));
  },{user,token});
  let posts = [
    {id:'one',caption:'Behind the scenes: a new creative direction for the studio.',type:'text',status:'published',created_at:'2026-11-18T05:00:00Z',likes:24,views:187},
    {id:'two',caption:'Three things I learned on my latest brand collaboration.',type:'text',status:'draft',created_at:'2026-11-17T05:00:00Z',likes:0,views:0},
    {id:'three',caption:'A quiet moment between projects. Planning what comes next.',type:'text',status:'published',created_at:'2026-11-16T05:00:00Z',likes:12,views:96},
  ];
  let failSave=false;
  await page.route('**/*.supabase.co/**',async route=>{
    const request=route.request(); const url=new URL(request.url()); let body=[];
    if(url.pathname.includes('/auth/v1/'))body=user;
    else if(url.pathname.includes('/rest/v1/creator_profiles'))body={id:user.id,name:'Alex Morgan',username:'alex-preview'};
    else if(url.pathname.includes('/rest/v1/profiles'))body={id:user.id,role:'creator',plan:'free',profile_complete:true};
    else if(url.pathname.includes('/rest/v1/content_posts')) {
      if(request.method()==='POST') {
        if(failSave)return route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({message:'Simulated save failure'})});
        body={...request.postDataJSON(),id:'saved-test',created_at:'2026-11-18T06:00:00Z',likes:0,views:0}; posts.unshift(body);
      } else body=posts;
    }
    await route.fulfill({contentType:'application/json',body:JSON.stringify(body)});
  });
  if(page.routeWebSocket)await page.routeWebSocket('**/*.supabase.co/**',socket=>socket.close());
  await page.setViewportSize({width:1440,height:960});
  await page.goto('http://127.0.0.1:4174/creator/feed');
  await page.locator('.posts-row').first().waitFor();
  if(await page.locator('.posts-row').count()!==3)throw Error('Incorrect initial post count');
  await page.getByRole('button',{name:'Drafts 1',exact:true}).click();
  if(await page.locator('.posts-row').count()!==1)throw Error('Draft filter failed');
  await page.getByRole('button',{name:'All posts 3',exact:true}).click();
  await page.getByRole('searchbox',{name:'Search posts'}).fill('STUDIO');
  if(await page.locator('.posts-row').count()!==1)throw Error('Caption search failed');
  await page.getByRole('button',{name:'Clear search'}).click();
  await page.locator('.posts-identity').first().click();
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(100);
  if(!await page.getByRole('dialog').isVisible())throw Error('Preview dismissed unexpectedly');
  await page.keyboard.press('Escape');
  if(await page.getByRole('dialog').count())throw Error('Escape failed to close preview');
  const measures=[];
  for(const width of [1440,768,390]) {
    await page.setViewportSize({width,height:960});
    await page.screenshot({path:'.playwright-mcp/posts-final-'+width+'.png',fullPage:true});
    measures.push(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,heading:document.querySelector('h1')?.innerText})));
  }
  await page.setViewportSize({width:1440,height:960});
  await page.getByRole('link',{name:'Create post',exact:true}).click();
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Caption',{exact:true}).fill('A new post from the test studio.');
  await page.evaluate(()=>{window.__confirmCalls=0;window.__nativeConfirm=window.confirm;window.confirm=()=>{window.__confirmCalls++;return false;};});
  await page.evaluate(()=>history.back());
  await page.waitForTimeout(100);
  if(!page.url().includes('/creator/post/new')||await page.getByLabel('Caption',{exact:true}).inputValue()!=='A new post from the test studio.')throw Error('Cancelled browser Back lost input');
  await page.getByRole('button',{name:'Review post',exact:true}).click();
  await page.screenshot({path:'.playwright-mcp/posts-review-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'.playwright-mcp/posts-review-mobile.png',fullPage:true});
  await page.evaluate(()=>document.documentElement.classList.add('dark'));
  await page.screenshot({path:'.playwright-mcp/posts-review-dark.png',fullPage:true});
  await page.evaluate(()=>document.documentElement.classList.remove('dark'));
  failSave=true;
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Simulated save failure'}).waitFor();
  if(!await page.locator('.post-review').innerText().then(t=>t.includes('test studio')))throw Error('Failed save lost input');
  failSave=false;
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await page.waitForURL('**/creator/feed?status=draft');
  await page.getByRole('button',{name:'Drafts 2',exact:true}).waitFor();
  if(posts[0].status!=='draft'||posts[0].type!=='text')throw Error('Wrong saved draft payload');
  if(measures.some(value=>value.overflow))throw Error('Horizontal overflow');
  return {passed:true,measures,checks:['status filters','caption search','preview and Escape','desktop/tablet/mobile','history cancellation','review','dark mode','save failure retains work','successful draft returns to list'],backend:'intercepted test data only'};
}
