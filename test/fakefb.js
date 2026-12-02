(function(){
  var listeners=[], last={};
  function api(body){ return fetch('/op',{method:'POST',body:JSON.stringify(body)}).then(function(r){return r.json()}).then(function(j){ if(j.error){ var e=new Error(j.error); e.code=j.error; throw e;} poll(); return j; }); }
  function segs(p){return p.split('/').length}
  function dsnap(path,data){ return {id:path.split('/').pop(), exists:data!==undefined, data:function(){return data}, metadata:{fromCache:false}}; }
  function poll(){ return fetch('/dump').then(function(r){return r.json()}).then(function(all){ listeners.forEach(function(l){ l(all); }); }); }
  setInterval(poll,150);
  function docRef(path){ return {
    id:path.split('/').pop(), path:path,
    get:function(){ return fetch('/dump').then(function(r){return r.json()}).then(function(a){ return dsnap(path,a[path]); }); },
    set:function(d){ return api({op:'set',path:path,data:d}); },
    update:function(d){ return api({op:'update',path:path,data:d}); },
    delete:function(){ return api({op:'delete',path:path}); },
    onSnapshot:function(next){ var prev; var l=function(all){ var s=JSON.stringify(all[path]); if(s!==prev){prev=s; next(dsnap(path,all[path]));} }; listeners.push(l); poll(); return function(){ listeners.splice(listeners.indexOf(l),1); }; }
  };}
  function colRef(path){ return {
    doc:function(id){ return docRef(path+'/'+id); },
    onSnapshot:function(next){ var prev; var l=function(all){ var docs=Object.keys(all).filter(function(k){ return k.indexOf(path+'/')===0 && segs(k)===segs(path)+1; }).sort(); var s=JSON.stringify(docs.map(function(k){return [k,all[k]]})); if(s!==prev){prev=s; next({docs:docs.map(function(k){return dsnap(k,all[k])})});} }; listeners.push(l); poll(); return function(){ listeners.splice(listeners.indexOf(l),1); }; }
  };}
  var fs={doc:docRef,collection:colRef};
  window.firebase={initializeApp:function(){}, auth:function(){return {signInAnonymously:function(){return Promise.resolve({})}}}, firestore:function(){return fs}};
})();
