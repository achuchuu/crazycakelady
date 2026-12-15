const test = require('node:test');
const assert = require('node:assert/strict');
const { createHost, plain } = require('./helpers/direct-manipulation-host.cjs');
const { createHost: stateHost } = require('./helpers/builder-state-host.cjs');

function topPoint(h, tier, x, y) {
  const s = h.window.CakeGeometry.getStack(h.api.getState().shape, h.api.getState().heightProfile)[tier];
  const [a,b] = h.window.CakeGeometry.percentToLocal(s, x, y); return [a,s.top,b];
}
async function fixture(t, shape = 'round', type = 'blueberry') {
  const h = await createHost(); t.after(() => h.dispose());
  h.api.setState({ ...h.api.getState(), shape, message: '' });
  h.add(type, 'dragged'); await h.settle(); return h;
}
function dragTo(h, xyz, options = {}) {
  const grab = h.hit('dragged'), target = h.destination('dragged', grab, xyz);
  h.event('pointerdown', grab, options); h.event('pointermove', target, options); h.tick();
  return { grab, target, finish: () => h.event('pointerup', target, options) };
}

for (const shape of ['round','square']) {
  test('W1 direct '+shape+': actual mesh tap selects without design/history or camera movement', async t => {
    const h = await fixture(t, shape), state = h.api.getCommittedState(), history = h.api.getHistoryStatus();
    h.api.selectDecoration(null); const view = h.viewer.getView(), at = h.hit('dragged');
    h.event('pointerdown', at); h.event('pointerup', at);
    assert.equal(h.api.getState().selectedId,'dragged');
    assert.deepEqual(h.api.getCommittedState(),state); assert.deepEqual(h.api.getHistoryStatus(),history);
    assert.deepEqual(h.viewer.getView(),view); assert.equal(h.viewer.cameraInteractionEnabled,true);
  });
  test('W1 direct '+shape+': valid movement commits once, only moves intended ID, and Undo/Redo are exact', async t => {
    const h = await fixture(t,shape); h.add('blueberry','other'); await h.settle();
    const before = h.api.getCommittedState(), history = h.api.getHistoryStatus(), view = h.viewer.getView();
    const d = dragTo(h,topPoint(h,1,63,44));
    assert.equal(h.api.getInteraction()?.valid,true); assert.deepEqual(h.api.getCommittedState(),before);
    const preview = h.api.getPresentationState().decorations;
    assert.notDeepEqual(preview,before.decorations); assert.equal(h.viewer.previews.size,1);
    d.finish(); const after = h.api.getCommittedState();
    assert.equal(h.api.getHistoryStatus().undo,history.undo+1); assert.equal(h.api.getInteraction(),null);
    assert.deepEqual(after.decorations[1],before.decorations[1]);
    assert.equal(after.decorations[0].scale,before.decorations[0].scale);
    assert.deepEqual(h.viewer.getView(),view); assert.equal(h.viewer.previews.size,0);
    h.api.undo(); assert.deepEqual(h.api.getCommittedState(),before);
    h.api.redo(); assert.deepEqual(h.api.getCommittedState(),after);
  });
  test('W1 direct '+shape+': invalid last drop cancels an earlier valid preview', async t => {
    const h = await fixture(t,shape), before = h.api.getCommittedState(), history = h.api.getHistoryStatus();
    dragTo(h,topPoint(h,1,63,44));
    h.event('pointerup',{x:-500,y:-500});
    assert.deepEqual(h.api.getCommittedState(),before); assert.deepEqual(h.api.getPresentationState().decorations,before.decorations);
    assert.deepEqual(h.api.getHistoryStatus(),history); assert.equal(h.viewer.previews.size,0);
    assert.match(h.ids.get('cake-decoration-placement-status').textContent,/original position/);
  });
  test('W1 direct '+shape+': empty-space drag and keyboard keep renderer camera ownership', async t => {
    const h = await fixture(t,shape), before = h.api.getCommittedState(), view = h.viewer.getView();
    const empty = {x:3,y:3}; assert.equal(h.viewer.pickDecoration(empty.x,empty.y),null);
    h.event('pointerdown',empty); h.event('pointermove',{x:110,y:3}); h.event('pointerup',{x:110,y:3});
    assert.notEqual(h.viewer.getView().yaw,view.yaw);
    h.input.emit('keydown',{key:'ArrowRight',target:h.input});
    assert.deepEqual(h.api.getCommittedState(),before); assert.equal(h.api.getInteraction(),null);
  });
}

