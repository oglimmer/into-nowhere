import {test} from 'node:test'
import assert from 'node:assert/strict'
import {menuDirection,shopNeighbor} from '../public/navigation.js'
import {goods} from '../public/game.js'

const count=goods.length+1 // The final tile is Launch.

test('every shop move stays in the same row or column and stops at edges',()=>{
  for(const columns of [1,2]){
    const launch=count-1
    for(let i=0;i<launch;i++){
      const move=direction=>shopNeighbor(i,direction,columns,count)
      const row=Math.floor(i/columns),column=i%columns
      assert.equal(move('up'),Math.max(0,row-1)*columns+column)
      assert.equal(move('down'),Math.min(launch,(row+1)*columns+column))
      assert.equal(move('left'),row*columns+Math.max(0,column-1))
      assert.equal(move('right'),row*columns+Math.min(columns-1,column+1))
    }
    for(let col=0;col<columns;col++){
      assert.equal(shopNeighbor(launch,'up',columns,count,col),launch-columns+col)
      for(const dir of ['down','left','right'])assert.equal(shopNeighbor(launch,dir,columns,count,col),launch)
    }
  }
})

test('the D-pad takes priority over stick drift and can reach Launch',()=>{
  let index=0
  for(const [button,expected] of [[13,2],[13,4],[13,6],[13,8],[13,10],[12,8],[15,9],[15,9],[12,7],[14,6],[14,6]]){
    const direction=menuDirection({[button]:true},-.7,-.9,null)
    index=shopNeighbor(index,direction,2,count)
    assert.equal(index,expected)
  }
})

test('stick direction follows the dominant axis and resists diagonal jitter',()=>{
  assert.equal(menuDirection([],0,.4,null),null)
  assert.equal(menuDirection([],-.6,.9,null),'down')
  assert.equal(menuDirection([],-.73,.69,'down'),'down')
  assert.equal(menuDirection([],-.95,.32,'down'),'left')
  assert.equal(menuDirection([],-.49,0,'left'),'left')
  assert.equal(menuDirection([],0,0,'left'),null)
  assert.equal(menuDirection([],.8,-.4,null),'right')
  assert.equal(menuDirection([],.1,-.8,'right'),'up')
})
