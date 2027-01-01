import {croppedBounds} from '../data/graphicCollection';
import {useLayoutEffect,useRef,useState} from 'react';
import {graphicPlane,graphicCanvasPoint} from '../data/graphicPlacement';

const maskCache=new Map();
function bodyMask(url,w,h,x,y,scale,sourceWidth,sourceHeight){
 const key=[url,w,h,x,y,scale,sourceWidth,sourceHeight].join('|');
 if(!maskCache.has(key)){
  const task=image(url).then(img=>{if(!img)return null;const el=document.createElement('canvas');el.width=w;el.height=h;el.getContext('2d').setTransform(scale,0,0,scale,-x*scale,-y*scale);el.getContext('2d').drawImage(img,0,0,sourceWidth,sourceHeight);return el;});
  maskCache.set(key,task);if(maskCache.size>4)maskCache.delete(maskCache.keys().next().value);
 }
 return maskCache.get(key);
}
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
  const canvas=useRef(null),host=useRef(null),[size,setSize]=useState({width:0,height:0}),[assets,setAssets]=useState(null);
  const [x,y,w,h]=viewBox,scale=2560/w;
  useLayoutEffect(()=>{
    const el=host.current;const measure=()=>setSize({width:el.clientWidth,height:el.clientHeight});
    measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();
  },[]);
  const corners=['motif','text','image'].filter(item=>item==='motif'?motif:item==='text'?g.text:logo).flatMap(item=>{
    const p=placement(item),base=bounds(item),b=croppedBounds(item==='text'&&!Object.values(p.crop||{}).some(v=>v>0)?{...base,x:base.x-150,width:base.width+300}:base,p.crop);
    return [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([cx,cy])=>graphicCanvasPoint(view,p,{x:cx*(p.flipX?-1:1),y:cy*(p.flipY?-1:1)},vehicle,item));
  });
  // Allocate only the decal's occupied region, quantised to avoid reallocating
  // the backing store on every subpixel move. The approved assets are untouched.
  const left=Math.max(x,Math.floor((Math.min(...corners.map(p=>p.x))-8)/128)*128),top=Math.max(y,Math.floor((Math.min(...corners.map(p=>p.y))-8)/128)*128);
  const right=Math.min(x+w,Math.ceil((Math.max(...corners.map(p=>p.x))+8)/128)*128),bottom=Math.min(y+h,Math.ceil((Math.max(...corners.map(p=>p.y))+8)/128)*128);
  const roi={x:Number.isFinite(left)?left:x,y:Number.isFinite(top)?top:y,width:Math.max(1,right-left),height:Math.max(1,bottom-top)};
  const ratio=Math.min(size.width/w,size.height/h)||0;
  useLayoutEffect(()=>{
    let cancelled=false;
    Promise.all([bodyMask(mask,2560,Math.round(h*scale),x,y,scale,width,height),image(motif),image(motif&&source),image(logo)]).then(([body,pattern,base,mark])=>{
      if(cancelled)return;
      // The reference is only used for shading. Keep its cache smaller than the decal surface.
      const texture=base&&tint(base,color,1600,Math.round(1600*height/width));
      let logoMark=mark;
      if(mark&&g.colorize){logoMark=document.createElement('canvas');logoMark.width=mark.width;logoMark.height=mark.height;const c=logoMark.getContext('2d');c.drawImage(mark,0,0);c.globalCompositeOperation='source-in';c.fillStyle=color;c.fillRect(0,0,mark.width,mark.height);}
      setAssets(body?{body,pattern,mark:logoMark,texture}:null);
    }).catch(()=>{if(!cancelled)setAssets(null);});
    return ()=>{cancelled=true;};
  },[mask,motif,source,logo,color,g.colorize,width,height,scale]);

  const drawingKey=JSON.stringify(['motif','text','image'].map(item=>placement(item)));
  useLayoutEffect(()=>{
    const el=canvas.current,ctx=el.getContext('2d');
    if(!ctx)return;
    ctx.clearRect(0,0,el.width,el.height);
    if(!assets)return;
    const frame=()=>ctx.setTransform(scale,0,0,scale,-roi.x*scale,-roi.y*scale);
    const transform=(item,mirror=false)=>{
      const p=placement(item);
      ctx.transform(...graphicPlane(view,p,vehicle,item).matrix.map(n=>n*p.scale),p.x,p.y);
      ctx.rotate(p.rotation*Math.PI/180);
      ctx.scale((Boolean(p.flipX)!==Boolean(mirror)?-1:1)*(p.scaleX||1),(p.flipY?-1:1)*(p.scaleY||1));
      if(Object.values(p.crop||{}).some(v=>v>0)){const b=croppedBounds(bounds(item),p.crop);ctx.beginPath();ctx.rect(b.x,b.y,b.width,b.height);ctx.clip();}
    };
    ctx.save();
    frame();
    if(assets.pattern&&assets.texture&&motifPreset){
      const b=bounds('motif');
      ctx.save();transform('motif',view==='rear'&&motifPreset.mirror);
      ctx.drawImage(assets.pattern,b.x,b.y,b.width,b.height);ctx.restore();
      frame();
      ctx.globalCompositeOperation='source-in';
      ctx.drawImage(assets.texture,0,0,width,height);
      ctx.globalCompositeOperation='source-over';
    }
    if(g.text?.trim()){
      ctx.save();transform('text');
      ctx.font='bold 200px Arial, Helvetica, sans-serif';
      ctx.textAlign='center';ctx.fillStyle=color;
      if(g.text.length>12)ctx.scale(1500/Math.max(1,ctx.measureText(g.text).width),1);
      ctx.fillText(g.text,0,65);ctx.restore();
      frame();
    }
    if(assets.mark){
      const a=assets.mark.naturalWidth||assets.mark.width,b=assets.mark.naturalHeight||assets.mark.height,s=Math.min(1200/a,450/b);
      ctx.save();transform('image');
      ctx.globalAlpha=.97;
      ctx.drawImage(assets.mark,-a*s/2,-b*s/2,a*s,b*s);
      ctx.restore();ctx.globalAlpha=1;
      frame();
    }
    ctx.globalCompositeOperation='destination-in';
    ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(assets.body,(roi.x-x)*scale,(roi.y-y)*scale,el.width,el.height,0,0,el.width,el.height);
    ctx.restore();
  },[assets,drawingKey,g.text,logo,motif,color,view,vehicle,x,y,w,h,roi.x,roi.y,roi.width,roi.height]);
  return <div ref={host} className="absolute inset-0 pointer-events-none" aria-hidden="true"><canvas ref={canvas}
    width={Math.ceil(roi.width*scale)} height={Math.ceil(roi.height*scale)}
    style={{position:'absolute',left:(size.width-w*ratio)/2+(roi.x-x)*ratio,top:(size.height-h*ratio)/2+(roi.y-y)*ratio,width:roi.width*ratio,height:roi.height*ratio,pointerEvents:'none'}}/></div>;
}
