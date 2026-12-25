// Independent basemap: no network, no imported map geometry, no implied georeference.
export function drawBackground(ctx,{mode,width,height,bounds,project,image}){
 ctx.save();
 ctx.fillStyle='#101925';ctx.fillRect(0,0,width,height);
 if(mode==='decorative'){
  const g=ctx.createLinearGradient(0,0,width,height);
  g.addColorStop(0,'#111b27');g.addColorStop(.42,'#293529');g.addColorStop(1,'#201f31');
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
  // Original decorative curves, not geography or game art.
  ctx.strokeStyle='rgba(196,181,140,0.12)';ctx.lineWidth=1.5;
  for(let i=1;i<=8;i++){
   const y=height*i/9;ctx.beginPath();ctx.moveTo(0,y);
   ctx.bezierCurveTo(width*.28,y-height*.2,width*.63,y+height*.23,width,y-height*.10);ctx.stroke();
  }
 }else if(mode==='local'&&image){
  // Uncalibrated reference only: fit the entire image in the current viewport, never move nodes.
  const scale=Math.min(width/image.width,height/image.height),w=image.width*scale,h=image.height*scale;
  ctx.globalAlpha=.52;ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);ctx.globalAlpha=1;
 }
 if(mode==='grid'){
  ctx.lineWidth=1;ctx.strokeStyle='#293649';ctx.setLineDash([]);
  for(let x=bounds.minX;x<=bounds.maxX;x+=5){
   const a=project({block_x:x,block_y:bounds.minY}),b=project({block_x:x,block_y:bounds.maxY});
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  for(let y=bounds.minY;y<=bounds.maxY;y+=5){
   const a=project({block_x:bounds.minX,block_y:y}),b=project({block_x:bounds.maxX,block_y:y});
   ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
 }
 ctx.restore();
}
