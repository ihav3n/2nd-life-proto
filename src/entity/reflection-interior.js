export const reflectionInteriorGLSL = `
// Successive sheets of refracted light drift at different depths.
vec3 reflectionInterior(vec2 v, float time){
 float t=time*.41;
 vec2 q=v+vec2(.035*sin(t),.04*cos(.84*t));
 float glow=exp(-dot(q,q)*5.);
 vec3 color=mix(vec3(.72,.89,.98),vec3(.985,1.,1.),glow);
 for(int i=0;i<4;i++){
   float n=float(i);
   float angle=n*1.93+.32*sin(t*.61+n);
   vec2 l=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
   l.y+=.12*cos(3.*l.x+t+n);
   l.x+=.055*sin(4.2*l.y-t+n);
   float shell=length(l*vec2(.81,1.24))-(.27+.092*n+.067*sin(t+n));
   float strength=.28+.72*smoothstep(-.15,.4,l.x);
   float blue=exp(-34.*shell*shell)*strength;
   float white=exp(-144.*pow(abs(shell+.09),2.))*strength;
   color=mix(color,vec3(.19,.63,.94),.58*blue);
   color=mix(color,vec3(.98,1.,1.),.89*white);
 }
 return mix(color,vec3(.862,.937,.98),.86*smoothstep(.16,1.12,v.y));
}
`;
