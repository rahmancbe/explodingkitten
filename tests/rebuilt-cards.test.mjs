import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url)));
test('approved rebuild covers all mode cards, with a separate Zombie explosion',()=>{
 const types=[...new Set([...read('card-data.json'),...Object.values(read('mode-card-data.json')).flat()].map(c=>c.id))];
 const art=read('rebuilt-cards.json');
 assert.deepEqual(Object.keys(art).sort(),[...types,'explodingZombie'].sort());
 const regions=new Set();
 for(const design of Object.values(art)){
  const [x,y,w,h]=design.rect,[sw,sh]=design.size;
  assert.ok(x>=0&&y>=0&&w>=400&&h>=500&&x+w<=sw&&y+h<=sh);
  assert.ok(existsSync(new URL('../public'+design.sheet,import.meta.url)));
  regions.add(JSON.stringify(design));
 }
 assert.equal(regions.size,46);
 assert.notEqual(art.exploding.sheet,art.explodingZombie.sheet);
});