for (const terminal of ['pointercancel','lostpointercapture','escape','blur','hidden','resize','pagehide','contextlost','undo','selection']) {
  test('W1 direct interrupted '+terminal+' restores committed pose and camera ownership',async t=>{
    const h=await fixture(t), before=h.api.getCommittedState(), history=h.api.getHistoryStatus();
    const {target}=dragTo(h,topPoint(h,1,64,42));
    if(terminal==='escape') h.input.emit('keydown',{key:'Escape'});
    else if(terminal==='hidden') {h.document.hidden=true;h.document.emit('visibilitychange');}
    else if(terminal==='contextlost') h.canvas.emit('webglcontextlost');
    else if(terminal==='undo') h.api.undo();
    else if(terminal==='selection') h.api.selectDecoration(null);
    else if(['blur','resize','pagehide'].includes(terminal)) h.window.emit(terminal,{persisted:true});
    else h.event(terminal,target);
    assert.equal(h.api.getInteraction(),null); assert.deepEqual(h.api.getCommittedState(),before);
    assert.equal(h.api.getHistoryStatus().undo,history.undo); assert.equal(h.viewer.cameraInteractionEnabled,true);
    assert.equal(h.viewer.previews.size,0); assert.equal(h.input.hasPointerCapture(1),false);
    h.event('pointerup',target); assert.deepEqual(h.api.getCommittedState(),before,'late up cannot commit');
  });
}

test('W1 direct: explicit invalidation blocks stale-preview commits without changing history',()=>{
  const h=stateHost();h.add('blueberry');const token=h.api.beginInteraction({ids:['piece-1']});
  assert.equal(h.api.previewInteraction(token,[{id:'piece-1',x:62,y:44}]).ok,true);
  const original=h.api.getCommittedState();assert.equal(h.api.invalidateInteraction(token,'surface'),true);
  assert.equal(h.api.commitInteraction(token).ok,false);assert.deepEqual(h.api.getCommittedState(),original);
  assert.equal(h.api.previewInteraction(token,[{id:'piece-1',x:60,y:42}]).ok,true);
  assert.equal(h.api.commitInteraction(token).ok,true);assert.equal(h.api.invalidateInteraction(token),false);
});

test('W1 direct: second touch cancels object draft then hands both fingers to native pinch',async t=>{
  const h=await fixture(t),before=h.api.getCommittedState();
  const {target}=dragTo(h,topPoint(h,1,64,42),{pointerType:'touch'});
  const view=h.viewer.getView();
  h.event('pointerdown',{x:target.x+70,y:target.y},{pointerId:2,pointerType:'touch',isPrimary:false});
  assert.equal(h.api.getInteraction(),null);assert.deepEqual(h.api.getCommittedState(),before);
  assert.equal(h.viewer.pointers.size,2);assert.equal(h.viewer.cameraInteractionEnabled,true);
  h.event('pointermove',{x:target.x+140,y:target.y},{pointerId:2,pointerType:'touch',isPrimary:false});
  assert.ok(h.viewer.getView().zoom>view.zoom);
  h.event('pointerup',target,{pointerType:'touch'});
  h.event('pointerup',{x:target.x+140,y:target.y},{pointerId:2,pointerType:'touch'});
  assert.equal(h.viewer.pointers.size,0);assert.deepEqual(h.api.getCommittedState(),before);
});

test('W1 direct: only the selected piece retains its explicit position handle',async t=>{
  const h=await fixture(t);h.add('blueberry','other');await h.settle();h.api.selectDecoration('dragged');
  const handles=h.ids.get('cake-decoration-handles').children;
  assert.equal(handles.find(x=>x.getAttribute('data-decoration-id')==='other').hidden,true);
  assert.equal(handles.find(x=>x.getAttribute('data-decoration-id')==='dragged').hidden,false);
});

