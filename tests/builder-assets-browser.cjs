// Static site on localhost:8765. Synthetic data and disposable profiles only.
'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
function instrument() {
  let renderer;
  Object.defineProperty(window,'CakeRenderer',{configurable:true,get:()=>renderer,set:Base=>{
    renderer = class extends Base {
      constructor(canvas,opts) {
        super(canvas,opts);
        if (canvas.id==='cake-scene') window.viewer=this;
      }
    };
  }});
}
const root='http://127.0.0.1:8765/', builder=root+'builder.html';
const dir=process.env.CCL_EVIDENCE || fs.mkdtempSync(path.join(require('node:os').tmpdir(),'studio-assets-'));
fs.mkdirSync(dir,{recursive:true});
const ready=async p=>{
  await p.waitForFunction(()=>window.viewer && viewer.models.get(viewer.modelKey())?.parts?.length &&
    viewer.gallery.id===Builder.getState().inspiredBy?.id && window.referenceColors?.length);
  assert.equal(await p.locator('.ref-card,.ref-view,#cake-inspiration-slot').count(),0);
  assert.equal(await p.locator('#cake-viewport canvas').count(),1);
  assert.equal(await p.evaluate(()=>viewer.gl.getError()),0);
  assert.ok(await p.evaluate(()=>{
    const model=viewer.models.get(viewer.modelKey());
    return Object.entries(Builder.getState().inspiredBy.partColors).every(([id,hex])=>{
      const parts=model.parts.filter(p=>p.id===id);
      const rgb=CakeDecorationAssets.colorLinear(hex);
      return parts.length && parts.every(p=>rgb.every((v,i)=>Math.abs(p.color[i]-v)<1e-6));
    });
  }));
};
const custom=p=>p.waitForFunction(()=>!viewer.gallery &&
  viewer.current.length && viewer.current.every(({mesh})=>mesh.buffer));
