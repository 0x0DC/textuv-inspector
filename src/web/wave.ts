/** A static field drawn from intersecting sine curves. All coordinates are local constants. */
export function wave(){
  let lines='',dots=''
  for(let i=0;i<32;i++){
    const u=i/31
    let path=''
    for(let j=0;j<=180;j++){
      const x=j*4,r=(x-360)/310, a=Math.exp(-2.2*r*r)
      const y=70+a*(Math.sin(r*12-u*2.7+1.1)*34+(u-.5)*Math.cos(6*r+u)*49+Math.sin(17*r+2*u)*9)
      path+=(j?'L':'M')+x+' '+y.toFixed(1)
    }
    lines+=`<path d="${path}" stroke="url(#ink)" stroke-width="${i%8===0?1.15:.72}" opacity="${.36+.32*Math.cos(u*6.28)}"/>`
  }
  for(let i=0;i<200;i++){
    const x=(i*173.3)%680+20,y=70+Math.sin(i*i+7907)*(58-(x-360)**2/2222)
    dots+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i%8===0?1.5:.85}" fill="#bba0ff" opacity="${.31+.3*Math.sin(i*9.217)}"/>`
  }
  return `<svg class="wave" aria-hidden="true" viewBox="0 0 720 140" fill="none">
    <defs>
    <linearGradient id="ink"><stop stop-color="#613aff" stop-opacity="0"/><stop offset=".23" stop-color="#7654fe"/><stop offset=".5" stop-color="#d5a5ff"/><stop offset=".75" stop-color="#8f55ff"/><stop offset="1" stop-color="#4f5bff" stop-opacity="0"/></linearGradient>
    <radialGradient id="aura"><stop stop-color="#9950ff" stop-opacity=".74"/><stop offset=".4" stop-color="#7723f2" stop-opacity=".2"/><stop offset="1" stop-color="#6b32ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="beam" x2="0" y2="1"><stop stop-color="#e4d7ff"/><stop offset="1" stop-color="#9256ff"/></linearGradient>
    </defs>
    <ellipse cx="360" cy="70" rx="230" ry="70" fill="url(#aura)"/>${dots}${lines}
    <rect x="329" y="37" width="62" height="66" rx="10" fill="#17112f" fill-opacity=".72"/>
    <g class="brackets" stroke-linecap="round" stroke-linejoin="round" stroke-width="4">
      <path d="M342 42h-10v56h10m36-56h10v56h-10" stroke="url(#beam)"/>
      <path d="M360 49v42m-8-42h16m-16 42h16" stroke="#fff"/>
    </g>
    </svg>`
}