for (const shape of ['round','square']) {
  test('W1 surfaces '+shape+': all tiers and rounded wall segments use existing geometry coordinates',()=>{
    const h=stateHost(),geometry=h.window.CakeGeometry,cast=h.window.BuilderCustomization.dragSurface;
    const base=h.api.getState();
    for(const tiers of [1,2,3,4,5]){
      const state={...base,shape,tiers},stack=geometry.getStack(shape);
      for(let tier=1;tier<=tiers;tier++){
        const surface=stack[tier];
        // Each exposed lower ledge is hit before the board/lower cake.
        const x=tier===tiers?0:surface.width*.46;
        const hit=cast(state,{origin:[x,stack[tiers].top+2,0],direction:[0,-1,0],maxDistance:20});
        assert.equal(hit?.tier,tier);assert.equal(hit.surface,'top');
        const position=geometry.percentToLocal(surface,hit.x,hit.y);assert.ok(Math.abs(position[0]-x)<1e-7);
      }
    }
    const state={...base,shape,tiers:1},surface=geometry.getStack(shape)[1];
    for(const u of [0,.02,.125,.23,.375,.49,.625,.77,.875,.999]){
      const [bottom,top]=geometry.regions(surface).wall;
      const frame=geometry.side(surface,u,((bottom+top)/2-surface.bottom)/surface.height);
      const ray={origin:frame.position.map((n,i)=>n+frame.normal[i]*3),direction:frame.normal.map(n=>-n),maxDistance:10};
      const hit=cast(state,ray);assert.equal(hit?.surface,'side');
      assert.ok(Math.abs(hit.u-u)<1e-7||Math.abs(hit.u-u)>1-1e-7);assert.ok(Math.abs(hit.v-.5)<1e-7);
    }
    assert.equal(cast(state,{origin:[0,-2,0],direction:[0,1,0],maxDistance:20}),null,'board blocks an underside pick');
    assert.equal(cast(state,{origin:[50,10,50],direction:[0,-1,0],maxDistance:20}),null);
    for(const ray of [null,{}, {origin:[0,3,0],direction:[0,NaN,0],maxDistance:20}, {origin:[0,3,0],direction:[0,-1,0],maxDistance:Infinity}])assert.equal(cast(state,ray),null);
  });
  test('W1 direct '+shape+': top -> side -> top is one transaction with exact requested size',async t=>{
    const h=await fixture(t,shape,'rose'),before=h.api.getCommittedState(),geometry=h.window.CakeGeometry;
    const surface=geometry.getStack(shape)[1],[bottom,top]=geometry.regions(surface).wall;
    const side=Array.from(geometry.side(surface,.25,((bottom+top)/2-surface.bottom)/surface.height).position);
    const {grab,target}=dragTo(h,side);
    assert.equal(h.api.getInteraction()?.valid,true);assert.equal(h.api.getPresentationState().decorations[0].surface,'side');
    assert.equal(h.api.getPresentationState().decorations[0].scale,before.decorations[0].scale);
    // Offset is fixed in screen coordinates from the gesture's original anchor.
    const anchor=h.viewer.projectPoint(topPoint(h,1,before.decorations[0].x,before.decorations[0].y));
    const to=h.viewer.projectPoint(topPoint(h,1,62,44));
    const back={x:to.x+grab.x-anchor.x,y:to.y+grab.y-anchor.y};
    h.event('pointermove',back);h.tick();
    assert.equal(h.api.getPresentationState().decorations[0].surface,'top');
    assert.equal('u' in h.api.getPresentationState().decorations[0],false);
    h.event('pointerup',back);assert.equal(h.api.getInteraction(),null);
    h.api.undo();assert.deepEqual(h.api.getCommittedState(),before);
  });
  test('W1 direct '+shape+': unsupported side drops do not silently move or shrink fruit',async t=>{
    const h=await fixture(t,shape),before=h.api.getCommittedState(),geometry=h.window.CakeGeometry;
    const surface=geometry.getStack(shape)[1],[bottom,top]=geometry.regions(surface).wall;
    const d=dragTo(h,Array.from(geometry.side(surface,.25,((bottom+top)/2-surface.bottom)/surface.height).position));
    assert.equal(h.api.getInteraction()?.valid,false);d.finish();assert.deepEqual(h.api.getCommittedState(),before);
  });
  test('W1 direct '+shape+': exposed lower ledge transition preserves stable ID and follow-top semantics',async t=>{
    const h=await fixture(t,shape);h.api.setState({...h.api.getState(),tiers:3});await h.settle();
    // A wider top view exposes the lower ledge rather than projecting through
    // the upper tier. The nearest rendered surface must always win.
    h.viewer.rotatePitch(Math.PI/2-h.viewer.getView().pitch);h.viewer.adjustZoom(-20);h.real.tick();
    const before=h.api.getCommittedState(),grab=h.hit('dragged');
    const xyz=topPoint(h,1,95,50),target=h.destination('dragged',grab,xyz);
    h.event('pointerdown',grab);h.event('pointermove',target);h.tick();
    assert.equal(h.api.getInteraction()?.valid,true);
    assert.equal(h.api.getPresentationState().decorations[0].tier,1);
    h.event('pointerup',target);
    const landed=h.api.getCommittedState();assert.equal(landed.decorations[0].id,'dragged');
    assert.equal(landed.decorations[0].scale,before.decorations[0].scale);
    h.api.undo();assert.deepEqual(h.api.getCommittedState(),before);
    h.api.redo();assert.deepEqual(h.api.getCommittedState(),landed);
  });
}

