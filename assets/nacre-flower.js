/* Nacré · autonomous glass-flower element. All meshes and reflections are procedural. */
(() => {
  'use strict';
  if (customElements.get('nacre-flower')) return;
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const number = (el, key, fallback, low, high) => {
    const raw = el.getAttribute(key);
    return raw && Number.isFinite(+raw) ? clamp(+raw, low, high) : fallback;
  };
  const vertex = `precision highp float;
attribute vec2 uv;
uniform float kind, angle, seed, shell, stage, clock, yaw, pitch, scale;
uniform vec2 extent, offset;
varying vec3 normalV, pointV;
varying vec2 surface;
const float PI=3.14159265;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}

// The bending field is shared by the pedicel and calyx. The cut end stays fixed.
vec3 sway(vec3 p){
  float weight=smoothstep(-1.72,.05,p.y);
  float lean=.043*sin(PI*stage)+clock*.020;
  p.xy=rot(weight*lean)*vec2(p.x,p.y+1.72)-vec2(0.,1.72);
  return p;
}
vec3 surfacePoint(vec2 grid){
  float t=clamp(grid.x,0.,1.), q=mod(grid.y,2.*PI);
  if(kind>2.5){
    // Two rounded end caps and a continuous thickening into the receptacle.
    float u=clamp((t-.05)/.84,0.,1.);
    float radius=.063+.022*u+.103*pow(u,6.);
    float y=mix(-1.75,.015,u);
    if(t<.05){float a=t/.05*PI*.5;radius*=sin(a);y-=.061*cos(a);}
    if(t>.89){float a=(t-.89)/.11*PI*.5;radius*=cos(a);y+=.16*sin(a);}
    float x=mix(-.43,0.,u)+.25*sin(PI*u);
    return sway(vec3(x+radius*cos(q),y,.08*sin(PI*u)+radius*sin(q)));
  }
  t=.5-.5*cos(PI*t);
  bool outer=kind<.5, core=kind>1.5;
  float start=outer?.035*seed:(core?.37:.227)+.06*seed;
  float end=outer?.78+.12*seed:(core?.965:.90)+.035*seed;
  float bloom=smoothstep(start,end,stage);
  float v=sin(q);
  // Rounded shoulders and a broad rolled lip. Opposite sides of the uv tube
  // form the two faces, joined continuously around its entire perimeter.
  float width=(t<=0.||t>=1.)?0.:pow(max(0.,sin(PI*pow(t,1.40))),.36);
  float lateral=width*v;
  float base=outer?3.025:(core?2.79:2.91);
  float tip=outer?mix(.075+.18*seed,1.10+.38*seed,bloom):
           core?mix(.19+.15*seed,.28+.26*seed,bloom):
                mix(.23+.25*seed,.59+.41*seed,bloom);
  float theta=mix(base,tip,t);
  float shoulder=smoothstep(.25,.91,t);
  // Bend in physical transverse coordinates. Both faces then converge on
  // the same pole without folding back as the cross-section narrows.
  theta+=shoulder*(.18*lateral*lateral+(.13+.08*seed)*lateral+
          .075*(cos(4.5*lateral+angle)-cos(angle)));
  theta+=clock*.008*shoulder*(.5+seed);
  float twist=(core?.91:outer?.20:.48)*(t*t-.24)+.055*sin(PI*t);
  float phi=angle+twist+lateral*(core?1.57:.84);
  float thickness=(outer?.031:.024)*width*(.72+.28*t);
  float rim=smoothstep(.78,.99,t);
  float radius=shell+.034*lateral*lateral-.017*sin(PI*t)+.010*sin(PI*t)*lateral+
               .009*shoulder*(cos(3.9*lateral+angle)-cos(angle))+.018*rim+thickness*cos(q);
  vec3 p=radius*vec3(sin(theta)*cos(phi),cos(theta),sin(theta)*sin(phi));
  // Outer envelopes expand first; the nested inner envelopes follow.
  float outside=smoothstep(.75,.91,radius);
  float expand=mix(smoothstep(.23,.98,stage),smoothstep(.0,.84,stage),outside);
  p.xz*=.89+.65*expand;
  p.x*=1.045;
  float crown=.29*smoothstep(-.30,.55,p.y)*exp(-1.6*dot(p.xz,p.xz));
  p.y=.94+1.04*p.y+crown;
  // Tip the bloom toward the viewer around the stem attachment.
  p.yz=rot(.15)*p.yz;
  return sway(p);
}
vec3 view(vec3 p){
  p.xz=rot(yaw)*p.xz;p.yz=rot(pitch)*p.yz;p.xy=rot(-.115)*p.xy;return p;
}
vec3 surfaceNormal(vec2 grid){
  if(grid.x<=0.||grid.x>=1.){
    float t=grid.x<=0.?.0125:.9875;
    vec3 radial=surfacePoint(vec2(t,0.))-surfacePoint(vec2(t,PI));
    vec3 side=surfacePoint(vec2(t,PI*.5))-surfacePoint(vec2(t,PI*1.5));
    return normalize(cross(radial,side))*(grid.x<=0.?1.:-1.);
  }
  vec3 T=surfacePoint(grid+vec2(.003,0))-surfacePoint(grid-vec2(.003,0));
  vec3 B=surfacePoint(grid+vec2(0,.020))-surfacePoint(grid-vec2(0,.020));
  return normalize(cross(T,B));
}
void main(){
  vec3 p=surfacePoint(uv);
  normalV=view(surfaceNormal(uv));pointV=view(p);surface=uv;
  gl_Position=vec4((pointV.xy*scale+offset)/extent,-pointV.z*.13,1.);
}
`;
  const fragment = `precision highp float;
uniform float kind,seed;
uniform vec3 tint;
varying vec3 normalV,pointV;
varying vec2 surface;
const vec3 ming=vec3(.200,.443,.475), cornflower=vec3(.435,.475,.741);
const vec3 halogen=vec3(.741,.773,.859), rose=vec3(.776,.522,.561);
const vec3 mauve=vec3(.678,.325,.537), pearl=vec3(.995,.964,.952);
// Soft rectangular panels exist in reflected directions only.
float softbox(vec3 r,vec3 aim,vec3 along,vec2 size,float blur){
  vec3 d=normalize(aim),x=normalize(cross(along,d)),y=cross(d,x);
  float f=dot(r,d);
  vec2 k=abs(vec2(dot(r,x),dot(r,y))/max(.05,f))-size;
  float distance=length(max(k,0.))+min(max(k.x,k.y),0.);
  return (1.-smoothstep(-blur,blur,distance))*smoothstep(.0,.32,f);
}
void main(){
  vec3 eye=normalize(vec3(-pointV.xy*.065,1.));
  float normalLength=dot(normalV,normalV);
  vec3 n=(normalLength>1.e-10&&normalLength<1.e8)?normalV*inversesqrt(normalLength):eye;
  if(dot(n,eye)<0.)n=-n;
  vec3 r=reflect(-eye,n), ray=refract(-eye,n,1./1.48);
  float ndv=clamp(dot(n,eye),0.,1.);
  float fres=.045+.955*pow(1.-ndv,4.);
  float key=softbox(r,vec3(-.69,.75,.70),vec3(.23,1.,.04),vec2(.40,.98),.22);
  float fill=softbox(r,vec3(.73,.38,-.16),vec3(-.72,1.,.06),vec2(.37,.88),.17);
  float top=softbox(r,vec3(.04,.90,-.46),vec3(1.,.48,0.),vec2(.30,.88),.28);
  float flag=softbox(r,vec3(.17,-.55,.65),vec3(.6,1.,0.),vec2(.44,.80),.40);
  float inner=smoothstep(.0,1.8,kind);
  float warm=smoothstep(-.86,.76,-r.x*.62+r.y*.59+.40*inner+.19*(seed-.5));
  vec3 lavender=mix(halogen,cornflower,.46);
  vec3 nacre=mix(mix(tint,lavender,.46),mix(rose,pearl,.37),warm);
  float edge=pow(clamp(1.-abs(cos(surface.y)),0.,1.),2.2);
  float optical=clamp(.19+.55*(1.-ndv)+.17*edge+.09*flag,0.,1.);
  vec3 absorbed=mix(mix(tint,cornflower,.55),mix(mauve,rose,.55),warm);
  vec3 body=mix(nacre,absorbed,optical*.72);
  float transmitted=smoothstep(-.6,.65,ray.y-.40*ray.x);
  float silk=smoothstep(-.78,.76,dot(n,normalize(vec3(-.44,.72,.56))));
  body=mix(body,pearl,.07+.14*transmitted+.32*silk);
  vec3 penumbra=mix(mix(cornflower,tint,.40),mix(mauve,cornflower,.44),warm);
  body=mix(penumbra*.85,body,.42+.58*silk);
  body=mix(body,lavender*.74,flag*.19);
  float studio=clamp(.76*key+.70*fill+.58*top,0.,1.);
  vec3 col=mix(body,pearl,studio*(.85+.14*fres));
  float ribbon=softbox(r,vec3(-.72,.24,.52),vec3(.46,1.,.04),vec2(.115,.90),.075);
  col=mix(col,vec3(1.,.981,.962),.83*ribbon);
  float bounce=exp(-3.0*dot(r-vec3(-.35,.20,.88),r-vec3(-.35,.20,.88)));
  col=mix(col,vec3(.99,.88,.84),.45*bounce);
  float grazing=1.-ndv;
  float innerLight=smoothstep(.05,.70,grazing)*(1.-smoothstep(.74,.99,grazing));
  vec3 sky=mix(vec3(.54,.77,.94),vec3(.99,.80,.81),smoothstep(-.40,.50,r.x));
  col=mix(col,sky,innerLight*.43);
  float lip=max(edge,.55*fres);
  col=mix(col,mix(mix(cornflower,rose,.28),pearl,.18+.64*silk),lip*.60);
  col=mix(col,mix(halogen,pearl,.62),.27*smoothstep(.72,1.,lip));
  float alpha=.61+.18*optical+.18*studio+.13*inner+.05*edge+.09*ribbon;
  if(kind>2.5){
    col=mix(mix(ming,tint,.50)*(.68+.42*ndv),mix(halogen,pearl,.52),
            clamp(.14+.72*studio+.28*fres+.30*smoothstep(.70,1.,surface.x),0.,1.));
    alpha=.84+.11*studio;
  }
  gl_FragColor=vec4(col,clamp(alpha,0.,.97));
}
`;
  function program(gl) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  function grid(gl, rows, columns) {
    const vertices=[], indices=[];
    for(let i=0;i<=rows;i++) for(let j=0;j<=columns;j++){
      vertices.push(i/rows,j/columns*TAU);
      if(i<rows && j<columns){
        const a=i*(columns+1)+j, b=a+columns+1;
        if(i>0)indices.push(a,a+1,b);
        if(i<rows-1)indices.push(b,a+1,b+1);
      }
    }
    const v=gl.createBuffer(), e=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,v); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {v,e,count:indices.length};
  }
  function pieces(){
    const list=[{kind:3, angle:0, seed:.25, shell:0}];
    for(const [kind,count,phase,radii] of [
      [0,6,.34,[1.055,.938]], [1,6,.86,[.810,.684]], [2,3,.18,[.55,.427,.30]]
    ]){
      for(let j=0;j<count;j++){
        const seed=((j*7+kind*3)%13+.5)/13;
        list.push({kind,seed,shell:radii[j%radii.length],angle:phase+j*TAU/count+.062*Math.sin(2.4*j)});
      }
    }
    return list;
  }
  const shadowCSS=`
    :host{display:block;position:relative;width:100%;height:auto;aspect-ratio:1;min-width:0;isolation:isolate;background:transparent}
    canvas{display:block;width:100%;height:100%;background:transparent}
    output{position:absolute;inset:30% 10% auto;text-align:center;color:inherit;font:16px/1.5 system-ui}
    [hidden]{display:none}
  `;
  class NacreFlower extends HTMLElement {
    static observedAttributes=['size','color','duration','offset-x','offset-y','trigger','watch'];
    constructor(){
      super();
      const root=this.attachShadow({mode:'open'});
      root.innerHTML='<style>'+shadowCSS+'</style><canvas part="canvas" role="img" aria-label="Раскрытие пиона из перламутрового стекла"></canvas><output hidden></output>';
      this.canvas=root.querySelector('canvas');
      this.message=root.querySelector('output');
      this.scene={background:null,parts:pieces()};
      this.progress=0; this.age=0; this.raf=0; this.last=0; this.seen=false;
      this.tilt=[0,0];this.target=[0,0];this.visible=false;
      this.motion=matchMedia('(prefers-reduced-motion: reduce)');
      this.frame=this.frame.bind(this);
      this.move=e=>{
        if(e.pointerType==='touch'||this.motion.matches)return;
        const box=this.getBoundingClientRect();
        this.target=[((e.clientX-box.left)/box.width-.5)*.24,((e.clientY-box.top)/box.height-.5)*.12];
        this.wake();
      };
      this.leave=()=>{this.target=[0,0];this.wake();};
      this.onVisibility=()=>{this.last=0;this.wake();};
      this.onMotion=()=>{if(this.motion.matches){this.tilt=[0,0];this.target=[0,0];if(this.playing)this.seek(1);}this.wake();};
      this.onLost=e=>{e.preventDefault();this.ready=false;cancelAnimationFrame(this.raf);this.raf=0;};
      this.onRestored=()=>{if(this.isConnected){this.init();this.resize();this.wake();}};
      this.canvas.addEventListener('webglcontextlost',this.onLost);
      this.canvas.addEventListener('webglcontextrestored',this.onRestored);
    }
    init(){
      const gl=this.gl=this.canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:true});
      if(!gl){this.message.textContent='Для просмотра цветка включите WebGL в браузере.';this.message.hidden=false;return;}
      this.p=program(gl); gl.useProgram(this.p);
      this.u={};
      for(const name of ['kind','angle','seed','shell','stage','clock','yaw','pitch','scale','extent','offset','tint'])this.u[name]=gl.getUniformLocation(this.p,name);
      this.attr=gl.getAttribLocation(this.p,'uv');
      this.mesh=[grid(gl,40,36),grid(gl,42,24)];
      gl.clearColor(...(this.scene.background ?? [0,0,0,0]));
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      this.ready=true;
    }
    connectedCallback(){
      this.init();this.configure();
      this.ro=new ResizeObserver(()=>this.resize()); this.ro.observe(this);
      this.io=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;this.last=0;this.wake();});
      this.io.observe(this);
      this.addEventListener('pointermove',this.move);this.addEventListener('pointerleave',this.leave);
      document.addEventListener('visibilitychange',this.onVisibility);this.motion.addEventListener('change',this.onMotion);
      this.watchTrigger();this.resize();
    }
    disconnectedCallback(){
      cancelAnimationFrame(this.raf);this.raf=0;this.last=0;
      this.ro?.disconnect();this.io?.disconnect();this.triggerIO?.disconnect();
      this.removeEventListener('pointermove',this.move);this.removeEventListener('pointerleave',this.leave);
      document.removeEventListener('visibilitychange',this.onVisibility);this.motion.removeEventListener('change',this.onMotion);
      if(this.ready){
        for(const m of this.mesh){this.gl.deleteBuffer(m.v);this.gl.deleteBuffer(m.e);}
        this.gl.deleteProgram(this.p);this.ready=false;
      }
    }
    attributeChangedCallback(name,old,value){
      if(!this.isConnected||old===value)return;
      this.configure();
      if(name==='watch'||name==='trigger')this.watchTrigger();
      this.wake();
    }
    configure(){
      this.duration=number(this,'duration',2.2,.1,30);
      this.scale=number(this,'size',1,.1,3);
      this.offset=[number(this,'offset-x',0,-100,100)/100,number(this,'offset-y',0,-100,100)/100];
      const color=this.getAttribute('color');
      const rgb=/^#[0-9a-f]{6}$/i.test(color)?color:'#337179';
      this.tint=[1,3,5].map(i=>parseInt(rgb.slice(i,i+2),16)/255);
    }
    watchTrigger(){
      this.triggerIO?.disconnect();
      const mode=this.getAttribute('trigger')||'view';
      if(mode==='manual'||this.seen)return;
      if(mode==='load'){this.play();return;}
      let target=this;
      try{target=this.closest(this.getAttribute('watch')||'nacre-flower')||this;}catch{/* use host for invalid selector */}
      this.triggerIO=new IntersectionObserver(([entry])=>{
        if(entry.isIntersecting){this.triggerIO.disconnect();this.play();}
      },{threshold:0});
      this.triggerIO.observe(target);
    }
    resize(){
      if(!this.ready)return;
      const box=this.getBoundingClientRect();
      const dpr=Math.min(devicePixelRatio||1,box.width<=480?1.5:1.75);
      const w=Math.max(1,Math.round(box.width*dpr)), h=Math.max(1,Math.round(box.height*dpr));
      if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
      this.gl.viewport(0,0,w,h);this.draw();
    }
    play(){
      this.seen=true;this.triggerIO?.disconnect();
      this.progress=this.motion.matches?1:0;this.playing=!this.motion.matches;
      this.age=0;this.settling=false;this.last=0;this.signal();this.wake();
    }
    seek(value){
      if(!Number.isFinite(+value))return;
      this.seen=true;this.triggerIO?.disconnect();this.playing=false;
      this.progress=clamp(+value,0,1);this.settling=false;this.age=0;this.signal();this.wake();
    }
    signal(){this.dispatchEvent(new CustomEvent('bloom-progress',{detail:{progress:this.progress}}));}
    wake(){if(this.ready&&this.visible&&!document.hidden&&!this.raf)this.raf=requestAnimationFrame(this.frame);}
    frame(){
      this.raf=0;if(!this.visible||document.hidden||!this.ready)return;
      const now=performance.now();
      const delta=this.last?(now-this.last)/1000:0;this.last=now;
      if(this.playing){
        this.progress=Math.min(1,this.progress+delta/this.duration);
        if(this.progress>=1){this.playing=false;this.settling=true;this.age=0;}
        this.signal();
      }
      if(this.settling){this.age+=delta;if(this.age>=1.8||this.motion.matches)this.settling=false;}
      for(let i=0;i<2;i++)this.tilt[i]+=(this.target[i]-this.tilt[i])*(1.-Math.exp(-delta*7));
      this.draw();
      if(this.playing||(!this.motion.matches&&(this.settling||this.tilt.some((v,i)=>Math.abs(v-this.target[i])>.0001))))this.wake();
      else this.last=0;
    }
    draw(){
      if(!this.ready)return;
      const gl=this.gl,u=this.u, aspect=this.canvas.width/this.canvas.height;
      const ex=2.28*Math.max(1,aspect), ey=2.28*Math.max(1,1/aspect);
      const tail=this.settling?Math.sin(this.age*4.6)*Math.exp(-2.2*this.age)*Math.max(0,1-this.age/1.8):0;
      const yaw=-.46+this.tilt[0], pitch=.57+this.tilt[1];
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(u.extent,ex,ey);gl.uniform2f(u.offset,this.offset[0]*2*ex,-this.offset[1]*2*ey-.16);
      gl.uniform1f(u.scale,this.scale);gl.uniform1f(u.yaw,yaw);gl.uniform1f(u.pitch,pitch);
      gl.uniform1f(u.stage,this.progress);gl.uniform1f(u.clock,tail);
      gl.uniform3fv(u.tint,this.tint);
      // The compositing pass for the nearest glass surface uses exact fragment depth.
      for(const part of this.scene.parts){
        const radius=part.shell*(.80+.77*this.progress);
        const height=part.kind===3?-.92:.84-.28*part.shell*this.progress;
        part.depth=radius*Math.sin(part.angle+yaw+.09)*Math.cos(pitch)+height*Math.sin(pitch);
      }
      this.scene.parts.sort((a,b)=>a.depth-b.depth);
      gl.enable(gl.CULL_FACE);gl.frontFace(gl.CW);gl.cullFace(gl.BACK);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
      gl.colorMask(false,false,false,false);gl.depthFunc(gl.LESS);this.renderShells();
      gl.colorMask(true,true,true,true);gl.depthMask(false);
      gl.depthFunc(gl.GREATER);this.renderShells();
      gl.depthFunc(gl.EQUAL);this.renderShells();
      gl.depthMask(true);
    }
    renderShells(){
      const gl=this.gl, u=this.u;
      for(const part of this.scene.parts){
        const mesh=this.mesh[part.kind===3?1:0];
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.v);
        gl.enableVertexAttribArray(this.attr);
        gl.vertexAttribPointer(this.attr,2,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.e);
        gl.uniform1f(u.kind,part.kind);
        gl.uniform1f(u.angle,part.angle);
        gl.uniform1f(u.seed,part.seed);
        gl.uniform1f(u.shell,part.shell);
        gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
      }
    }
  }
  customElements.define('nacre-flower',NacreFlower);
})();
