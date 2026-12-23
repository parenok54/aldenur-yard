/* Проверка: мебель внутри комнат, не пересекается, не закрывает двери; стены не попадают на окна */
const {FLATS,DEP,HALL}=require('../flats.js');let bad=0;const E=.001,hit=(a,b)=>a[0]<b[0]+b[2]-E&&b[0]<a[0]+a[2]-E&&a[1]<b[1]+b[3]-E&&b[1]<a[1]+a[3]-E;
for(const F of FLATS){const it=F.i.map(i=>[i[1],i[2],i[3],i[4],i[0]]),z=[[F.e,0,.9,.9,'entry']];
 for(const v of F.v)if(v[3]!==undefined){z.push([v[0]-.75,v[3],.75,.85,'door<']);z.push([v[0],v[3],.75,.85,'door>'])}
 for(const o of F.o)for(const d of o.slice(3)){z.push([d,HALL,.85,.85,'door in']);z.push([d,HALL-.7,.85,.7,'door out'])}
 it.forEach((a,i)=>{it.slice(i+1).forEach(b=>hit(a,b)&&(bad++,console.log(F.n[0],'overlap',a,b)));z.forEach(b=>hit(a,b)&&(bad++,console.log(F.n[0],'blocks',a,b)));
  const r=F.r.find(({q})=>a[0]>=q[0]+.05&&a[1]>=q[1]+.05&&a[0]+a[2]<=q[0]+q[2]-.05&&a[1]+a[3]<=q[1]+q[3]-.05);if(!r)bad++,console.log(F.n[0],'outside room',a)});
 for(const v of F.v)if(v[2]==DEP&&v[0]%4)bad++,console.log('wall at window',v);
 const ar=F.r.reduce((s,r)=>s+r.q[2]*r.q[3],0);F.r.forEach((a,i)=>F.r.slice(i+1).forEach(b=>hit(a.q,b.q)&&(bad++,console.log('rooms overlap',a.n,b.n))));console.log(F.n[0],'area',ar.toFixed(1),'of',(F.w*DEP).toFixed(1),'items',it.length);if(Math.abs(ar-F.w*DEP)>.01)bad++}
console.log('problems',bad);process.exit(bad?1:0)