for (const [type,variant] of [['blueberry','single'],['strawberry','slice'],['rose','standard'],['birthday_topper','classic'],['custom_topper','blank']]) {
  test('W1 actual geometry: '+type+'/'+variant+' picks and moves at unchanged authored dimensions',async t=>{
    const h=await fixture(t,'square',type),state=h.api.getState();
    const definition=h.window.DecorationCatalog.get(type),v=h.window.DecorationCatalog.variant(definition,variant);
    const result=h.window.DecorationPlacement.find({...state,decorations:[]},{...state.decorations[0],variant,scale:1.1,rotation:17,tilt:Math.min(2,v.placement.suggestedTiltDegrees)});
    assert.ok(result.piece);h.api.setState({...state,decorations:[result.piece]});await h.settle();
    const before=h.api.getCommittedState(),transform=h.viewer.getInstanceTransform('dragged');
    const d=dragTo(h,topPoint(h,1,62,43));assert.equal(h.api.getInteraction()?.valid,true);d.finish();
    const after=h.api.getCommittedState().decorations[0];
    for(const field of ['id','type','variant','scale','rotation','tilt'])assert.equal(after[field],before.decorations[0][field]);
    const moved=h.viewer.getInstanceTransform('dragged');
    for(const i of [0,1,2,4,5,6,8,9,10])assert.equal(moved.matrix[i],transform.matrix[i],'only translation changes on same top');
  });
}

test('W1 direct: no full-render, review, price or unrelated row rebuilds during 30 valid samples',async t=>{
  const h=await fixture(t);h.add('blueberry','other');await h.settle();
  let calls=0;const update=h.viewer.update.bind(h.viewer);h.viewer.update=(...args)=>{calls++;return update(...args);};
  const rows=[...h.ids.get('cake-decoration-list').children],counts=['cake-decoration-list','cake-decoration-handles','cake-price-breakdown'].map(id=>h.ids.get(id).replacements);
  const beforeEvents=h.events.filter(e=>e.type==='builder:change'&&e.detail.designChanged).length;
  const grab=h.hit('dragged'),anchor=h.viewer.projectPoint(Array.from(h.viewer.getInstanceTransform('dragged').point));
  const source=h.viewer.details.instances,unrelated=source.find(i=>i.owner==='other');
  h.event('pointerdown',grab);
  let at;
  for(let i=0;i<30;i++){
    const p=h.viewer.projectPoint(topPoint(h,1,62+i*.15,44));at={x:p.x+grab.x-anchor.x,y:p.y+grab.y-anchor.y};
    h.event('pointermove',at);h.tick();assert.equal(h.api.getInteraction().valid,true);
  }
  assert.equal(calls,0);assert.equal(h.viewer.details.instances,source);
  assert.equal(h.viewer.details.instances.find(i=>i.owner==='other'),unrelated);
  assert.deepEqual([...h.ids.get('cake-decoration-list').children],rows);
  assert.deepEqual(['cake-decoration-list','cake-decoration-handles','cake-price-breakdown'].map(id=>h.ids.get(id).replacements),counts);
  assert.equal(h.events.filter(e=>e.type==='builder:change'&&e.detail.designChanged).length,beforeEvents);
  h.event('pointerup',at);assert.equal(calls,1);
  assert.equal(h.events.filter(e=>e.type==='builder:change'&&e.detail.designChanged).length,beforeEvents+1);
});

