const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = name => fs.readFileSync(__dirname + '/../' + name, 'utf8');
const html = read('index.html');
const embedded = html.match(/<script id="library" type="application\/json">(.*?)<\/script>/s)[1];
const library = new vm.Script(html.slice(html.indexOf("<script>'use strict'")+8, html.lastIndexOf('</script>')));

// Run the real catalog, selection and routing code with an inert frame.
// No browser, graphics, stored data, or third-party packages are needed.
class Element {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.classList = {toggle(){}, add(){}, remove(){}};
    this.value = '';
    this.lastChild = {};
  }
  get childElementCount(){return this.children.length}
  setAttribute(key,value){this[key] = String(value)}
  removeAttribute(key){delete this[key]}
  addEventListener(){}
  insertAdjacentHTML(){}
  focus(){}
  scrollIntoView(){}
  close(){this.open = false}
  showModal(){this.open = true}
  append(...nodes){this.children.push(...nodes.filter(n=>n instanceof Element))}
  replaceChildren(...nodes){this.children=[]; this.append(...nodes)}
  all(){return [this,...this.children.flatMap(n=>n.all())]}
}
function openLibrary(handheld,hash=''){
  const nodes = {};
  for(const [,id] of html.slice(0,html.indexOf(embedded)).matchAll(/ id="([^"]+)"/g)) nodes[id]=new Element(id);
  nodes.library.textContent=embedded;
  const frames = [];
  const document = {
    body:new Element('body'), getElementById:id=>nodes[id],
    addEventListener(){}, querySelectorAll:()=>[],
    createElement:tag=>{const n=new Element(tag); if(tag==='iframe')frames.push(n);return n}
  };
  const location = {protocol:'https:',pathname:'/channel-42-arcade/',search:'',hash};
  function navigate(state,_,url){location.hash=url.startsWith('#')?url:''}
  const context = vm.createContext({
    document,location,history:{pushState:navigate,replaceState:navigate},
    innerWidth:handheld?393:1280,addEventListener(){},requestAnimationFrame(){},
    arcadeDevice:{handheld,canPlayStrip:!handheld}
  });
  context.window=context;
  vm.runInContext(read('controls.js'),context);
  library.runInContext(context);
  return {nodes,frames,location,run:s=>vm.runInContext(s,context),
    links:()=>nodes.grid.all().map(el=>el.href).filter(Boolean)};
}
test('every published entry has a controls classification',()=>{
  const {run}=openLibrary(false);
  assert.equal(run('games.filter(g=>!phoneGame(g.id)&&!padGame(g.id)).length'),0);
  assert.equal(run("games.filter(g=>g.html&&!phoneGame(g.id)).length"),0);
  assert.equal(run("games.filter(g=>!g.parent&&phoneGame(g.id)).length"),19);
  assert.equal(run("games.filter(g=>!g.parent&&padGame(g.id)).length"),11);
});
test('phone defaults to touch and never creates a Strip link, including search and favorites',()=>{
  const {nodes,links,run}=openLibrary(true);
  assert.equal(run('category'),'Phone touch');
  assert.equal(nodes.playFeature.href,'#play/last-strip-touch');
  assert.equal(nodes.signalLaunch.href,undefined);
  assert.ok(links().includes('#play/pocket-recess'));
  assert.ok(links().includes('#play/deck16'));
  assert.ok(links().includes('#play/slab'));
  assert.ok(nodes.grid.all().some(n=>n.textContent==='The Strip · PC only'&&!n.href));
  nodes.next.onclick();
  assert.equal(nodes.playFeature.href,'#play/overrun');
  assert.ok(nodes.stripLaunch.hidden && !nodes.stripLaunch.href);
  run("favorites.add('overrun');favorites.add('last');favorites.add('quiet')");
  for(const filter of nodes.filters.children){
    filter.onclick();
    for(const search of ['','strip','quiet','last','overrun']){
      nodes.find.value=search;nodes.find.oninput();
      assert.ok(!links().includes('#play/strip'));
      assert.ok(links().every(hash=>run('playable('+JSON.stringify(hash.slice(6))+',device)')));
      assert.ok(run('playableGames().every(g=>playable(g.id,device))'));
      assert.equal(nodes.surprise.disabled,links().length===0);
    }
    nodes.find.value='';
  }
});
test('phone bookmark gets an explanation before any iframe is created',()=>{
  const {nodes,frames,location}=openLibrary(true,'#play/strip');
  assert.equal(frames.length,0);assert.equal(location.hash,'');
  assert.ok(nodes.unavailable.open);assert.match(nodes.reason.textContent,/temporarily unavailable/);
  nodes.toTouch.onclick();
  assert.ok(!nodes.unavailable.open);assert.ok(nodes.grid.childElementCount>0);
});
test('Iron Quay has no phone board switch, including after a history change',()=>{
  const {frames,nodes,run}=openLibrary(true,'#play/overrun');
  assert.equal(frames[0].src,'games/2184/play.html?touch=on');
  assert.ok(nodes.board.hidden);assert.equal(nodes.board.onclick,null);
  run("location.hash='#play/strip'; route()");
  assert.equal(frames.length,1);assert.equal(nodes.surface.children.length,0);
  assert.ok(nodes.unavailable.open);
});
test('old Last Signal links use the correct touch builds and PC-only bookmarks stop',()=>{
  const {frames,run,nodes}=openLibrary(true,'#play/last');
  assert.equal(frames[0].src,'games/2184/last-strip-touch.html?touch=on');
  run("location.hash='#play/last-original'; route()");
  assert.equal(frames[1].src,'games/2184/last-touch.html?touch=on');
  run("location.hash='#play/deck15'; route()");
  assert.equal(frames.length,2);assert.ok(nodes.unavailable.open);
});
test('desktop keeps both Overrun boards, both Last Signal inputs and filter choices',()=>{
  const {frames,nodes,run,links}=openLibrary(false);
  assert.equal(nodes.grid.childElementCount,28);
  assert.equal(nodes.playFeature.href,'#play/last');
  assert.equal(nodes.signalLaunch.href,'#play/last-strip-touch');
  nodes.next.onclick();assert.equal(nodes.stripLaunch.href,'#play/strip');
  assert.ok(links().includes('#play/strip'));
  run("go(byId('overrun'))");
  assert.equal(frames[0].src,'games/2184/play.html');
  nodes.board.onclick();assert.equal(frames[1].src,'games/2184/strip.html');
  nodes.board.onclick();assert.equal(frames[2].src,'games/2184/play.html');
  run('leave()');
  nodes.filters.children[1].onclick();
  assert.equal(nodes.grid.childElementCount,19);
  assert.ok(!links().includes('#play/strip'));
  nodes.filters.children[2].onclick();
  assert.equal(nodes.grid.childElementCount,11);
  assert.ok(links().includes('#play/strip'));assert.ok(!links().includes('#play/plush'));
});
test('SWARM SHIFT keeps the standalone release and its two input modes',()=>{
  const game = fs.readFileSync(__dirname + '/../games/swarm-shift/index.html');
  assert.equal(game.length,36978);
  assert.equal(require('node:crypto').createHash('sha256').update(game).digest('hex'),
    'f515b807f78019dd57f271f83feb69d9c740f3113dc77f172aa9e1b49efdabba');
  for(const handheld of [true,false]){
    const {nodes,frames,run,links}=openLibrary(handheld);
    const entry=run("byId('swarm-shift')");
    assert.equal(links().filter(l=>l==='#play/swarm-shift').length,1);
    assert.equal(entry.src,'games/swarm-shift/index.html');
    assert.equal(entry.cover,'games/swarm-shift/cover.webp');
    assert.ok(fs.existsSync(__dirname + '/../' + entry.cover));
    assert.equal(run("platformLabel(byId('swarm-shift'))"),'Phone touch · Keyboard + mouse');
    nodes.filters.children[2].onclick();
    assert.ok(!links().includes('#play/swarm-shift'));
    nodes.filters.children[1].onclick();
    assert.ok(links().includes('#play/swarm-shift'));
    nodes.filters.children[5].onclick();
    nodes.find.value='swarm shift';nodes.find.oninput();
    assert.deepEqual(links(),['#play/swarm-shift']);
    run("location.hash='#play/swarm-shift';route()");
    assert.equal(frames[0].src,entry.src+(handheld?'?touch=on':''));
    assert.ok(nodes.board.hidden);
    nodes.help.onclick();
    assert.match(nodes.keys.textContent,/Drag a second finger/);
    assert.match(nodes.keys.textContent,/WASD.*Space.*EMP.*P to pause/);
    run('leave()');assert.equal(nodes.surface.children.length,0);
  }
});
