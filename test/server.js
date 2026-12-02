const http=require('http'),fs=require('fs');
const store={};
http.createServer((req,res)=>{
  if(req.url==='/dump'){res.setHeader('content-type','application/json');return res.end(JSON.stringify(store));}
  if(req.url==='/op'){let b='';req.on('data',c=>b+=c);req.on('end',()=>{const o=JSON.parse(b);let out={ok:true};
    if(o.op==='set')store[o.path]=o.data;
    else if(o.op==='update'){ if(!store[o.path]) out={error:'not-found'}; else store[o.path]=Object.assign({},store[o.path],o.data);}
    else if(o.op==='delete')delete store[o.path];
    res.end(JSON.stringify(out));});return;}
  if(req.url.startsWith('/fake'))return res.end(fs.readFileSync(__dirname+'/fakefb.js'));
  res.setHeader('content-type','text/html');res.end(fs.readFileSync(require('path').join(__dirname,'..','index.html')));
}).listen(8765,()=>console.log('up'));