test('W1 direct: final up is validated even without an animation frame; no-op retains Redo',async t=>{
  const h=await fixture(t),before=h.api.getCommittedState();
  let d=dragTo(h,topPoint(h,1,62,44));d.finish();h.api.undo();
  const history=h.api.getHistoryStatus(),grab=h.hit('dragged'),target=h.destination('dragged',grab,topPoint(h,1,62,44));
  h.event('pointerdown',grab);h.event('pointermove',target);
  h.event('pointerup',grab); // back to exactly the original grabbed point
  assert.deepEqual(h.api.getCommittedState(),before);assert.deepEqual(h.api.getHistoryStatus(),history);
  h.tick();assert.deepEqual(h.api.getCommittedState(),before,'cancelled pending RAF cannot mutate');
});

test('W1 direct: collision and message reservation reject without fallback search',async t=>{
  const h=await fixture(t),state=h.api.getState();
  const other=h.window.DecorationPlacement.validate(state,{id:'other',type:'blueberry',x:68,y:44});assert.ok(other.piece);
  h.api.setState({...state,decorations:[...state.decorations,other.piece]});await h.settle();
  const before=h.api.getCommittedState(),d=dragTo(h,topPoint(h,1,68,44));
  assert.equal(h.api.getInteraction()?.reason,'occupied');d.finish();assert.deepEqual(h.api.getCommittedState(),before);
  h.api.setState({...h.api.getState(),message:'Happy day',messageStyle:'plaque'});await h.settle();
  const withMessage=h.api.getCommittedState(),m=dragTo(h,topPoint(h,1,50,50));
  assert.equal(h.api.getInteraction()?.valid,false);m.finish();assert.deepEqual(h.api.getCommittedState(),withMessage);
  assert.equal('messageAttachment' in withMessage,false,'independent messages remain an owner integration');
});

test('W1 direct: moved design duplicates independently and JSON restore preserves exact pose',async t=>{
  const h=await fixture(t);const d=dragTo(h,topPoint(h,1,64,44));d.finish();
  const moved=h.api.getCommittedState();h.window.BuilderWorkspace.duplicate();
  const [original,duplicate]=h.api.getState().decorations;assert.equal(original.id,'dragged');assert.notEqual(duplicate.id,original.id);
  assert.equal(original.scale,duplicate.scale);assert.deepEqual(h.api.getCommittedState().decorations[0],moved.decorations[0]);
  Object.assign(h.context,{TextEncoder,TextDecoder,Uint8Array,btoa,atob});
  for(const file of ['ccl-design-json','builder-design-codec'])h.load('js/'+file+'.js');
  const codec=h.window.BuilderDesignCodec;
  const doc=codec.capture(h.api.getCommittedState());
  const text=codec.serialize(doc);const restored=codec.parse(text);
  h.api.setState({...h.api.getState(),decorations:[]});h.api.applyDesign(restored);
  assert.deepEqual(plain(h.api.getCommittedState().decorations),plain([original,duplicate]));
  assert.equal(h.api.getDesignCapacity(),20);
});

for (const shape of ['round','square']) {
  test('W1 touch '+shape+': jitter selects; a deliberate finger drag commits one entry',async t=>{
    const h=await fixture(t,shape),before=h.api.getCommittedState(),history=h.api.getHistoryStatus();
    const grab=h.hit('dragged');
    h.event('pointerdown',grab,{pointerType:'touch'});
    h.event('pointermove',{x:grab.x+3,y:grab.y+3},{pointerType:'touch'});h.tick();
    assert.equal(h.api.getInteraction(),null);
    h.event('pointerup',{x:grab.x+3,y:grab.y+3},{pointerType:'touch'});
    assert.deepEqual(h.api.getCommittedState(),before);assert.deepEqual(h.api.getHistoryStatus(),history);
    const d=dragTo(h,topPoint(h,1,64,43),{pointerType:'touch'});assert.equal(h.api.getInteraction().valid,true);d.finish();
    assert.equal(h.api.getHistoryStatus().undo,history.undo+1);h.api.undo();assert.deepEqual(h.api.getCommittedState(),before);
  });
  test('W1 keyboard '+shape+': list controls and Ctrl+Z/Redo/duplicate survive direct movement',async t=>{
    const h=await fixture(t,shape);const d=dragTo(h,topPoint(h,1,64,43));d.finish();
    const moved=h.api.getCommittedState();h.api.selectDecoration(null);
    h.ids.get('cake-decoration-list').children[0].click();assert.equal(h.api.getState().selectedId,'dragged');
    h.document.emit('keydown',{key:'z',ctrlKey:true,target:h.input});assert.notDeepEqual(h.api.getCommittedState(),moved);
    h.document.emit('keydown',{key:'z',ctrlKey:true,shiftKey:true,target:h.input});assert.deepEqual(h.api.getCommittedState(),moved);
    h.document.emit('keydown',{key:'d',ctrlKey:true,target:h.input});assert.equal(h.api.getState().decorations.length,2);
    assert.deepEqual(h.api.getCommittedState().decorations[0],moved.decorations[0]);
  });
}

