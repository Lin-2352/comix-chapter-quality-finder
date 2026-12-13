import sharp from 'sharp';
import { createHash } from 'node:crypto';

// Describe horizontal slices at a fixed reading width, independent of page splits.
export async function describePage(bytes, page, region) {
  const image = sharp(bytes, { limitInputPixels: 48_000_000 });
  const { width, height } = await image.metadata();
  const { data, info } = await image.resize({width:512}).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject:true });
  const native = await image.clone().greyscale().raw().toBuffer();
  // Compare eight-pixel grid boundaries with adjacent gradients at native scale.
  const blocks=[];
  for(let y=0;y<height;y+=16){
    let boundary=0,interior=0;
    for(let row=y;row<Math.min(y+16,height);row+=2){
      for(let x=8;x+2<width;x+=8){
        const i=row*width+x;
        boundary+=Math.abs(native[i]-native[i-1]);
        interior+=(Math.abs(native[i-1]-native[i-2])+Math.abs(native[i+1]-native[i]))/2;
      }
    }
    blocks.push((boundary+100)/(interior+100));
  }
  const pixelHash = createHash("sha256").update(await image.clone().toColourspace("srgb").ensureAlpha().raw().toBuffer()).digest("hex");
  const tiles = [];
  for (let y = 0; y + 64 <= info.height; y += 16) {
    const bins = new Float64Array(32);
    let detail = 0, edge = 0;
    for (let row = 0; row < 64; row += 2) {
      for (let x = 2; x < 510; x += 2) {
        const i = (y + row) * 512 + x;
        bins[(row >> 4) * 8 + (x >> 6)] += data[i];
        detail += Math.abs(data[i-1] - 2*data[i] + data[i+1]);
        edge += Math.abs(data[i-1] - data[i+1]);
      }
    }
    const mean = bins.reduce((a,b)=>a+b,0) / bins.length;
    const std = Math.sqrt(bins.reduce((a,b)=>a+(b-mean)**2,0)/bins.length);
    if (std < 2400 || edge < 5000) continue;
    const nativeY=Math.round(y*width/512);
    const grid=blocks.slice(Math.floor(nativeY/16),Math.max(Math.floor(nativeY/16)+1,Math.ceil((y+64)*width/512/16))).sort((a,b)=>a-b);
    tiles.push({blockRatio:grid[Math.floor(grid.length/2)],y:Math.round(y*width/512), key:Array.from(bins,v=>Math.round(25*(v-mean)/std)), detail:detail/edge});
  }
  return {page,region,width,height,pixelHash,sha256:createHash('sha256').update(bytes).digest('hex'),tiles};
}
