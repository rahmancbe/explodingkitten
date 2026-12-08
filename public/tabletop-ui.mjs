// Per-room unread state. Historical messages are read on first arrival.
export function createChatTracker(){
 let room=null,seen=new Set(),unread=new Set();
 return {update(code,messages,me,reading=false){
  if(room!==code){room=code;seen=new Set(messages.map(m=>m.id));unread.clear();}
  for(const m of messages){if(!seen.has(m.id)&&m.playerId!==me)unread.add(m.id);seen.add(m.id);}
  if(reading)unread.clear();return unread.size;
 },read(){unread.clear();},get count(){return unread.size;}};
}
