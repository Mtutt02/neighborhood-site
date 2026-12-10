/* ============================================================
   EMBEDDED SIGN-IN BRIDGE (hub munchor #1228, plan scripts/tmp/signin-1125/PLAN.md).
   Inside the Munchor app (iframe on munchor.com / foodhall.munchor.com, or the phone's web view) the Munchor account
   is already signed in, so this page asks the host for the ACCESS token and uses it. Nothing else changes:
   - Only the short-lived access token comes across, never the refresh token. It lives in a closure, in memory.
     It is never written to localStorage, sessionStorage, a cookie, the URL, the console or the DOM.
   - The ask carries a one-time nonce made on this page load. A reply without that nonce is ignored, so a forged frame,
     an injected script call or an answer meant for an older page load does nothing.
   - iframe: a reply counts only from window.parent AND an exact allow-listed origin. The ask goes to each allowed origin
     separately (never "*"), so any other parent never even sees the nonce.
   - phone web view: the host calls window.__munchorHostReply(json) (checked against the nonce). The host only does that in
     the top page, after checking this page's address, so a card-form frame can never be the one that receives it.
   - Kill switch: R3 flag 'sso' (r3-flags.js, SSO constant). OFF = this file does nothing at all, same as before.
   - Nobody answers in 3 s (old app, standalone browser) = today's behaviour exactly: the page's own sign-in.
   Pure functions below are also exported for the node tests (tests/bridge.test.mjs).
   ============================================================ */
