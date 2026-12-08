import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=name=>JSON.parse(readFileSync(new URL('../public/'+name,import.meta.url)));
test('every card across all four modes has a distinct approved artwork mapping',()=>{
 const cards=[...read('card-data.json'),...Object.values(read('mode-card-data.json')).flat()],manifest=read('tinted-cards.json');
 const types=[...new Set(cards.map(c=>c.id))];assert.equal(types.length,45);assert.deepEqual(Object.keys(manifest).sort(),types.sort());
 const regions=new Set();for(const art of Object.values(manifest)){const [x,y,w,h]=art.rect,[sw,sh]=art.size;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=sw&&y+h<=sh);assert.ok(existsSync(new URL('../public'+art.sheet,import.meta.url)));regions.add(JSON.stringify(art));}assert.equal(regions.size,45);
});