test('W1 keyboard: Ctrl+Z while dragging only cancels, without also undoing the preceding Add',async t=>{
  const h=await fixture(t),before=h.api.getCommittedState(),history=h.api.getHistoryStatus();
  dragTo(h,topPoint(h,1,64,43));
  const event=h.input.emit('keydown',{key:'z',ctrlKey:true,target:h.input});
  if(!event.stopped)h.document.emit('keydown',event); // explicit DOM-bubbling double
  assert.equal(h.api.getInteraction(),null);assert.deepEqual(h.api.getCommittedState(),before);
  assert.deepEqual(h.api.getHistoryStatus(),history);assert.equal(h.viewer.cameraInteractionEnabled,true);
});

test('W1 picking: exposed blueberry triangles remain selectable behind a larger supplied topper',async t=>{
  const h=await fixture(t,'square'),state=h.api.getState();
  h.api.setState({...state,decorations:[{id:'front',type:'birthday_topper',x:50,y:70,scale:1},
    {id:'back',type:'blueberry',x:50,y:41,scale:1}]});await h.settle();
  for(const piece of h.api.getState().decorations)assert.ok(h.window.DecorationPlacement.validate(h.api.getState(),piece,{exceptId:piece.id}).piece);
  h.viewer.rotateYaw(-h.viewer.getView().yaw);h.viewer.rotatePitch(.35-h.viewer.getView().pitch);h.real.tick();
  const before=h.api.getCommittedState(),history=h.api.getHistoryStatus();
  const box=h.viewer.getInstanceTransform('back').bounds,center=h.viewer.projectPoint(box.map(([a,b])=>(a+b)/2));
  assert.equal(h.viewer.pickDecoration(center.x,center.y).id,'front','occluded center does not select through topper');
  // At the fitted 1.15 distance factor, the exposed sliver is two pixels right.
  const exposed={x:center.x+2,y:center.y+5},hit=h.viewer.pickDecoration(exposed.x,exposed.y);
  assert.equal(hit.id,'back');assert.equal(hit.approximate,false,'actual supplied triangles, not marker bounds');
  h.event('pointerdown',center);h.event('pointerup',center);assert.equal(h.api.getState().selectedId,'front');
  h.event('pointerdown',exposed);h.event('pointerup',exposed);assert.equal(h.api.getState().selectedId,'back');
  assert.deepEqual(h.api.getCommittedState(),before);assert.deepEqual(h.api.getHistoryStatus(),history);
});

for (const change of ['camera','layout','nonfinite','buttons']) {
  test('W1 interrupted '+change+': external input changes cannot commit a stale projected pose',async t=>{
    const h=await fixture(t),before=h.api.getCommittedState(),history=h.api.getHistoryStatus();
    const {target}=dragTo(h,topPoint(h,1,64,43));
    if(change==='camera')h.viewer.rotateYaw(.1);
    if(change==='layout')h.input.rect.width=800;
    if(change==='buttons')h.event('pointermove',target,{buttons:0});
    h.event('pointerup',target,change==='nonfinite'?{clientX:NaN}:{});
    assert.equal(h.api.getInteraction(),null);assert.deepEqual(h.api.getCommittedState(),before);
    assert.deepEqual(h.api.getHistoryStatus(),history);assert.equal(h.viewer.cameraInteractionEnabled,true);
  });
}

