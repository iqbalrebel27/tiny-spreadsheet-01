// Tiny spreadsheet evaluator (SPEC.md formula subset): workbook.txt -> values.txt.
import{mkdirSync,readdirSync,readFileSync,writeFileSync}from'node:fs'
const I=process.env.MAKEFUN_INPUT_DIR??'/input',O=process.env.MAKEFUN_OUTPUT_DIR??'/output'
const VA='#VALUE!',DV='#DIV/0!',RF='#REF!',NM='#NAME?',NA='#N/A',NU='#NUM!',CI='#CIRC!',isE=v=>v?.[0]==='#'
const TOK=/\s*(?:(\d+(?:\.\d+)?)|("(?:[^"]|"")*")|(\$?[A-Z]\$?[1-9]\d{0,2}(?::\$?[A-Z]\$?[1-9]\d{0,2})?)(?![\w.(])|([A-Za-z_][\w.]*)|(<>|<=|>=|[-+*/^&=<>%(),]))/y,TOKG=new RegExp(TOK.source,'gy')
function parse(src){
const ts=[...src.matchAll(TOKG)]
let i=0
const op=v=>ts[i]?.[5]===v
const bin=(next,ops)=>()=>{let a=next();while(ops.some(op))a=['b',ts[i++][5],a,next()];return a}
const pc=a=>op('%')?(i++,pc(['u','%',a])):a
function prim(){
const t=ts[i++]
if(t[1])return['l',+t[1]]
if(t[2])return['l',t[2].slice(1,-1).replaceAll('""','"')]
if(t[3]){
const[p,q]=t[3].replaceAll('$','').split(':'),a=[p.charCodeAt(0)-64,+p.slice(1)]
if(q===undefined)return['g',...a,...a]
const b=[q.charCodeAt(0)-64,+q.slice(1)]
return['g',Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]
}
if(t[4]){
const w=t[4].toUpperCase()
if(op('(')){
i++;const args=[]
if(!op(')')){args.push(cmp());while(op(',')){i++;args.push(cmp())}}
i++;return['f',w,args]
}
return w==='TRUE'?['l',true]:w==='FALSE'?['l',false]:['l',NM]
}
const e=cmp();i++;return e
}
const un=()=>op('-')?(i++,['u','-',un()]):op('+')?(i++,un()):pc(prim())
const cmp=bin(bin(bin(bin(bin(un,['^']),['*','/']),['+','-']),['&']),['=','<>','<','>','<=','>='])
return cmp()
}
const NUMRE=/^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)\s*$/
let cells,cyc,stk
const TH=v=>{throw v},
N=v=>typeof v==='number'?v:v===null?0:isE(v)?TH(v):typeof v==='boolean'?(v?1:0):(m=>m===null?TH(VA):m[2]==='%'?+m[1]/100:+m[1])(NUMRE.exec(v)),
T=v=>isE(v)?TH(v):typeof v==='string'?v:v===null?'':typeof v==='boolean'?(v?'TRUE':'FALSE'):v===0?'0':String(Number(v.toPrecision(15))),
BL=v=>typeof v==='boolean'?v:isE(v)?TH(v):v===null?false:typeof v==='number'?v!==0:(u=>u==='TRUE'?true:u==='FALSE'?false:TH(VA))(v.toUpperCase()),
RK=v=>typeof v==='number'?0:typeof v==='string'?1:2
const D=(v,w)=>v===null?(w===null?0:typeof w==='number'?0:typeof w==='string'?'':false):v,
OR=(a,b)=>{
a=D(a,b);b=D(b,a)
const x=RK(a),y=RK(b)
return x!==y?(x<y?-1:1):x===1?(a=a.toLowerCase(),b=b.toLowerCase(),a<b?-1:a>b?1:0):a<b?-1:a>b?1:0
}
const FN=x=>isFinite(x)?x:NU,CN=(a,l,h)=>a.length>=l&&a.length<=h,IA=x=>Math.trunc(N(ev(x))),
V=(c,r)=>{
const x=cells.get(r*32+c)
if(!x)return null
if(!x.ast)return x.v
if(cyc.has(x))return CI
if(x.v!==undefined)return x.v
if(x.busy){for(let j=stk.indexOf(x);j<stk.length;j++)cyc.add(stk[j]);return CI}
x.busy=1;stk.push(x)
let v
try{v=ev(x.ast)}catch(e){v=e}
stk.pop();x.busy=0
return x.v=cyc.has(x)?CI:v===null?0:v
}
const R=n=>n[0]==='g'?n:null,CS=function*(q){for(let r=q[2];r<=q[4];r++)for(let c=q[1];c<=q[3];c++)yield V(c,r)},NS=args=>{
const out=[]
for(const a of args){
const q=R(a)
if(q)for(const v of CS(q)){if(isE(v))throw v;if(typeof v==='number')out.push(v)}
else out.push(N(ev(a)))
}
return out
}
const LK=(v,list,t)=>{
let f=-1,k=0
for(const x of list){
if(x!==null&&!isE(x)&&RK(x)===RK(v)){
const o=OR(x,v)
if(t===0){if(o===0)return k}
else if(t===1?o<=0:o>=0)f=k
else break
}
k++
}
return f
}
const AG=f=>a=>f(NS(a)),
SD=(a,l)=>!CN(a,1,2)?VA:(t=>{const n=a.length===2?IA(a[1]):1;return n<0?VA:l?t.slice(0,n):n===0?'':t.slice(-n)})(T(ev(a[0]))),
PT=(a,k)=>!CN(a,1,1)?VA:(n=>n<61||n>2958465?NU:(s=>[+s.slice(0,4),+s.slice(5,7),+s.slice(8,10)][k])(new Date((n-25569)*864e5).toISOString()))(Math.floor(N(ev(a[0])))),
LQ=(a,l,h)=>{
if(!CN(a,l,h))throw VA
const v=ev(a[0])
if(isE(v))throw v
if(v===null)throw NA
const q=R(a[1])
if(!q)throw VA
return[v,q]
}
const F={
SUM:AG(xs=>FN(xs.reduce((s,x)=>s+x,0))),
AVERAGE:AG(xs=>xs.length===0?DV:FN(xs.reduce((s,x)=>s+x,0)/xs.length)),
MIN:AG(xs=>xs.reduce((m,x)=>x<m?x:m,xs.length?xs[0]:0)),
MAX:AG(xs=>xs.reduce((m,x)=>x>m?x:m,xs.length?xs[0]:0)),
COUNT:a=>{
let n=0
for(const x of a){
const q=R(x)
if(q){for(const v of CS(q))if(typeof v==='number')n++;continue}
let v
try{v=ev(x)}catch{continue}
if(typeof v==='number'||typeof v==='boolean'||(typeof v==='string'&&NUMRE.test(v)))n++
}
return n
},
IF:a=>!CN(a,2,3)?VA:BL(ev(a[0]))?ev(a[1]):a.length===3?ev(a[2]):false,
VLOOKUP:a=>{
const[v,q]=LQ(a,3,4),col=IA(a[2])
const ap=a.length===4?BL(ev(a[3])):true
if(col<1)return VA
if(col>q[3]-q[1]+1)return RF
const k=LK(v,CS(['g',q[1],q[2],q[1],q[4]]),ap?1:0)
return k<0?NA:V(q[1]+col-1,q[2]+k)
},
INDEX:a=>{
if(!CN(a,2,3))return VA
const q=R(a[0])
if(!q)return VA
let row=IA(a[1]),col=1
if(a.length===3)col=IA(a[2])
else if(q[2]===q[4]&&q[3]>q[1]){col=row;row=1}
if(row<1||col<1)return VA
if(row>q[4]-q[2]+1||col>q[3]-q[1]+1)return RF
return V(q[1]+col-1,q[2]+row-1)
},
MATCH:a=>{
const[v,q]=LQ(a,2,3)
const t=a.length===3?Math.sign(IA(a[2])):1
if(q[2]!==q[4]&&q[1]!==q[3])return NA
const k=LK(v,CS(q),t)
return k<0?NA:k+1
},
CONCAT:a=>{
let s=''
for(const x of a){
const q=R(x)
for(const v of q?CS(q):[ev(x)])s+=T(v)
}
return s
},
LEFT:a=>SD(a,true),
RIGHT:a=>SD(a,false),
LEN:a=>!CN(a,1,1)?VA:T(ev(a[0])).length,
DATE:a=>{
if(!CN(a,3,3))return VA
const p=a.map(IA),s=Date.UTC(p[0],p[1]-1,1)/864e5+p[2]+25568
return p[0]<1900||p[0]>9999||s<61||s>2958465?NU:s
},
YEAR:a=>PT(a,0),
MONTH:a=>PT(a,1),
DAY:a=>PT(a,2),
}
function ev(n){
const[k,a,b]=n
if(k==='l')return a
if(k==='g')return a===n[3]&&b===n[4]?V(a,b):VA
if(k==='u'){const x=N(ev(b));return a==='-'?(x===0?0:-x):x/100}
if(k==='f')return F[a]?F[a](b):NM
const x=ev(b),y=ev(n[3])
if(a==='&')return T(x)+T(y)
if(CP[a]){if(isE(x))return x;if(isE(y))return y;return CP[a](OR(x,y))}
const p=N(x),q=N(y)
if(a==='+')return FN(p+q)
if(a==='-')return FN(p-q)
if(a==='*')return FN(p*q)
if(a==='/')return q===0?DV:FN(p/q)
if(p===0&&q===0)return NU
if(p===0&&q<0)return DV
const w=Math.pow(p,q)
return Number.isNaN(w)?NU:FN(w)
}
const CP={'=':o=>o===0,'<>':o=>o!==0,'<':o=>o<0,'>':o=>o>0,'<=':o=>o<=0,'>=':o=>o>=0}
for(const id of readdirSync(I)){
cells=new Map();cyc=new Set();stk=[]
for(const line of readFileSync(I+'/'+id+'/workbook.txt','utf8').split('\n')){
if(!line)continue
const[ref,s]=line.split('\t'),x={ref,c:ref.charCodeAt(0)-64,r:+ref.slice(1)}
if(s[0]==='=')x.ast=parse(s.slice(1))
else x.v=s[0]==="'"?s.slice(1):s==='TRUE'?true:s==='FALSE'?false:(m=>m?+m[1]:s)(NUMRE.exec(s))
cells.set(x.r*32+x.c,x)
}
let out=''
for(const x of cells.values()){
if(!x.ast)continue
const v=V(x.c,x.r)
out+=x.ref+'\t'+(isE(v)?v:typeof v==='string'?JSON.stringify(v):typeof v==='number'?String(v):T(v))+'\n'
}
mkdirSync(O+'/'+id,{recursive:true})
writeFileSync(O+'/'+id+'/values.txt',out)
}
