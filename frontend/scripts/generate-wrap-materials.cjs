// Generates tiny repeatable grayscale optical material tiles, no external art.
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const N=128, TAU=2*Math.PI;
const root=path.join(__dirname,'../public/assets/vehicles/city-car/v1/materials');
fs.mkdirSync(root,{recursive:true});
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)));
const tor=(v,n)=>((v%n)+n)%n;
const noise=(x,y)=>{let v=(Math.imul(x+113,374761393)+Math.imul(y+271,668265263))|0;v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;};
const crc32=b=>{let c=0xffffffff;for(const byte of b){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^(-(c&1)&0xedb88320);}return (c^0xffffffff)>>>0;};
function chunk(tag,data){const header=Buffer.alloc(8);header.writeUInt32BE(data.length);header.write(tag,4);const crc=Buffer.alloc(4);crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(tag),data])));return Buffer.concat([header,data,crc]);}
function write(name,fn){const raw=Buffer.alloc((N+1)*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++)raw[y*(N+1)+x+1]=clamp(fn(x,y));const h=Buffer.alloc(13);h.writeUInt32BE(N);h.writeUInt32BE(N,4);h[8]=8;h[9]=0;fs.writeFileSync(path.join(root,name),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));}
// 2×2 diagonal twill. Alternate over/under ribbons and fine axial fibres.
write('carbon-twill.png',(x,y)=>{
 const cell=32, row=Math.floor(y/cell),col=Math.floor(x/cell);
 const vertical=tor(row-col,4)<2;
 const across=(vertical?x:y)%cell, along=vertical?y:x;
 const ribbon=Math.pow(Math.sin(Math.PI*(across+0.5)/cell),0.8);
 const strands=9*Math.sin((across+.5)*TAU/4)+5*Math.sin(along*TAU/16);
 const edge=across<2||across>=30?26:0;
 return (vertical?63:86)+(vertical?102:91)*ribbon+strands-edge+8*(noise(x,y)-.5);
});
write('brushed-metal.png',(x,y)=>{
 // Fine, straight grain with elongated variation; no broad diagonal waves.
 const band=Math.floor(y/7),t=(y%7)/7;
 const a=noise(0,band),b=noise(0,(band+1)%19);
 const row=a+(b-a)*t;
 return 127+72*(row-.5)+9*Math.sin(TAU*(x/128+noise(17,band)))+16*(noise(x,y)-.5);
});
write('matrix.png',(x,y)=>{
 const a=x%16,b=y%16;
 const rounded=(a<2||a>13||b<2||b>13)?76:151;
 return rounded+25*Math.sin(a*TAU/16)*Math.cos(b*TAU/16)+16*(noise(x,y)-.5);
});
// Subtle repeating staggered geometric microtexture, distinct from Matrix.
// Keep each unit close to Matrix's 16px pitch, not broad irregular camouflage.
write('shadow-black.png',(x,y)=>{
 const row=Math.floor(y/16),a=(x+(row%2)*8)%16,b=y%16;
 const bevel=(a<2||b<2||a>13||b>13)?78:158;
 const diagonal=((a+b)%16<8)?5:-5;
 return bevel+diagonal+10*(noise(x,y)-.5);
});
write('microflakes.png',(x,y)=>{
 const a=noise(x,y);return a>.975?230:a<.02?43:125+24*(a-.5);
});

// Metallic flake tile: dense, varied micro-particles with sparse bright glints.
write('microflakes-v2.png',(x,y)=>{
 const a=noise(x,y), b=noise(x+193,y+431);
 return a>.94?220+35*b:a<.09?45+32*b:96+66*b;
});
