// One credential source at a time: Gmail (EMAIL_*) or explicit SMTP (SMTP_*).
export function readMailConfig(env=process.env){
 const host=String(env.SMTP_HOST||'').trim();
 const custom=Boolean(host);
 const user=String(custom?env.SMTP_USER||'':env.EMAIL_USER||'').trim();
 const raw=String(custom?env.SMTP_PASS||'':env.EMAIL_PASS||'');
 const gmail=!custom||host.toLowerCase()==='smtp.gmail.com';
 const pass=gmail?raw.replace(/\s/g,''):raw;
 const port=custom?Number(env.SMTP_PORT||587):465;
 const secure=custom?(String(env.SMTP_SECURE||'').trim()?String(env.SMTP_SECURE).trim().toLowerCase()==='true':port===465):true;
 if(!user||!pass)throw Object.assign(new Error(`${custom?'SMTP_USER and SMTP_PASS':'EMAIL_USER and EMAIL_PASS'} are required.`),{code:'MAIL_CONFIG'});
 if(!Number.isInteger(port)||port<1||port>65535||(port===465&&!secure)||(port===587&&secure))throw Object.assign(new Error('SMTP port/TLS mismatch: 465 requires SMTP_SECURE=true; 587 requires false.'),{code:'MAIL_CONFIG'});
 return {mode:custom?'Custom SMTP (SMTP_*)':'Gmail (EMAIL_*)',host:host||'smtp.gmail.com',port,secure,user,pass};
}
export function resetBase(env=process.env){
 const value=String(env.APP_URL||env.NEXT_PUBLIC_APP_URL||(env.VERCEL_PROJECT_PRODUCTION_URL?'https://'+env.VERCEL_PROJECT_PRODUCTION_URL:'')).trim();
 let url;try{url=new URL(value);}catch{throw Object.assign(new Error('Set APP_URL or NEXT_PUBLIC_APP_URL to your full website URL.'),{code:'RESET_URL'});}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash|| (env.NODE_ENV==='production'&&(url.protocol!=='https:'||['localhost','127.0.0.1','[::1]'].includes(url.hostname))))throw Object.assign(new Error('Use the public HTTPS website origin for password reset links (no path or query).'),{code:'RESET_URL'});
 return url.origin;
}
export function mailErrorMessage(e){
 if(['MAIL_CONFIG','RESET_URL'].includes(e.code))return e.message;
 if(e.code==='EAUTH'||e.responseCode===535||e.responseCode===534)return 'SMTP authentication failed. Check the selected credential source and Gmail app password.';
 if(['ETIMEDOUT','ECONNECTION','ESOCKET','EDNS','ENOTFOUND','ECONNREFUSED','EAI_AGAIN'].includes(e.code))return 'SMTP connection failed. Check host, TLS/port and the deployment network.';
 if(e.code==='EENVELOPE'||e.code==='EMESSAGE')return 'SMTP rejected the sender, recipient or message. Check the sender account and provider restrictions.';
 return 'Mail operation failed. Check the server logs for the SMTP error code.';
}