"use strict";
(function(root){
  /* exact serialized origins that may hand this page a session (the same hosts its frame-ancestors lets frame it) */
  const HOSTS=['https://munchor.com','https://www.munchor.com','https://foodhall.munchor.com'];
  const ASK_WAIT_MS=3000;       /* no answer in this long = the page's own sign-in, exactly as before */
  const REASK_BEFORE_S=60;      /* ask again this long before the token expires */
  const MAX_LIFE_S=7*24*3600;   /* a token claiming to live longer than a week is not one of ours */
  const JWT=/^[A-Za-z0-9_-]{8,2000}\.[A-Za-z0-9_-]{8,4000}\.[A-Za-z0-9_-]{8,2000}$/;
  const NONCE=/^[0-9a-f]{32}$/;

  function hostOk(origin){ return typeof origin==='string'&&HOSTS.indexOf(origin)!==-1; }

  function b64urlJson(part){
    try{
      let s=String(part).replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s+='=';
      const bin=(typeof atob==='function'?atob(s):Buffer.from(s,'base64').toString('binary'));
      return JSON.parse(bin);
    }catch(e){ return null; }
  }

  /* A cheap look BEFORE the server is asked (the server's answer is the real check): right shape, signed in as a user (not the anon key),
     this project's Supabase, not expired, and not claiming a lifetime no real session has. Returns {token,exp} or null. */
  function readSession(msg, projectUrl, nowMs){
    if(!msg||typeof msg!=='object'||Array.isArray(msg)) return null;
    const t=msg.token;
    if(typeof t!=='string'||t.length>8000||!JWT.test(t)) return null;
    const p=b64urlJson(t.split('.')[1]); if(!p||typeof p!=='object') return null;
    const now=Math.floor((nowMs==null?Date.now():nowMs)/1000);
    if(!Number.isInteger(p.exp)||p.exp<=now+5||p.exp>now+MAX_LIFE_S) return null;
    if(p.role!=='authenticated'||p.aud!=='authenticated') return null;
    if(typeof p.sub!=='string'||!p.sub) return null;
    if(projectUrl&&p.iss!==String(projectUrl).replace(/\/+$/,'')+'/auth/v1') return null;
    if(msg.exp!=null&&msg.exp!==p.exp) return null;      /* the host's own word for the expiry must match the token's */
    return {token:t,exp:p.exp,sub:p.sub};
  }

  /* what a reply may be: {type:'session', nonce, token:null} (signed out) or with a token. Anything else is not for us. */
  function readReply(data, nonce){
    let m=data; if(typeof m==='string'){ try{ m=JSON.parse(m); }catch(e){ return null; } }
    if(!m||typeof m!=='object'||Array.isArray(m)||m.type!=='session') return null;
    if(typeof nonce!=='string'||!NONCE.test(nonce)||m.nonce!==nonce) return null;
    return m;
  }

  function newNonce(){
    const c=root.crypto; if(!c||typeof c.getRandomValues!=='function') return '';      /* no randomness = no bridge (never a guessable nonce) */
    const b=new Uint8Array(16); c.getRandomValues(b);
    let s=''; for(let i=0;i<b.length;i++) s+=('0'+b[i].toString(16)).slice(-2);
    return s;
  }

  const api={HOSTS,ASK_WAIT_MS,REASK_BEFORE_S,hostOk,readSession,readReply,newNonce,JWT,NONCE};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  if(typeof window==='undefined'||root!==window){ return; }

  /* ---------------- the page side (browser only) ---------------- */
  function embedded(){
    if(window.ReactNativeWebView&&typeof window.ReactNativeWebView.postMessage==='function') return 'native';
    try{ if(window.parent&&window.parent!==window) return 'iframe'; }catch(e){}
    return '';
  }

  const Bridge={
    mode:'', nonce:'', seq:0, active:false, session:null, user:null, waiting:null, askedAt:0, timer:null,
    enabled(){ return !!(window.R3&&R3.on&&R3.on('sso')); },
    /* start once the page's own session is loaded; never blocks the page */
    start(){
      if(this.mode||!this.enabled()) return;
      const m=embedded(); if(!m) return;
      const n=newNonce(); if(!NONCE.test(n)) return;
      this.mode=m; this.nonce=n;
      if(m==='iframe'){
        window.addEventListener('message',e=>{
          if(e.source!==window.parent||!hostOk(e.origin)) return;
          this.onReply(e.data);
        });
      }
      /* phone web view: the one entry point the host's injected script calls. It is useless without this page load's nonce. */
      window.__munchorHostReply=(json)=>{ if(this.mode==='native') this.onReply(json); };
      this.ask();
    },
    ask(){
      if(!this.mode) return Promise.resolve(false);
      if(this.waiting) return this.waiting.promise;
      let done; const promise=new Promise(r=>{ done=r; });
      const w=this.waiting={promise,done,t:setTimeout(()=>{ if(this.waiting===w){ this.waiting=null; done(false); } },ASK_WAIT_MS)};
      this.askedAt=Date.now();
      const body={type:'session?',nonce:this.nonce};
      try{
        if(this.mode==='native') window.ReactNativeWebView.postMessage(JSON.stringify(body));
        else HOSTS.forEach(o=>{ try{ window.parent.postMessage(body,o); }catch(e){} });   /* one explicit origin per call, never '*' */
      }catch(e){}
      return promise;
    },
    /* one outcome per ask, settled by the NEWEST reply only: the host often sends two (its direct answer and a pushed auth event) and the older one must not report "no answer" */
    settle(ok){ const w=this.waiting; if(w){ this.waiting=null; clearTimeout(w.t); w.done(ok); } },
    async onReply(data){
      const m=readReply(data,this.nonce); if(!m) return;
      const seq=++this.seq;      /* replies are answered in order: a slow check of an older one never overrides a newer one */
      const ok=await this.adopt(m,seq);
      if(seq!==this.seq) return;  /* a newer reply came in while this one was being checked: it settles the waiter */
      this.settle(ok);
    },
    async adopt(m,seq){
      if(m.token==null){ this.clear('host'); return false; }
      const s=readSession(m, typeof LIVE!=='undefined'?LIVE.url:'');   /* LIVE is a page-level const, not a window property */
      if(!s) return false;
      if(this.session&&this.session.token===s.token){ this.schedule(s); return true; }
      let user=null;
      try{ const r=await Auth.verify(s.token); user=r&&!r.error&&r.data&&r.data.user||null; }catch(e){ user=null; }
      if(seq!==this.seq) return false;                                /* a newer reply came in while the server was checking this one */
      if(!user||user.id!==s.sub) return false;                        /* the server did not vouch for it: not used */
      this.use(s,user); return true;
    },
    use(s,user){
      const had=Auth.user();
      this.session=s; this.user=user; this.active=true;
      Auth.useBridge({access_token:s.token,token_type:'bearer',expires_at:s.exp,user},had);
      this.schedule(s);
    },
    schedule(s){
      clearTimeout(this.timer);
      const ms=Math.max(1000,(s.exp-REASK_BEFORE_S)*1000-Date.now());
      this.timer=setTimeout(()=>this.reask(),ms);
    },
    /* the timer path: no answer and the token has run out = signed out of the bridge (never a signed-in look with a dead token); no answer yet = try again in 20 s */
    async reask(){
      if(!this.active) return;
      const ok=await this.ask();
      if(ok||!this.active) return;
      if(this.session&&this.session.exp*1000<=Date.now()) this.clear('expired');
      else { clearTimeout(this.timer); this.timer=setTimeout(()=>this.reask(),20000); }
    },
    clear(why){
      clearTimeout(this.timer); this.timer=null;
      if(!this.active) return;
      this.active=false; this.session=null; this.user=null;
      Auth.dropBridge(why);
    },
    /* a 401 on a bridged call: ask once more, then the caller retries once; still no good = our own sign-in */
    async refreshOnce(){
      if(!this.active) return false;
      const ok=await this.ask();
      if(!ok) this.clear('401');
      return ok;
    }
  };
  window.Bridge=Bridge;
})(typeof window!=='undefined'?window:globalThis);
