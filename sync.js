const env=process.env;
const ek=(re,ex)=>Object.keys(env).find(k=>re.test(k)&&!(ex&&ex.test(k)));
const DBURL=env[ek(/REST_(API_)?URL$/)],DBTOK=env[ek(/REST_(API_)?TOKEN$/,/READ_ONLY/)];
const PATH=/^(ing|menu|pk|cfg)\/[A-Za-z0-9_-]{1,64}$/;
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const pin=env.APP_PIN;
 if(!pin)return res.status(500).json({error:'APP_PIN not set'});
 if(req.headers['x-pin']!==pin)return res.status(401).json({error:'bad pin'});
 if(!DBURL||!DBTOK)return res.status(500).json({error:'database not connected'});
 const run=async cmds=>{
  const r=await fetch(DBURL+'/pipeline',{method:'POST',headers:{Authorization:'Bearer '+DBTOK,'Content-Type':'application/json'},body:JSON.stringify(cmds)});
  if(!r.ok)throw new Error('db '+r.status);
  return r.json();
 };
 try{
  if(req.method==='GET'){
   if(req.query&&req.query.op==='ver'){const [a]=await run([['GET','dlv:ver']]);return res.status(200).json({ver:Number(a.result||0)})}
   const [h,v]=await run([['HGETALL','dlv:docs'],['GET','dlv:ver']]);
   const arr=h.result||[],docs={};
   for(let i=0;i<arr.length;i+=2){try{docs[arr[i]]=JSON.parse(arr[i+1])}catch(e){}}
   return res.status(200).json({ver:Number(v.result||0),docs});
  }
  if(req.method==='POST'){
   const ops=(req.body&&req.body.ops)||[],cmds=[];
   for(const o of ops){
    if(!o||typeof o.path!=='string'||!PATH.test(o.path))continue;
    if(o.op==='del')cmds.push(['HDEL','dlv:docs',o.path]);
    else if(o.op==='set'&&o.doc&&typeof o.doc==='object')cmds.push(['HSET','dlv:docs',o.path,JSON.stringify(o.doc)]);
   }
   cmds.push(['INCR','dlv:ver']);
   const r=await run(cmds);
   return res.status(200).json({ver:Number(r[r.length-1].result)});
  }
  return res.status(405).json({error:'method'});
 }catch(e){return res.status(500).json({error:String(e&&e.message||e)})}
};