const state=p=>p.evaluate(()=>Builder.getCommittedState());
const step=async(p,i)=>await p.locator('#cake-studio-step').isVisible() ? p.selectOption('#cake-studio-step',String(i)) : p.click('[data-builder-step="'+i+'"]');
const errors=[];
async function page(browser,width,height,motion='reduce') {
  const p=await browser.newPage({viewport:{width,height},reducedMotion:motion,hasTouch:width<960});
  p.setDefaultTimeout(15000);
  await p.addInitScript(instrument);
  await p.addInitScript(()=>{
    const proto=WebGLRenderingContext.prototype;
    const clear=proto.clear, color=proto.uniform4fv;
    proto.clear=function(...args) {
      if (this.canvas.id==='cake-scene') window.referenceColors=[];
      return clear.apply(this,args);
    };
    proto.uniform4fv=function(loc,value) {
      if (this.canvas.id==='cake-scene') window.referenceColors.push(Array.from(value));
      return color.call(this,loc,value);
    };
  });
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  return p;
}
async function shot(p,file) {
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.screenshot({path:path.join(dir,file+'.png')});
}
async function references(b) {
  const p=await page(b,1440,900);
  const loads=[];
  p.on('request',r=>{if (r.url().endsWith('.glb')) loads.push(r.url())});
  await p.goto(builder+'?from=unknown');
  const plain=await state(p);
  assert.equal(await p.locator('.ref-card').count(),0);
  await p.goto(root+'cakes.html');
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.cake-card')].map(card=>{
    const cake=GalleryCakes.get(card.dataset.cakeId);
    const link=card.querySelector('.btn-secondary');
    return {id:cake.id,title:cake.title,model:cake.model,starter:cake.starter,
      visible:!!link.offsetWidth,href:card.querySelector(cake.starter?'.btn-secondary':'.cake-reference-link').href};
  }));
  assert.equal(new Set(cards.map(c=>c.model)).size,11);
  assert.equal(loads.length,0);
  await p.locator('.add-to-cart').first().click();
  assert.equal(await p.evaluate(()=>CartStore.getItems()[0].type),'catalog');
  await shot(p,'gallery');
  for (const c of cards) {
    assert.equal(c.visible,!!c.starter);
    assert.equal(c.href,builder+'?from='+c.id);
    await p.goto(c.href);
    await ready(p);
    assert.equal(loads.at(-1),root+c.model);
    const tiers=await p.evaluate(id=>GalleryCakes.get(id).size.tiers,c.id);
    const rectangular=c.id==='birthday-blueberry-rectangular';
    const locked={...plain,...c.starter,shape:rectangular?'square':'round',tiers,inspiredBy:{id:c.id,partColors:{}}};
    assert.deepEqual(await state(p),locked);
    assert.equal(await p.innerText('#cake-gallery-shape'),rectangular?'Rectangular':c.id==='custom-mech'?'Sculpted':c.id==='wedding-three-tier-tulips'?'Round with tilted vase':'Round');
    assert.equal(await p.innerText('#cake-gallery-tiers'),String(tiers));
    assert.ok(await p.locator('.cake-studio__shapes').isHidden());
    assert.ok(await p.locator('#cake-tier-options').isHidden());
    await p.evaluate(()=>Builder.setState({...Builder.getState(),tiers:5,shape:'square'}));
    assert.deepEqual(await state(p),locked);
    assert.equal(await p.innerText('#cake-gallery-title'),c.title);
    assert.equal(await p.evaluate(()=>viewer.canvas.id),'cake-scene');
    await p.locator('#cake-viewport').screenshot({path:path.join(dir,c.id+'.png')});
    assert.equal(await p.locator('[data-part*=glass],[data-part*=figure],[data-part=display_base]').count(),0);
    await p.evaluate(()=>Builder.undo());
    assert.deepEqual(await state(p),plain);
    await custom(p);
    assert.ok(await p.locator('#cake-tier-options').isVisible());
  }
  console.log('PASS 11 unique Gallery mappings, null visibility, model render and Undo');
  await p.close();
}
async function flow(b,width,height) {
  const p=await page(b,width,height);
  let downloads=0;
  p.on('request',r=>{if(r.url().includes('/models/cakes/'))downloads++});
  await p.goto(builder+'?from=birthday-blueberry-rectangular');
  await ready(p);
  await p.waitForFunction(()=>document.querySelector('#cake-status').textContent==='3D preview ready.');
  await shot(p,'gallery-'+width);
  const initial=await state(p);
  const initialPrice=await p.evaluate(()=>Builder.getPrice());
  const beforeImage=await p.evaluate(()=>Builder.snapshot(320,{fitDesign:true}));
  await p.locator('#cake-viewport').click();
  assert.equal(await p.evaluate(()=>Builder.getStep()),2);
  assert.ok(await p.locator('#cake-gallery-colors details[open]').isVisible());
  const picked=await p.locator('[data-part][aria-pressed=true]').getAttribute('data-part');
  assert.equal(picked,'tier_01');
  const paint=()=>p.locator('#cake-gallery-colors [data-hex="#5A3A2A"]').click();
  const materials=await p.evaluate(()=>window.referenceColors);
  await paint();
  const afterImage=await p.evaluate(()=>Builder.snapshot(320,{fitDesign:true}));
  assert.notEqual(afterImage,beforeImage);
  const updated=await p.evaluate(()=>window.referenceColors);
  const expected=await p.evaluate(id=>GalleryCakes.get(Builder.getState().inspiredBy.id).parts.find(x=>x.partId===id).materials.length,picked);
  assert.equal(updated.filter((rgba,i)=>JSON.stringify(rgba)!==JSON.stringify(materials[i])).length,expected);
  const painted=await state(p);
  assert.deepEqual(painted,{...initial,inspiredBy:{...initial.inspiredBy,partColors:{[picked]:'#5A3A2A'}}});
  await p.evaluate(()=>Builder.undo());
  assert.deepEqual(await state(p),initial);
  await p.evaluate(()=>Builder.redo());
  assert.deepEqual(await state(p),painted);
  await ready(p);
  await p.getByText('Reset part',{exact:true}).click();
  assert.deepEqual(await state(p),initial);
  await paint();
  await p.locator('[data-part=cake_board]').click();
  await p.locator('#cake-gallery-colors input').evaluate(input=>{
    input.value='#b5472f'; input.dispatchEvent(new Event('change',{bubbles:true}));
  });
  assert.equal(Object.keys((await state(p)).inspiredBy.partColors).length,2);
  await p.evaluate(()=>{document.querySelector('.cake-studio__options').scrollTop=0;});
  await p.getByText('Reset all',{exact:true}).click();
  assert.deepEqual(await state(p),initial);
  await p.evaluate(()=>Builder.undo());
  await shot(p,'colors-'+width);
  await step(p,0);
  await p.selectOption('#cake-weight-options','2kg');
  assert.equal((await state(p)).weight,'2kg');
  for(let i=0;i<4;i++) {
    await p.click('#cake-switch-custom');
    await custom(p);
    assert.ok(!(await state(p)).inspiredBy);
    assert.ok(!new URL(p.url()).searchParams.has('from'));
    assert.equal((await state(p)).weight,'1kg');
    assert.ok(await p.locator('.cake-studio__shapes').isVisible());
    assert.ok(await p.locator('#cake-tier-options').isVisible());
    await p.evaluate(()=>Builder.undo());
    await ready(p);
  }
  assert.equal(downloads,1);
  await step(p,5);
  await p.fill('#cake-notes','Private test note');
  await p.keyboard.press('Tab');
  const saved=await state(p);
  assert.equal(saved.notes,'Private test note');
  const lines=await p.textContent('#cake-reference-notes');
  assert.match(lines,/Inspired by: .+\nReference colors: .*#B5472F/);
  await step(p,0);await p.click('#cake-switch-custom');
  await custom(p);
  const switched=await state(p);
  assert.equal(switched.notes,saved.notes);
  assert.deepEqual([switched.tiers,switched.shape,switched.heightProfile,switched.weight],[1,'round','standard','1kg']);
  assert.equal(switched.flavor,saved.flavor);
  assert.equal(switched.message,saved.message);
  assert.equal(switched.decorations.length,saved.decorations.length);
  await shot(p,'switched-'+width);
  assert.equal(await p.textContent('#cake-reference-notes'),'');
  await p.evaluate(()=>Builder.undo());
  await ready(p);
  assert.deepEqual(await state(p),saved);
  if (width===1440) {
    const {url,id}=await p.evaluate(async()=>{
      const doc=BuilderPersistence.capture(Builder);
      const {id}=BuilderPersistence.getStore().save('Reference',doc);
      const {url}=BuilderDesignCodec.share(Builder.getState(),location.href);
      const sheet=await BuilderDelivery.exportSheet();
      if (!sheet.html.includes('Reference colors:') ||
          !sheet.html.includes('#B5472F') || !sheet.html.includes('Private test note')) throw Error('Missing sheet details');
      await BuilderDelivery.addToCart();
      const cart=CartStore.getItems().at(-1);
      if (cart.previewKind!=='rendered' || !cart.details.includes('Rectangular') || cart.details.includes('Tier 1: Blush'))
        throw Error('Incorrect Gallery cart rendering');
      return {url,id};
    });
    await p.goto(builder);
    await p.evaluate(id=>BuilderPersistence.restore(Builder,id),id);
    await ready(p);
    assert.deepEqual(await state(p),saved);
    await p.goto(url);
    await ready(p);
    assert.deepEqual(await state(p),{...saved,notes:''});
    await p.goto(root+'cart.html');
    await p.click('a[href*="builder.html#cart="]');await ready(p);
    assert.deepEqual(await state(p),saved);
    console.log('PASS save, public share without private text, sheet, cart and reopen');
  }
  await p.close();
  console.log('PASS',width,height,'pick, recolor, resets, switch and history');
}
(async()=>{
  const b=process.argv.includes('webkit') ? await webkit.launch() : await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const checks={references,flow:async b=>{
      for (const [w,h] of [[1440,900],[820,1180],[390,844]]) await flow(b,w,h);
    }};
    for(const [name,fn] of Object.entries(checks)) if(!process.env.CCL_CASE || process.env.CCL_CASE===name) await fn(b);
    assert.deepEqual(errors,[]);
    console.log('PASS no console or page errors');
  } finally {await b.close();}
})().catch(e=>{console.error(errors,e);process.exitCode=1;});
