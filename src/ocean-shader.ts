export const oceanVertex=`precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;uniform mat4 world;uniform float time;
varying vec3 vWorld;
void main(){vec3 p=position;vec3 wp=(world*vec4(p,1.)).xyz;
  p.y+=.10*sin(wp.x*.43+wp.z*.29-time*.82)+.055*sin(wp.x*-.71+wp.z*.56-time*1.12);
  vWorld=(world*vec4(p,1.)).xyz;gl_Position=worldViewProjection*vec4(p,1.);
}`;
export const oceanFragment=`precision highp float;
varying vec3 vWorld;
uniform float time;uniform vec3 cameraPosition;uniform vec3 waterColor;uniform vec3 fogColor;
uniform vec4 islands[18];uniform vec4 islandOrigins[18];
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
  vec2 p=vWorld.xz;
  // Crossed swells plus fine ripples. Analytical slopes avoid texture fetches.
  float a=dot(p,vec2(.43,.29))-time*.82,b=dot(p,vec2(-.71,.56))-time*1.12;
  float c=dot(p,vec2(2.4,1.7))-time*1.7,d=dot(p,vec2(-3.1,2.2))+time*1.25;
  vec2 slope=.10*vec2(.43,.29)*cos(a)+.055*vec2(-.71,.56)*cos(b)+.018*vec2(2.4,1.7)*cos(c)+.012*vec2(-3.1,2.2)*cos(d);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),view=normalize(cameraPosition-vWorld);
  float fresnel=.035+.965*pow(1.-max(0.,dot(n,view)),5.);
  float shore=100.;
  for(int i=0;i<18;i++){
    vec4 tr=islands[i],origin=islandOrigins[i];
    vec2 q=vec2(dot(p,tr.xy),dot(p,tr.zw))+origin.xy;
    q/=vec2(origin.z,3.6);
    float radius=length(q);
    if(radius<2.5){
      float theta=atan(q.y,q.x),edge=1.+.09*sin(theta*3.+origin.w)+.06*cos(theta*5.-origin.w);
      float scale=inversesqrt(dot(tr.xz,tr.xz));
      shore=min(shore,(radius-edge)*3.6*scale);
    }
  }
  float shallow=1.-smoothstep(-.4,4.,shore);
  float cloud=noise(p*.10+time*.012)*.65+noise(p*.23-time*.015)*.35;
  vec3 deep=waterColor*vec3(.62,.85,.96);
  vec3 color=mix(deep,vec3(.10,.65,.64),shallow*.76)*(.88+cloud*.20);
  vec3 sky=mix(vec3(.48,.75,.86),fogColor,.35);
  color=mix(color,sky,fresnel*.72);
  vec3 sun=normalize(vec3(-.6,.9,-.35));vec3 halfDir=normalize(view+sun);
  float glint=pow(max(0.,dot(n,halfDir)),160.);
  color+=vec3(1.,.94,.76)*glint*.65;
  // Moving shore wash breaks into irregular ribbons, instead of sea-wide stripes.
  float wash=sin(shore*6.-time*1.65+noise(p*1.4)*2.);
  float foam=(1.-smoothstep(.2,1.15,abs(shore-.25)))*smoothstep(.2,.8,wash);
  foam*=.45+.55*noise(p*4.-time*.25);
  color=mix(color,vec3(.87,.97,.94),foam*.75);
  float caustic=pow(.5+.5*sin(p.x*3.+sin(p.y*2.+time)*1.8+time*.6),9.);
  color+=vec3(.08,.14,.12)*caustic*shallow*.35;
  color=mix(color,fogColor,smoothstep(55.,115.,length(vWorld.xz-cameraPosition.xz)));
  gl_FragColor=vec4(color,1.);
}`;
