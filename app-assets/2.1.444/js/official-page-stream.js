/** One in-flight frame request. Closing invalidates even a late response. */
export function createOfficialPageStream(read, render, {interval=400}={}) {
  let stopped=false,busy=false,timer=null;
  async function refresh(){
    if(stopped||busy)return;
    clearTimeout(timer);busy=true;
    try{const result=await read();if(!stopped)render(result.view||null);}
    catch{if(!stopped)render(null);}
    finally{busy=false;if(!stopped)timer=setTimeout(refresh,interval);}
  }
  return {refresh,stop(){stopped=true;clearTimeout(timer);}};
}
