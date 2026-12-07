import {RECIPES} from './recipes.mjs';
export {RECIPES};
export const CLASSIC={exploding:4,defuse:6,attack:4,skip:4,nope:5,favor:4,shuffle:4,future:5,taco:4,potato:4,melon:4,beard:4,rainbow:4};
export const ZOMBIE_GROUPS={attack:[2,0],attackDead:[0,3],clairvoyance:[1,1],clone:[1,2],dig:[2,2],favor:[1,2],feed:[0,2],grave:[0,1],nope:[2,3],future:[2,2],shuffleNow:[1,1],skip:[1,2],superSkip:[1,1],zombie:[2,3],lantern:[2,2],decat:[2,2],electro:[2,2],vampire:[2,2]};
export const MODES={classic:{name:'Classic',min:2,max:5,total:56,description:'Original Edition. One guaranteed Defuse and seven random cards.'},party:{name:'Party Pack',min:2,max:10,total:120,description:'Paw-print decks for 2–3, non-paw for 4–7, both for 8–10.'},zombie:{name:'Zombie Kittens',min:2,max:5,total:61,description:'Keep your hand after death, play NOW cards, and return through revival.'},recipes:{name:'Recipes for Disaster',min:2,max:5,total:121,description:'Choose an official recipe with its own deck, setup, and player limits.'}};
export const modeOf=r=>r.mode||'party';
export const recipeOf=r=>RECIPES.find(x=>x.id===r.recipe)||RECIPES[0];
export const limits=r=>modeOf(r)==='recipes'?{min:recipeOf(r).min,max:recipeOf(r).max}:MODES[modeOf(r)];
