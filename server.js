const http=require("http"),fs=require("fs"),path=require("path"),crypto=require("crypto");
const PAGINA=fs.readFileSync(path.join(__dirname,"index.html"));
const TIMES=[["Siri","#d93a22"],["Onda","#0670b0"],["Sol","#a86400"],["Coqueiro","#1e7d4f"],["Concha","#a23b8f"],["Polvo","#5b4bb7"]];
const PONTOS=[5,3,1], salas=new Map();
function cartela(){
  const s=Array.from({length:40},(_,i)=>i+1),c=[];
  while(c.length<24)c.push(s.splice(crypto.randomInt(s.length),1)[0]);
  return c.sort((a,b)=>a-b);
}
function agir(d){
  if(d.a==="criar"){
    for(const [k,v] of salas)if(Date.now()-v.uso>43200000)salas.delete(k);
    if(salas.size>=200)throw "Muitas salas abertas";
    const n=Math.min(6,Math.max(2,Number(d.times)||4));
    let sala;do sala=String(crypto.randomInt(1000,10000));while(salas.has(sala));
    const chave=crypto.randomUUID();
    salas.set(sala,{chave,senha:String(d.senha||""),times:TIMES.slice(0,n).map(([nome,cor])=>({nome,cor,pontos:0})),
      jogadores:new Map(),saidos:[],vencedores:[],rodada:1,uso:Date.now()});
    return {sala,chave};
  }
  const s=salas.get(String(d.sala));
  if(!s)throw "Sala não encontrada";
  s.uso=Date.now();
  if(d.a==="entrar"){
    if(s.senha&&s.senha!==String(d.senha||""))throw "Senha errada";
    const nome=String(d.nome||"").trim().slice(0,20);
    if(!nome)throw "Escreva teu nome";
    if(s.jogadores.size>=100)throw "Sala cheia";
    const id=crypto.randomUUID();
    s.jogadores.set(id,{nome,time:null,cartela:cartela()});
    return {sala:String(d.sala),id};
  }
  const host=d.chave===s.chave, eu=s.jogadores.get(d.id);
  if(!host&&!eu)throw "Você saiu da sala";
  if(host){
    const restam=Array.from({length:40},(_,i)=>i+1).filter(n=>!s.saidos.includes(n));
    if(d.a==="sortear"&&restam.length&&s.vencedores.length<3)s.saidos.push(restam[crypto.randomInt(restam.length)]);
    if(d.a==="nova"){s.saidos=[];s.vencedores=[];s.rodada++;for(const j of s.jogadores.values())j.cartela=cartela();}
    if(d.a==="ponto"&&s.times[d.time])s.times[d.time].pontos+=d.v>0?1:-1;
    if(d.a==="remover")s.jogadores.delete(d.alvo);
  }
  if(eu){
    if(d.a==="time"&&eu.time===null&&s.times[d.time])eu.time=Number(d.time);
    if(d.a==="bingo"){
      if(eu.time===null)throw "Escolha teu time";
      if(!eu.cartela.every(n=>s.saidos.includes(n)))throw "Ainda falta número sair";
      if(s.vencedores.length<3&&!s.vencedores.some(v=>v.id===d.id)){
        const pontos=PONTOS[s.vencedores.length];
        s.vencedores.push({id:d.id,nome:eu.nome,time:eu.time,pontos});
        s.times[eu.time].pontos+=pontos;
      }
    }
  }
  return {sala:String(d.sala),rodada:s.rodada,saidos:s.saidos,times:s.times,
    vencedores:s.vencedores.map(({nome,time,pontos})=>({nome,time,pontos})),
    eu:eu&&{nome:eu.nome,time:eu.time,cartela:eu.cartela},
    jogadores:host?[...s.jogadores].map(([id,j])=>({id,nome:j.nome,time:j.time,faltam:j.cartela.filter(n=>!s.saidos.includes(n)).length})):undefined};
}
http.createServer((req,res)=>{
  if(req.method!=="POST"||req.url!=="/api"){res.writeHead(200,{"content-type":"text/html; charset=utf-8"});return res.end(PAGINA);}
  let corpo="";
  req.on("data",p=>{corpo+=p;if(corpo.length>2000)req.destroy();});
  req.on("end",()=>{
    let status=200,r;
    try{r=agir(JSON.parse(corpo));}catch(e){status=400;r={erro:typeof e==="string"?e:"Pedido inválido"};}
    res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify(r));
  });
}).listen(process.env.PORT||3000,()=>console.log("Bingo no ar"));
