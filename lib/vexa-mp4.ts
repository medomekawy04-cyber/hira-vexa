// Bounded MP4 container check. This is not a transcoder or full decoder.
export const MAX_SHORT_VIDEO_BYTES=6*1024*1024;
type Box={kind:string;start:number;end:number};
function boxes(b:Buffer,start:number,end:number):Box[]|null{
 const out:Box[]=[];let p=start;
 while(p<end){if(end-p<8||out.length>=4096)return null;let size=b.readUInt32BE(p);const kind=b.toString("ascii",p+4,p+8);let header=8;
 if(size===1){if(end-p<16)return null;const n=b.readBigUInt64BE(p+8);if(n>BigInt(end-p))return null;size=Number(n);header=16;}else if(size===0)size=end-p;
 if(size<header||size>end-p)return null;out.push({kind,start:p+header,end:p+size});p+=size;
 }return out;
}
export function validShortMp4(b:Buffer):boolean{
 try{if(b.length<64||b.length>MAX_SHORT_VIDEO_BYTES)return false;const top=boxes(b,0,b.length);if(!top||top[0]?.kind!=="ftyp"||!top.some(x=>x.kind==="mdat"&&x.end>x.start)||top.some(x=>x.kind==="moof"))return false;
 const movie=top.find(x=>x.kind==="moov");if(!movie)return false;const children=boxes(b,movie.start,movie.end);if(!children)return false;
 const mvhd=children.find(x=>x.kind==="mvhd");if(!mvhd)return false;const p=mvhd.start;const version=b[p];let scale:number;let duration:number;
 if(version===0&&mvhd.end-p>=20){scale=b.readUInt32BE(p+12);duration=b.readUInt32BE(p+16);}else if(version===1&&mvhd.end-p>=32){scale=b.readUInt32BE(p+20);duration=Number(b.readBigUInt64BE(p+24));}else return false;
 if(!scale||!Number.isFinite(duration)||duration<=0||duration/scale>60)return false;
 return children.filter(x=>x.kind==="trak").some(track=>{const t=boxes(b,track.start,track.end);const media=t?.find(x=>x.kind==="mdia");if(!media)return false;const m=boxes(b,media.start,media.end);const h=m?.find(x=>x.kind==="hdlr");return !!h&&h.end-h.start>=12&&b.toString("ascii",h.start+8,h.start+12)==="vide";});
 }catch{return false;}
}
