const {chromium}=require('playwright');
const out=__dirname, fs=require('fs'); fs.mkdirSync(out+'/shots',{recursive:true});
const MODE=process.argv[2]||'random';
(async()=>{
  const browser=await chromium.launch(); const errors=[];
  async function phone(name){
    const ctx=await browser.newContext({viewport:{width:390,height:844}});
    await ctx.route(/gstatic\.com\/firebasejs\/.*app-compat/, r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(out+'/fakefb.js','utf8')}));
    await ctx.route(/gstatic\.com\/firebasejs\/.*(auth|firestore)-compat/, r=>r.fulfill({contentType:'application/javascript',body:''}));
    await ctx.route(/fonts\.(googleapis|gstatic)/, r=>r.abort());
    const p=await ctx.newPage(); p.on('pageerror',e=>errors.push(name+': '+e.message));
    p.toasts=[]; await p.exposeFunction('logToast',t=>p.toasts.push(t));
    await p.addInitScript(()=>{ new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{ if(n.classList&&n.classList.contains('toast')) window.logToast(n.textContent); }))).observe(document,{subtree:true,childList:true}); });
    p.name=name; return p;
  }
  const A=await phone('Ana'),B=await phone('Ben'),C=await phone('Cal'); const all=[A,B,C];
  const click=(p,t)=>p.getByRole('button',{name:t}).first().click();
  await A.goto('http://localhost:8765/'); await A.fill('#nm','Ana'); await click(A,'Create game');
  await A.waitForFunction(()=>location.hash.length===5); const code=(await A.evaluate(()=>location.hash)).slice(1);
  for(const p of [B,C]){ await p.goto('http://localhost:8765/#'+code); await p.waitForSelector('#nm'); await p.fill('#nm',p.name); await click(p,/^Join$/); await p.waitForSelector('text=Waiting for everyone'); }
  if(MODE==='random'){ await click(A,'After Dark 18+'); await A.waitForSelector('#mode-afterdark[aria-pressed="true"]'); await click(A,'Random'); await A.waitForSelector('#src-random[aria-pressed="true"]'); }
  await B.waitForTimeout(500);
  console.log('Ben sees mode:',await B.getAttribute('html','data-mode'),'| host buttons disabled for Ben:',await B.isDisabled('#mode-classic'));
  await B.screenshot({path:out+'/shots/m-lobby-'+MODE+'.png',fullPage:true});
  await click(A,/^Start with 3/);
  if(MODE!=='random'){
    for(const p of all){ await p.waitForSelector('#it0'); for(let i=0;i<5;i++) await p.fill('#it'+i,p.name+' thing '+(i+1)); await click(p,/Lock in my five/); await p.waitForSelector('text=Locked in'); await p.waitForTimeout(400); }
    await A.waitForSelector("text=Deal everyone's things"); await click(A,"Deal everyone's things");
  }
  for(const p of all){ await p.waitForSelector('.chip'); }
  const sit=await B.textContent('.situation').catch(()=>null); console.log('Ben situation box:',sit);
  console.log('Ben things:',(await B.$$eval('.chip',e=>e.map(x=>x.textContent))).join(' | '));
  await B.screenshot({path:out+'/shots/m-rank-'+MODE+'.png',fullPage:true});
  for(const p of all){ for(let i=0;i<4;i++) await p.locator('.chip').first().click(); await click(p,/Lock in my order/); await p.waitForSelector('text=Locked in'); await p.waitForTimeout(400); }
  await A.waitForSelector('text=Start guessing'); await click(A,'Start guessing');
  for(let r=0;r<3;r++){
    await A.waitForTimeout(500);
    for(const p of all){ const hh=await p.textContent('h2'); if(hh.startsWith('How did')){ for(let i=0;i<4;i++) await p.locator('.chip').first().click(); await click(p,/Lock in my guess/); await p.waitForSelector('text=Guess locked in'); await p.waitForTimeout(400);} }
    if(r===0) await C.screenshot({path:out+'/shots/m-guess-'+MODE+'.png'});
    await A.waitForSelector("button:has-text('Reveal')"); await click(A,/^Reveal/); await B.waitForSelector('text=real order');
    await click(A, r<2?/^Next round/:'See final scores');
  }
  await C.waitForSelector('.winner'); console.log('winner:',await C.textContent('.winner'));
  for(const p of all) console.log(p.name,'notices:',p.toasts.join(' / '));
  console.log('errors:',errors.length?errors:'none');
  await browser.close(); process.exit(0);
})().catch(e=>{console.error('FAIL',e.message);process.exit(1)});
