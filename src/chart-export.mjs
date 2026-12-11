// Optional download compositor; public screenshot() stays synchronous.
export function downloadChart(canvas,{title,subTitle,caption,stamp,background,ink,accent,markerRoot}){
  const result=document.createElement('canvas'),ratio=canvas.width/canvas.clientWidth;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  result.width=canvas.width;result.height=Math.ceil((height+112)*ratio);
  const pen=result.getContext('2d');pen.scale(ratio,ratio);
  pen.fillStyle=background;pen.fillRect(0,0,width,height+112);
  pen.fillStyle=accent;pen.font='bold 12px system-ui';pen.fillText('Lumen',12,19);
  pen.fillStyle=ink;pen.font='bold 20px system-ui';pen.fillText(title,12,46,width-24);
  pen.font='11px monospace';pen.fillText(subTitle,12,64,width-24);
  pen.drawImage(canvas,0,74,width,height);
  const anchors=markerRoot.querySelector('.trade-anchors');
  if(anchors&&!anchors.hidden)pen.drawImage(anchors,0,74,parseFloat(anchors.style.width),parseFloat(anchors.style.height));
  const origin=markerRoot.getBoundingClientRect();
  function bounds(node){
    const box=node.getBoundingClientRect();
    return [box.left-origin.left,74+box.top-origin.top,box.width,box.height];
  }
  for(const button of markerRoot.querySelectorAll('.trade-marker')){
    if(button.hidden||!button.querySelector('.trade-avatar'))continue;
    const [left,top,w,h]=bounds(button),style=getComputedStyle(button),r=h/2;
    if(style.outlineStyle!=='none'){
      const gap=parseFloat(style.outlineOffset)+parseFloat(style.outlineWidth)/2;
      pen.strokeStyle=style.outlineColor;pen.lineWidth=parseFloat(style.outlineWidth);
      pen.beginPath();pen.roundRect(left-gap,top-gap,w+2*gap,h+2*gap,r+gap);pen.stroke();
    }
    pen.fillStyle=style.backgroundColor;pen.strokeStyle=style.borderTopColor;pen.lineWidth=1;
    pen.beginPath();pen.roundRect(left+.5,top+.5,w-1,h-1,r-.5);pen.fill();pen.stroke();
    const avatar=button.querySelector('.trade-avatar'),img=avatar.querySelector('img');
    const [ax,ay,aw,ah]=bounds(avatar),avatarStyle=getComputedStyle(avatar);
    pen.save();pen.beginPath();pen.arc(ax+aw/2,ay+ah/2,aw/2,0,Math.PI*2);pen.clip();
    pen.fillStyle=avatarStyle.backgroundColor;pen.fillRect(ax,ay,aw,ah);
    if(avatar.classList.contains('has-image')&&img?.naturalWidth){
      const crop=Math.min(img.naturalWidth,img.naturalHeight);
      pen.drawImage(img,(img.naturalWidth-crop)/2,(img.naturalHeight-crop)/2,crop,crop,ax,ay,aw,ah);
    }else{
      pen.fillStyle=avatarStyle.color;pen.font=avatarStyle.font;pen.textAlign='center';pen.textBaseline='middle';
      pen.fillText(avatar.textContent,ax+aw/2,ay+ah/2);
    }
    pen.restore();
    pen.strokeStyle=style.color;pen.lineWidth=1.5;
    pen.beginPath();pen.arc(ax+aw/2,ay+ah/2,aw/2-.75,0,Math.PI*2);pen.stroke();
    const badge=button.querySelector('.trade-marker-label');
    if(!badge?.textContent)continue;
    const [bx,by,bw,bh]=bounds(badge),badgeStyle=getComputedStyle(badge);
    pen.fillStyle=badgeStyle.backgroundColor;pen.beginPath();
    pen.roundRect(bx,by,bw,bh,parseFloat(badgeStyle.borderTopLeftRadius));pen.fill();
    pen.save();pen.textBaseline='middle';pen.textAlign='center';pen.font=badgeStyle.font;
    pen.fillStyle=badgeStyle.color;pen.fillText(badge.textContent,bx+bw/2,by+bh/2);pen.restore();
  }
  pen.font='11px monospace';
  pen.fillStyle=ink;
  pen.fillText(caption,12,height+90,width-24);pen.fillText(stamp,12,height+106,width-24);
  result.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=title.replace(/[^\p{L}\p{N}_-]+/gu,'-')+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  },'image/png');
}

