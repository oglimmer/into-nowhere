// Keep the full grid, including unavailable upgrades, so a purchase never shifts a row.
export function shopNeighbor(index,direction,columns,count){
  if(direction==='up' && index>=columns)return index-columns
  if(direction==='down' && index+columns<count)return index+columns
  if(direction==='left' && index%columns>0)return index-1
  if(direction==='right' && index%columns<columns-1 && index+1<count)return index+1
  return index
}

export function menuDirection(buttons,x,y,previous){
  for(const [index,direction] of [[12,'up'],[13,'down'],[14,'left'],[15,'right']]){
    if(buttons[index])return direction
  }
  const horizontal=x<0?'left':'right',vertical=y<0?'up':'down'
  const ax=Math.abs(x),ay=Math.abs(y)
  // A small release margin avoids extra steps near the threshold or a diagonal.
  if(previous===horizontal && ax>.35 && ax+.15>=ay)return previous
  if(previous===vertical && ay>.35 && ay+.15>=ax)return previous
  if(Math.max(ax,ay)<.55)return null
  return ax>ay?horizontal:vertical
}
