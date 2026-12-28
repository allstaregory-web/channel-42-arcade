const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(__dirname + '/../games/2184/' + path, 'utf8');
const detect = read('device.js');
const page = read('strip.html');
const loader = page.match(/<script>([\s\S]*?)<\/script>/)[1];
const payload = read('strip-b10.txt');

async function visit({ua = '', data, points = 0, coarse = false, fine = false, hover = fine, missing = false, error = false}) {
  const requests = [], writes = [], status = {};
  const context = vm.createContext({
    navigator: {userAgent:ua, userAgentData:data, maxTouchPoints:points},
    location: {search:'?lite=off&touch=off'},
    matchMedia: q => ({matches:q === '(pointer: coarse)' ? coarse :
      q === '(pointer: fine)' ? fine : q === '(pointer: fine) and (hover: hover)' && fine && hover}),
    document: {getElementById:()=>status, open(){}, write:s=>writes.push(s), close(){}},
    fetch: async path => { requests.push(path); return {ok:!error, text:async()=>payload}; }
  });
  context.window = context;
  if (!missing) vm.runInContext(detect, context);
  vm.runInContext(loader, context);
  await new Promise(resolve => setImmediate(resolve));
  return {requests, writes, status};
}
test('standalone URL has no game preload, executable fallback or auto-redirect', () => {
  assert.ok(page.length < 6000);
  assert.deepEqual([...page.matchAll(/\bsrc="([^"]+)"/g)].map(m=>m[1]), ['device.js']);
  assert.doesNotMatch(page, /<iframe|<link|http-equiv|<canvas/i);
});
for (const [name, device] of Object.entries({
  Android:{ua:'Linux Android Mobile', points:5, coarse:true},
  'Android desktop mode':{ua:'X11 Linux x86_64',points:5, fine:true},
  'Android platform hint':{data:{platform:'Android'},fine:true},
  'iPhone with pointer':{ua:'iPhone',fine:true}, 'iPad desktop mode':{ua:'Macintosh',points:5,fine:true},
  'mobile hint':{data:{mobile:true},fine:true}, 'coarse input':{coarse:true},
  'touch, no pointer data':{points:5}, 'no hover':{fine:true,hover:false},
  'unknown input':{}, 'missing detector':{missing:true,fine:true}
})) test(name+' downloads and runs no Strip build',async()=>{
  const {requests,writes} = await visit(device);
  assert.deepEqual(requests,[]); assert.deepEqual(writes,[]);
});
test('computer loads only the original board', async()=>{
  const {requests,writes} = await visit({ua:'Windows NT',fine:true});
  assert.deepEqual(requests,['strip-b10.txt']);
  assert.equal(writes.length,1); assert.equal(writes[0],payload);
  assert.match(payload,/BUILD B10/);
});
test('unavailable build leaves the return link in place', async()=>{
  const {writes,status} = await visit({fine:true,error:true});
  assert.deepEqual(writes,[]); assert.match(status.textContent,/couldn’t load/);
});