test('W1 persistence: named save/load and compact share preserve moved side attachment and note privacy',async t=>{
  const h=await fixture(t,'round','rose'),geometry=h.window.CakeGeometry,surface=geometry.getStack('round')[1];
  const [bottom,top]=geometry.regions(surface).wall;
  const d=dragTo(h,Array.from(geometry.side(surface,.25,((bottom+top)/2-surface.bottom)/surface.height).position));
  assert.equal(h.api.getInteraction().valid,true);d.finish();
  h.api.setState({...h.api.getState(),notes:'Private test note - not for public shares'});
  Object.assign(h.context,{TextEncoder,TextDecoder,Uint8Array,btoa,atob});
  for(const file of ['ccl-design-json','builder-design-codec','builder-persistence'])h.load('js/'+file+'.js');
  const records=new Map(),storage={get length(){return records.size;},key:i=>[...records.keys()][i]??null,
    getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value),removeItem:key=>records.delete(key)};
  const persistence=h.window.BuilderPersistence,codec=h.window.BuilderDesignCodec;
  const store=persistence.createStore({getStorage:()=>storage,makeId:()=>'saved-moved'});
  const before=plain(h.api.getCommittedState()),doc=persistence.capture(h.api),saved=store.save('Side rose',doc);
  h.api.setState({...h.api.getState(),decorations:[]});h.api.applyDesign(store.load(saved.id));
  assert.deepEqual(plain(h.api.getCommittedState()),before);
  const publicDoc=codec.decodeHash(codec.compactHash(doc));
  assert.equal('privateData' in publicDoc,false);assert.deepEqual(plain(publicDoc.design.decorations),before.decorations);
  assert.equal(h.api.getLimits().decorations,20);
});

test('W1 coordinates: tall cake and CSS-scaled/offset canvas keep one exact-size gesture',async t=>{
  const h=await fixture(t,'square');h.api.setState({...h.api.getState(),heightProfile:'tall'});await h.settle();
  h.input.rect={left:91,top:173,width:960,height:720};
  const before=h.api.getCommittedState(),history=h.api.getHistoryStatus(),d=dragTo(h,topPoint(h,1,64,44));
  assert.equal(h.api.getInteraction().valid,true);d.finish();
  const piece=h.api.getState().decorations[0];assert.ok(Math.abs(piece.x-64)<1e-4);assert.ok(Math.abs(piece.y-44)<1e-4);
  assert.equal(piece.scale,before.decorations[0].scale);assert.equal(h.api.getHistoryStatus().undo,history.undo+1);
  h.api.undo();assert.deepEqual(h.api.getCommittedState(),before);
});

test('W1 input coalescing: many pointer samples in one frame produce one preview, with terminal up still checked',async t=>{
  const h=await fixture(t),grab=h.hit('dragged'),target=h.destination('dragged',grab,topPoint(h,1,64,44));
  const count=()=>h.events.filter(e=>e.type==='builder:preview').length,start=count();
  h.event('pointerdown',grab);
  for(let i=0;i<30;i++)h.event('pointermove',target);
  assert.equal(count(),start);h.tick();assert.equal(count(),start+1);
  h.event('pointerup',{x:900,y:900});assert.equal(h.api.getInteraction(),null);
  assert.equal(h.api.getState().decorations[0].x,50);
});

test('W1 rendering fallback: refused overlay uses full updates for the remaining transaction',()=>{
  const h=stateHost();h.add('blueberry');let previews=0,clears=0;
  h.renderer.previewDecoration=()=>{previews++;return false;};h.renderer.clearDecorationPreview=()=>{clears++;};
  const before=h.api.getCommittedState(),count=h.renderer.updates.length;
  const token=h.api.beginInteraction({ids:['piece-1'],previewMode:'transform'});
  assert.equal(h.api.previewInteraction(token,[{id:'piece-1',x:64,y:44}]).ok,true);
  assert.equal(previews,1);assert.equal(clears,1);assert.equal(h.renderer.updates.length,count+1);
  h.renderer.previewDecoration=()=>{previews++;return true;};
  assert.equal(h.api.previewInteraction(token,[{id:'piece-1',x:63,y:43}]).ok,true);
  assert.equal(previews,1,'do not overlay a draft that has already become the renderer base');
  assert.equal(h.renderer.updates.length,count+2);h.api.cancelInteraction(token);
  assert.equal(clears,2);assert.deepEqual(h.api.getCommittedState(),before);
});

test('W1 cancellation: a native capture-release error cannot leave camera disabled or draft committed',async t=>{
  const h=await fixture(t),before=h.api.getCommittedState();dragTo(h,topPoint(h,1,64,44));
  const release=h.input.releasePointerCapture;
  h.input.releasePointerCapture=id=>{release(id);throw Error('Native pointer ID has ended');};
  h.input.emit('keydown',{key:'Escape'});
  assert.equal(h.viewer.cameraInteractionEnabled,true);assert.equal(h.api.getInteraction(),null);
  assert.deepEqual(h.api.getCommittedState(),before);assert.equal(h.viewer.previews.size,0);
});
