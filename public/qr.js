// QR Code version 5-L, byte mode, mask 0.
export function drawQR(canvas,value){
 const bytes=[...new TextEncoder().encode(value)];if(bytes.length>106)throw Error('주소가 QR 용량을 초과합니다');
 let bits=[];const put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1)};
 put(4,4);put(bytes.length,8);bytes.forEach(b=>put(b,8));put(0,Math.min(4,864-bits.length));while(bits.length%8)bits.push(0);
 let data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
 for(let i=0;data.length<108;i++)data.push(i%2?17:236);
 const mul=(a,b)=>{let z=0;for(;b;b>>=1){if(b&1)z^=a;a<<=1;if(a&256)a^=0x11d}return z};
 let gen=[1],root=1;for(let i=0;i<26;i++){let next=Array(gen.length+1).fill(0);gen.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root)});gen=next;root=mul(root,2)}
 let rem=[...data,...Array(26).fill(0)];for(let i=0;i<108;i++){let f=rem[i];for(let j=0;j<gen.length;j++)rem[i+j]^=mul(gen[j],f)}
 let stream=[];for(const b of [...data,...rem.slice(108)])for(let i=7;i>=0;i--)stream.push(b>>i&1);
 const n=37,m=Array.from({length:n},()=>Array(n).fill(null));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)m[y][x]=v};
 for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){let d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4?1:0)}
 for(let i=8;i<n-8;i++){set(6,i,i%2===0?1:0);set(i,6,i%2===0?1:0)}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(30+dx,30+dy,Math.max(Math.abs(dx),Math.abs(dy))===1?0:1);
 const fmt=0x77c4,bit=i=>fmt>>i&1;
 for(let i=0;i<6;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
 for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,n-15+i,bit(i));set(8,n-8,1);
 let k=0,up=true;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let t=0;t<n;t++){let y=up?n-1-t:t;for(let j=0;j<2;j++){let x=right-j;if(m[y][x]===null){let v=stream[k++]||0;set(x,y,v^((x+y)%2===0?1:0))}}}up=!up}
 const scale=5;canvas.width=canvas.height=(n+8)*scale;const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#000';m.forEach((row,y)=>row.forEach((v,x)=>{if(v)c.fillRect((x+4)*scale,(y+4)*scale,scale,scale)}));
}
