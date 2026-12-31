import {useLayoutEffect,useRef,useState} from 'react';
import {graphicPlane} from '../data/graphicPlacement';

function image(url){
  if(!url)return null;
  const img=new Image();
  img.src=url;
  return img.decode().then(()=>img,()=>null);
}

// Same sRGB luminance and tint as the SVG color matrix, computed only
// when the reference or colour changes, never during a gesture.
function tint(source,color,w,h){
  const surface=document.createElement('canvas');
  surface.width=w;surface.height=h;
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0,w,h);
  const pixels=ctx.getImageData(0,0,w,h),d=pixels.data;
  const [r,g,b]=color.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16)/255);
  for(let i=0;i<d.length;i+=4){
    const l=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
    d[i]=l*r;d[i+1]=l*g;d[i+2]=l*b;
  }
  ctx.putImageData(pixels,0,0);
  return surface;
}

// Bound intermediate surfaces independently of CSS zoom and device DPR.
// Only the car decal pass is rasterised. The handles remain vector geometry.
export function CarDecals({layer,view,viewBox,width,height,placement,bounds,color}){
  const {graphic:g,vehicle='city_car',mask,motif,motifPreset,source}=layer;
  const logo=g.logo?.data;
  const canvas=useRef(null),[assets,setAssets]=useState(null);
  const [x,y,w,h]=viewBox,scale=2560/w;
  useLayoutEffect(()=>{
    let cancelled=false;
    Promise.all([image(mask),image(motif),image(motif&&source),image(logo)]).then(([body,pattern,base,mark])=>{
      if(cancelled)return;
      // The reference is only used for shading. Keep its cache smaller than the decal surface.
      const texture=base&&tint(base,color,1600,Math.round(1600*height/width));
      setAssets(body?{body,pattern,mark,texture}:null);
    }).catch(()=>{if(!cancelled)setAssets(null);});
    return ()=>{cancelled=true;};
  },[mask,motif,source,logo,color,width,height,scale]);

  useLayoutEffect(()=>{
    const el=canvas.current,ctx=el.getContext('2d');
    if(!ctx)return;
    ctx.clearRect(0,0,el.width,el.height);
    if(!assets)return;
    const frame=()=>ctx.setTransform(scale,0,0,scale,-x*scale,-y*scale);
    const transform=(item,mirror=false)=>{
      const p=placement(item);
      ctx.transform(...graphicPlane(view,p,vehicle,item).matrix.map(n=>n*p.scale),p.x,p.y);
      ctx.rotate(p.rotation*Math.PI/180);
      ctx.scale(Boolean(p.flipX)!==Boolean(mirror)?-1:1,p.flipY?-1:1);
    };
    ctx.save();
    frame();
    if(assets.pattern&&assets.texture&&motifPreset){
      const b=bounds('motif');
      transform('motif',view==='rear'&&motifPreset.mirror);
      ctx.drawImage(assets.pattern,b.x,b.y,b.width,b.height);
      frame();
      ctx.globalCompositeOperation='source-in';
      ctx.drawImage(assets.texture,0,0,width,height);
      ctx.globalCompositeOperation='source-over';
    }
    if(g.text?.trim()){
      transform('text');
      ctx.font='bold 200px Arial, Helvetica, sans-serif';
      ctx.textAlign='center';ctx.fillStyle=color;
      if(g.text.length>12)ctx.scale(1500/Math.max(1,ctx.measureText(g.text).width),1);
      ctx.fillText(g.text,0,65);
      frame();
    }
    if(assets.mark){
      const {naturalWidth:a,naturalHeight:b}=assets.mark,s=Math.min(1200/a,450/b);
      transform('image');
      ctx.globalAlpha=.97;
      ctx.drawImage(assets.mark,-a*s/2,-b*s/2,a*s,b*s);
      ctx.globalAlpha=1;
      frame();
    }
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(assets.body,0,0,width,height);
    ctx.restore();
  });
  return <canvas ref={canvas} width={2560} height={Math.round(h*scale)} aria-hidden="true"
    className="absolute inset-0 h-full w-full object-contain pointer-events-none"/>;
}
