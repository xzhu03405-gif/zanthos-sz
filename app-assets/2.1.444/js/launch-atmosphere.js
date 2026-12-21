/** Shared cloud extension around the original sharp video, driven by its edge light. */
export function mountLaunchAtmosphere(panel,video){
 let canvas=document.createElement('canvas');canvas.className='launch-atmosphere';canvas.setAttribute('aria-hidden','true');panel.prepend(canvas);
 const sample=document.createElement('canvas');sample.width=256;sample.height=144;const sampleCtx=sample.getContext('2d',{willReadFrequently:true});
 const stage=video.parentElement,stageStyle=stage.getAttribute('style'),videoStyle=video.getAttribute('style');
 // Complete, settled logo including the darker outer rim; exclude stray lightning.
 const profile={left:228/1280,width:896/1280,centerY:350/720};
 let band=[0,1],sourceLeft=0,sourceWidth=1,sourceTop=0,sourceBottom=1,edgePixels=new Uint8Array(64*2*4),bolts=new Float32Array(24),pulse=0,previousCore=null,edgeTexture,lastBoundary=-1,boundaryDirty=true;
 let gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true}),program,buffer,uniforms={},fallback;
 let raf=0,last=0,frames=0,disposed=false,layoutReady=false,tone=[.035,.12,.20],contrast=.2,light=0,referenceLight=null;
 // Original outer-cloud block correlation: predominantly rightwards; upper
 // clouds rise slightly. Constants are deliberately separate for direction tuning.
 const wind={right:.21,upperRise:.035,lowerRise:-.008};
 const fragment=`precision highp float;
 uniform vec2 resolution,band;uniform float time,contrast,light,pulse;uniform vec3 tone,wind;uniform sampler2D edgeColors;uniform vec4 bolts[6];
 vec2 gradient(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy)*2.-1.;}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);return .5+.5*mix(mix(dot(gradient(i),f),dot(gradient(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(gradient(i+vec2(0,1)),f-vec2(0,1)),dot(gradient(i+1.),f-1.),u.x),u.y);}
 float fbm(vec2 p){float n=0.,a=.5;for(int i=0;i<5;i++){n+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+vec2(3.1,7.7);a*=.5;}return n;}
 void main(){vec2 uv=gl_FragCoord.xy/resolution,p=(uv-.5)*vec2(resolution.x/resolution.y,1.)*3.8;
  float rise=mix(wind.z,wind.y,smoothstep(.35,.7,uv.y));p-=vec2(wind.x,rise)*time;
  vec2 screen=vec2(uv.x,1.-uv.y);float side=screen.y<(band.x+band.y)*.5?0.:1.,distanceToEdge=side<.5?max(0.,band.x-screen.y):max(0.,screen.y-band.y);
  vec2 curl=vec2(fbm(p*.65+vec2(0,time*.025)),fbm(p*.65+vec2(19.7,-time*.022)))-.5;
  curl.y+=(side<.5?1.:-1.)*pulse*.08*exp(-distanceToEdge*7.);
  float billow=fbm(p*1.75+curl*.9),wisps=fbm(p*4.2+curl*1.2+vec2(time*.012,0));
  float density=smoothstep(.34,.65,billow*.82+wisps*.18),detail=pow(max(0.,wisps-.34),1.3);
  vec3 base=vec3(.018,.055,.091),cloud=mix(vec3(.052,.175,.282),tone*1.8,.45);
  vec3 color=mix(base,cloud,density*(.72+contrast*.24))+detail*cloud*.4;
  color+=vec3(.12,.20,.27)*(light*.35+pulse*exp(-distanceToEdge*5.))*(.35+density*.65);
  float quiet=exp(-dot(p+vec2(wind.x,rise)*time,p+vec2(wind.x,rise)*time)*1.0);
  color=mix(color,vec3(.025,.075,.12),quiet*.35);
  vec3 boundary=texture2D(edgeColors,vec2(screen.x,side<.5?.25:.75)).rgb;
  color=mix(color,boundary,exp(-distanceToEdge*resolution.y/36.));
  // A continuation exists only when a bright endpoint reaches the real boundary.
  // Its position, slope and strength come from that endpoint, never a timer.
  if(screen.y<band.x||screen.y>band.y)for(int i=0;i<6;i++){
   vec4 bolt=bolts[i];if(abs(bolt.y-side)<.1&&bolt.z>0.){
    float reach=min(.20,.06+bolt.z*.12),d=distanceToEdge;
    float target=bolt.x+(bolt.w*d+sin(d*118.+bolt.x*29.)*d*.22)*resolution.y/resolution.x;
    float delta=abs(screen.x-target)*resolution.x/resolution.y;
    float fade=exp(-d*18.)*(1.-smoothstep(reach*.65,reach,d));
    color+=vec3(.66,.88,1.)*bolt.z*fade*(exp(-delta*resolution.y*.72)+.18*exp(-delta*resolution.y*.055));
   }
  }
  gl_FragColor=vec4(color,1.);
 }`;
 try{
  if(!gl)throw Error('WebGL unavailable');
  const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Cloud shader unavailable');}return s;};
  const vs=shader(gl.VERTEX_SHADER,'attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}'),fs=shader(gl.FRAGMENT_SHADER,fragment);
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Cloud program unavailable');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  for(const name of ['resolution','time','tone','contrast','light','wind','band','pulse','edgeColors','bolts[0]'])uniforms[name]=gl.getUniformLocation(program,name);
  edgeTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,edgeTexture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 }catch{
  if(gl){gl.getExtension('WEBGL_lose_context')?.loseContext();const replacement=document.createElement('canvas');replacement.className=canvas.className;replacement.setAttribute('aria-hidden','true');canvas.replaceWith(replacement);canvas=replacement;gl=null;}
  fallback=canvas.getContext('2d');
 }
 const smooth=x=>x*x*(3-2*x),hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
 function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);return (hash(ix,iy)*(1-fx)+hash(ix+1,iy)*fx)*(1-fy)+(hash(ix,iy+1)*(1-fx)+hash(ix+1,iy+1)*fx)*fy;}
 // One low-resolution video readback supplies scalar cloud statistics and
 // boundary signals. Only the two 64-pixel boundary color rows reach the GPU;
 // the sampled video frame is never painted into the surrounding background.
 function sampleState(time){
  pulse*=.87;if(!sampleCtx||video.readyState<2||!video.videoWidth||time-lastBoundary<.075)return;lastBoundary=time;
  try{
   sampleCtx.drawImage(video,0,0,256,144);const data=sampleCtx.getImageData(0,0,256,144).data;
   const pixel=(x,y)=>{x=Math.max(0,Math.min(255,Math.round(x)));y=Math.max(0,Math.min(143,Math.round(y)));const k=(y*256+x)*4;return [data[k]/255,data[k+1]/255,data[k+2]/255];};
   const luminance=c=>c[0]*.3+c[1]*.59+c[2]*.11;
   let sum=[0,0,0],count=0,mean=0,squares=0,all=0;
   // Each 3x3 state represents about 15x15 source pixels, never a tiled image.
   for(const [x,y] of [[.18,.13],[.50,.12],[.77,.84]])for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const c=pixel(x*256+dx,y*144+dy),lum=luminance(c);all+=lum;if(lum>.5)continue;for(let k=0;k<3;k++)sum[k]+=c[k];mean+=lum;squares+=lum*lum;count++;
   }
   if(count){tone=tone.map((v,i)=>v*.86+Math.max([.02,.06,.10][i],sum[i]/count)*.14);contrast=Math.min(1,Math.sqrt(Math.max(0,squares/count-(mean/count)**2))*14);}
   const brightness=all/27;if(referenceLight===null)referenceLight=brightness;light=Math.max(0,Math.min(1,(brightness-referenceLight)*2.4));
   bolts.fill(0);
   for(let side=0;side<2;side++){
    const y=(side?sourceBottom:sourceTop)*144,inside=y+(side?-3:3),values=[];
    for(let x=0;x<64;x++){const c=pixel((sourceLeft+sourceWidth*(x+.5)/64)*256,y),out=(side*64+x)*4;for(let k=0;k<3;k++)edgePixels[out+k]=Math.round(c[k]*255);edgePixels[out+3]=255;values.push(luminance(c));}
    const peaks=values.map((v,x)=>({v,x})).filter(({v,x})=>v>.54&&v>=(values[x-1]||0)&&v>=(values[x+1]||0)&&v-(values[Math.max(0,x-4)]+values[Math.min(63,x+4)])*.5>.12).sort((a,b)=>b.v-a.v);let count=0,used=[];
    for(const peak of peaks){if(used.some(x=>Math.abs(x-peak.x)<5))continue;used.push(peak.x);let inner=peak.x,highest=-1;for(let x=Math.max(0,peak.x-3);x<=Math.min(63,peak.x+3);x++){const v=luminance(pixel((sourceLeft+sourceWidth*(x+.5)/64)*256,inside));if(v>highest){inner=x;highest=v;}}bolts.set([(peak.x+.5)/64,side,Math.min(1,(peak.v-.48)*2.2),Math.max(-.8,Math.min(.8,(peak.x-inner)*sourceWidth*video.videoWidth/64/15))],(side*3+count)*4);if(++count===3)break;}
   }
   let energy=0;for(let y=0;y<16;y++)for(let x=0;x<16;x++)energy+=luminance(pixel((sourceLeft+sourceWidth*(x+.5)/16)*256,(sourceTop+(sourceBottom-sourceTop)*(y+.5)/16)*144));energy/=256;
   pulse=Math.min(1,Math.max(pulse,previousCore===null?0:(energy-previousCore)*16));previousCore=energy;boundaryDirty=true;
  }catch{bolts.fill(0);}
 }
 function restoreStyle(node,value){if(value===null)node.removeAttribute('style');else node.setAttribute('style',value);}
 function resize(){
  restoreStyle(stage,stageStyle);restoreStyle(video,videoStyle);
  const w=innerWidth,h=innerHeight;
  if(h>w){const dpr=devicePixelRatio||1,videoWidth=Math.round(w/profile.width*.94*dpr)/dpr,scale=videoWidth/1280,height=Math.min(h,700*scale),left=Math.round((w/2-(profile.left+profile.width/2)*videoWidth)*dpr)/dpr;sourceLeft=-left/videoWidth;sourceWidth=w/videoWidth;sourceTop=Math.max(0,profile.centerY-height/(2*720*scale));sourceBottom=profile.centerY+height/(2*720*scale);band=[(h-height)/2/h,(h+height)/2/h];
   Object.assign(stage.style,{left:'0',top:'50%',width:w+'px',height:height+'px',maxWidth:'none',aspectRatio:'auto',transform:'translateY(-50%)',maskImage:'linear-gradient(transparent,#000 24px,#000 calc(100% - 24px),transparent)',webkitMaskImage:'linear-gradient(transparent,#000 24px,#000 calc(100% - 24px),transparent)'});
   Object.assign(video.style,{position:'absolute',left:left+'px',top:(-sourceTop*720*scale)+'px',width:videoWidth+'px',height:(720*scale)+'px',maxWidth:'none',transform:'none',filter:'none',objectFit:'contain'});
  }else{const r=stage.getBoundingClientRect();band=[r.top/h,r.bottom/h];sourceLeft=0;sourceWidth=1;sourceTop=0;sourceBottom=1;}
  const scale=Math.min(1,(gl?288:112)/w,(gl?624:256)/h);canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));if(gl)gl.viewport(0,0,canvas.width,canvas.height);lastBoundary=-1;
 }
 function paint(now){if(disposed)return;raf=requestAnimationFrame(paint);if(now-last<1000/24||document.hidden)return;last=now;if(!layoutReady&&video.readyState>=2){resize();layoutReady=true;}const time=video.currentTime||0;sampleState(time);
  if(gl){gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);gl.uniform1f(uniforms.time,time);gl.uniform3fv(uniforms.tone,tone);gl.uniform1f(uniforms.contrast,contrast);gl.uniform1f(uniforms.light,light);gl.uniform3f(uniforms.wind,wind.right,wind.upperRise,wind.lowerRise);gl.uniform2fv(uniforms.band,band);gl.uniform1f(uniforms.pulse,pulse);gl.uniform4fv(uniforms['bolts[0]'],bolts);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,edgeTexture);if(boundaryDirty){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,64,2,0,gl.RGBA,gl.UNSIGNED_BYTE,edgePixels);boundaryDirty=false;}gl.uniform1i(uniforms.edgeColors,0);gl.drawArrays(gl.TRIANGLES,0,6);}
  else if(fallback){const w=canvas.width,h=canvas.height,pixels=fallback.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const px=x/h*7-time*wind.right,py=y/h*7+time*(y<h/2?wind.upperRise:wind.lowerRise),warp=noise(px*.65+7,py*.65+time*.02),n=noise(px*1.7+warp,py*1.7+warp)*.65+noise(px*3.5,py*3.5)*.35;
   const side=y/h<(band[0]+band[1])*.5?0:1,distance=side?Math.max(0,y/h-band[1]):Math.max(0,band[0]-y/h),mix=Math.exp(-distance*h/36),edgeIndex=(side*64+Math.min(63,Math.floor(x/w*64)))*4,i=(y*w+x)*4;
   for(let c=0;c<3;c++){const value=255*([.015,.05,.08][c]+tone[c]*n*.95+(light*.35+pulse*Math.exp(-distance*5))*[.05,.08,.11][c]);pixels.data[i+c]=value*(1-mix)+edgePixels[edgeIndex+c]*mix;}pixels.data[i+3]=255;}fallback.putImageData(pixels,0,0);}
  if(fallback){const w=canvas.width,h=canvas.height;for(let i=0;i<6;i++){const k=i*4,energy=bolts[k+2];if(!energy)continue;const side=bolts[k+1],y0=band[side]*h,reach=Math.min(h*.2,h*(.06+energy*.12)),x0=bolts[k]*w;fallback.save();fallback.beginPath();fallback.rect(0,side?y0:0,w,side?h-y0:y0);fallback.clip();fallback.strokeStyle='rgba(180,225,255,'+energy+')';fallback.lineWidth=.8;fallback.shadowColor='#9cdaff';fallback.shadowBlur=7;fallback.beginPath();fallback.moveTo(x0,y0);fallback.lineTo(x0+bolts[k+3]*reach,y0+(side?reach:-reach));fallback.stroke();fallback.restore();}}
  canvas.dataset.frames=String(++frames);canvas.dataset.mediaTime=String(time);canvas.dataset.renderer=gl?'fluid-webgl':'fluid-canvas';canvas.dataset.wind='right;upper-right-up;lower-right';canvas.dataset.sampleSize='15';canvas.dataset.band=JSON.stringify(band);canvas.dataset.edgeAnchors=JSON.stringify(Array.from(bolts));canvas.dataset.pulse=String(pulse);
 }
 resize();addEventListener('resize',resize,{passive:true});raf=requestAnimationFrame(paint);
 return ()=>{disposed=true;cancelAnimationFrame(raf);removeEventListener('resize',resize);if(gl){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteTexture(edgeTexture);}restoreStyle(stage,stageStyle);restoreStyle(video,videoStyle);canvas.remove();};
}
