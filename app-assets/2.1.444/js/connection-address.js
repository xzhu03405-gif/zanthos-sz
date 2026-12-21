export function connectionAddress(input){
 let value=String(input||'').trim();if(!value)throw Error('请输入电脑端显示的地址');
 if(!/^https?:\/\//i.test(value))value=(/^([\d.]+|localhost)(:\d+)?(\/|$)/i.test(value)?'http://':'https://')+value;
 let u;try{u=new URL(value);}catch{throw Error('地址格式不正确，请复制电脑显示的连接地址');}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||!['/','/mobile.html','/workspace.html'].includes(u.pathname))throw Error('请使用电脑地址，不包含密码、连接代码或其他路径');
 const h=u.hostname,parts=h.split('.'),ipv4=parts.length===4&&parts.every(p=>/^\d+$/.test(p)&&Number(p)<=255);
 const local=['localhost','127.0.0.1','[::1]'].includes(h)||(ipv4&&(parts[0]==='10'||(parts[0]==='192'&&parts[1]==='168')||(parts[0]==='172'&&Number(parts[1])>=16&&Number(parts[1])<=31)));
 if(u.protocol==='http:'&&!local)throw Error('公网地址请使用 HTTPS，局域网请使用电脑显示的 IP 地址');
 if(u.protocol==='http:'&&local&&!u.port&&!/:80(?:\/|$)/.test(value))u.port='27871';
 return u.origin;
}
