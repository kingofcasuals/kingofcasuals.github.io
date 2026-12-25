// Independent basemap: no network, no imported map geometry, no implied georeference.
export function drawBackground(ctx,{mode,width,height,bounds,project,image}){
 ctx.save();
 ctx.fillStyle='#101925';ctx.fillRect(0,0,width,height);
 if(mode==='decorative'){
  // Abstract, original hillshade. Anchor the decoration in the recorded
  // coordinate space so zoom and pan move it with the schematic; the pattern
  // is not survey data, a geographic feature, or an in-game map.
  ctx.fillStyle='#171d1b';ctx.fillRect(0,0,width,height);
  const dx=Math.max(1,bounds.maxX-bounds.minX),dy=Math.max(1,bounds.maxY-bounds.minY);
  const point=(u,v)=>project({block_x:bounds.minX+u*dx,block_y:bounds.minY+v*dy});
  const span=Math.max(1,Math.abs(point(1,1).x-point(0,0).x),Math.abs(point(1,1).y-point(0,0).y));
  for(const [u,v,r,light,dark] of [
   [.12,.10,.68,'#5b4e31','#171d1b00'],[.82,.70,.73,'#484e36','#171d1b00'],
   [.35,.78,.49,'#6a5838','#171d1b00'],[.91,.18,.43,'#394b3d','#171d1b00'],
   [.46,.38,.36,'#283b33','#171d1b00']]){
    const p=point(u,v),g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,span*r);
    g.addColorStop(0,light);g.addColorStop(.38,light+'a0');g.addColorStop(1,dark);
    ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
  }
  // Fine fixed-world ink contours create a quiet topographic texture; no
  // contour corresponds to actual terrain, route, border, or elevation.
  for(let j=-14;j<=34;j++){
   ctx.beginPath();
   for(let i=-18;i<=48;i++){
    const u=i/30,v=j/24+.048*Math.sin(u*8+j*.32)+.032*Math.cos(u*15-j*.17)+.018*Math.sin(u*29+j*.65);
    const p=point(u,v);if(i===-18)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
   }
   ctx.lineWidth=j%4===0?1.25:.7;ctx.strokeStyle=j%4===0?'rgba(205,187,133,.17)':'rgba(176,167,120,.09)';ctx.stroke();
  }
  // Short faint hatch marks give the background texture without mimicking
  // terrain features or introducing graphic labels/false locations.
  ctx.lineWidth=.8;ctx.strokeStyle='rgba(222,209,164,.07)';ctx.beginPath();
  for(let row=-8;row<=24;row++)for(let col=-12;col<=32;col++){
   const u=col/20+.012*Math.sin(row*5+col*7),v=row/18+.008*Math.cos(col*4-row*3);
   const p=point(u,v),q=point(u+.008,v+.012);ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
  }
  ctx.stroke();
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
