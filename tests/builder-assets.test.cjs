'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const root=path.resolve(__dirname,'..');
function host() {
  const c=vm.createContext({URL, TextEncoder,TextDecoder,atob,btoa});
  c.window=c;
  for (const file of ['builder-data','builder-catalog','gallery-data','gallery-cakes','cake-models',
      'decoration-pack-data','decoration-catalog','cake-decoration-assets',
      'ccl-design-json','builder-design-codec']) {
    const filename=path.join(root,'js',file+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),c,{filename});
  }
  return c;
}
const plain=value=>JSON.parse(JSON.stringify(value));
test('Gallery starter values come only from the real menus',()=>{
  const {starter}=host().GalleryCakes;
  assert.equal(starter(null),null);
  assert.equal(starter({shape:'rectangle',color:'#123456',finish:'unknown',price:90}),null);
  assert.deepEqual(plain(starter({color:'cream',shape:'square',tiers:10,tall:true,finish:'marble',weight:'5kg'})),
    {color:'#FFF8F0',shape:'square',tiers:5,frosting:'marble'});
  assert.deepEqual(plain(starter({shape:'round',tiers:1,tall:true,flavor:'carrot',filling:'ube',ganache:'chocolate'})),
    {shape:'round',tiers:1,heightProfile:'tall',flavor:'carrot',filling:'ube',ganache:'chocolate'});
});
test('Size follows the exported cake bodies, including the vase and sculpted exceptions',()=>{
  const {GalleryCakes:g,GalleryCakeData:raw}=host();
  const counts={
    'birthday-blueberry-rectangular':1,'birthday-draped-floral':1,'birthday-three-tier-sculpted':3,
    'wedding-greenery-citrus':2,'wedding-two-tier-sheer':2,'wedding-three-tier-tulips':2,
    'christening-peonies-cross':2,'christening-wavy-fluted-cross':1,
    'custom-moana':2,'custom-mech':1,'custom-star-wars':3
  };
  assert.equal(raw.length,Object.keys(counts).length);
  for(const {id} of raw) {
    const {size,shapeLabel}=g.get(id);
    const sheet=id==='birthday-blueberry-rectangular';
    assert.deepEqual(plain(size),{shape:sheet?'square':'round',tiers:counts[id],heightProfile:'standard'},id);
    assert.equal(shapeLabel,sheet?'Rectangular':id==='custom-mech'?'Sculpted':id==='wedding-three-tier-tulips'?'Round with tilted vase':'Round');
  }
});
test('Reference ids, nodes and colors are allowlisted, locked parts are excluded',()=>{
  const {GalleryCakes:g, GalleryCakeData:raw}=host();
  for (const entry of raw) {
    const sidecar=JSON.parse(fs.readFileSync(path.join(root,entry.model.replace('.glb','.json'))));
    assert.equal(g.get(entry.id).starter,null);
    assert.equal(sidecar.builderStarter,null);
    for(const part of sidecar.parts) {
      const allowed=part.recolorable && part.group!=='stand';
      assert.equal(g.valid({id:entry.id,partColors:{[part.partId]:'#123abc'}}),allowed,part.partId);
    }
  }
  const id=raw[0].id;
  for(const ref of [{id:'unknown',partColors:{}},{id,partColors:{cake_board:'red'}},
    {id,partColors:{unlisted:'#abcdef'}},{id,partColors:{},notes:'private'}]) assert.ok(!g.valid(ref));
  const ref={id,partColors:{cake_board:'#B5472F'}};
  const notes='x'.repeat(300);
  assert.equal(g.bakerNotes({notes,inspiredBy:ref}),notes+'\nInspired by: '+raw[0].title+'\nReference colors: Cake board #B5472F');
  assert.equal(g.bakerNotes({notes}),notes);
});
test('Optional reference keeps old compact bits, strips private text and rejects invalid imported colors',()=>{
  const {BuilderDesignCodec:c,GalleryCakeData:raw}=host();
  const source={shape:'round',tiers:1,weight:'1kg',filling:'chocolate',color:'#FFFFFF',heightProfile:'standard',
    edibility:'bottom-only',flavor:'vanilla',ganache:'white-chocolate',coating:'rice-paste-fondant',frosting:'smooth',
    tierColors:[null,null,null,null,null],message:'Hi',messageStyle:'piped',messageLettering:'serif',
    messageColor:'auto',decorations:[],notes:'private'};
  const old=c.compactHash(c.capture(source));
  const encoded=JSON.parse(Buffer.from(old.slice(11),'base64url').toString());
  assert.equal(encoded.s[0],65535);
  assert.deepEqual(plain(c.toState(c.decodeHash(old))),{...source,notes:'',selectedId:null});
  const inspiredBy={id:raw[0].id,partColors:{cake_board:'#003366'}};
  const doc=c.capture({...source,inspiredBy});
  assert.deepEqual(plain(c.toState(c.decodeHash(c.compactHash(doc)))),{...source,inspiredBy,notes:'',selectedId:null});
  doc.design.inspiredBy.partColors.cake_board='invalid';
  assert.throws(()=>c.validate(doc),/reference color/);
});
