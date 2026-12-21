// A single connected participating medium. Color layers affect its optical
// properties; they cannot detach into independently moving pieces.
export const plasmaVolumeGLSL=`
uniform vec3 uCloudRotation;
uniform mat3 uCloudView;
uniform float uDive;
uniform float uSurfaceFocus;

vec3 plasmaDecode(vec3 rgb){
  return mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),step(vec3(.04045),rgb));
}
vec3 plasmaEncode(vec3 rgb){
  rgb=max(rgb,0.0);
  return mix(rgb*12.92,1.055*pow(rgb,vec3(1.0/2.4))-.055,step(vec3(.0031308),rgb));
}
vec3 plasmaToneMap(vec3 radiance){
  radiance=max(radiance,0.0)*1.5;
  float peak=max(radiance.r,max(radiance.g,radiance.b));
  return radiance/(1.0+peak);
}

// x: extinction density, y: dense heart, zw: broad folded optical layers.
// The outer contour depends only on direction. Along every ray from the
// center it has one boundary, and positive carrier density joins all folds.
vec4 plasmaMedium(vec3 p,float phase,float complexity,float softness){
  // The support envelope is zero beyond this radius, even for light rays.
  float supportRadius=length(p);
  if(supportRadius>=1.16)return vec4(0.0);
  p=emotionalVolumePosition(p);
  softness=clamp(softness+uFeelingEdge.y*feelingFormGain(),0.0,1.0);
  vec3 shape=p*vec3(1.12,.97,1.18);
  float radius=length(shape);
  vec3 direction=shape/max(radius,.0001);
  float contour=.94+.075*sin(dot(direction,vec3(2.3,3.1,-1.4))+phase*.45)
    +.05*sin(dot(direction,vec3(-3.7,1.2,2.5))-phase*.3)+emotionalVolumeContour(direction);
  float radial=radius/contour;
  float radial2=radial*radial;
  float envelope=exp(-mix(3.0,1.9,softness)*radial2*radial2);
  envelope*=1.0-smoothstep(1.08,1.16,supportRadius);
  if(envelope<=0.0)return vec4(0.0);

  // Warping belongs to the interior. Two thick, curved folds cross the
  // heart at different depths, rather than forming three colored lobes.
  float curl=.38*sin(p.y*2.4+phase*.6);
  vec2 folded=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*p.xz;
  vec3 q=vec3(folded.x,p.y,folded.y);
  float foldA=dot(q,vec3(-.8,1.6,1.3))
    +.48*sin(q.x*3.1+phase)+.28*sin(q.z*3.8-phase*.5);
  float foldB=dot(q,vec3(1.5,-.7,1.15))
    +.4*sin(q.y*3.4-phase*.7)-.27*cos(q.x*3.0+phase*.4)-.2;
  float layerA=exp(-foldA*foldA/(.38*.38));
  float layerB=exp(-foldB*foldB/(.46*.46));
  float heart=exp(-pow(radial*1.65,2.2));
  float carrier=.32+heart*3.4;
  float folds=layerA*.8+layerB*.65;
  float density=envelope*(carrier+folds)*mix(.8,1.25,complexity);
  return vec4(density,heart,layerA,layerB);
}

// Coordinate stretch and its inverse determinant conserve integrated matter.
vec4 plasmaMatter(vec3 p,float phase,float complexity,float softness){
  vec4 medium=plasmaMedium(p/uMatter.xyz,phase,complexity,softness);
  medium.x*=uMatter.w;
  return medium;
}

bool outsidePlasma(vec2 xy){
  float projection=mix(3.5,.38,uDive)/3.5;
  return dot(xy,xy)*projection*projection>1.65;
}

vec4 plasmaVolume(vec2 xy,vec3 pigment,vec3 hot,vec3 deep,float phase,float complexity,vec4 lighting,vec3 lightDirection,float softness){
  float cameraZ=mix(3.5,.38,uDive);
  if(outsidePlasma(xy))return vec4(0.0);
  vec3 angles=uCloudRotation+vec3(0.0,.12*sin(phase),0.0);
  vec3 cs=cos(angles),sn=sin(angles);
  mat3 rx=mat3(1,0,0,0,cs.x,-sn.x,0,sn.x,cs.x);
  mat3 ry=mat3(cs.y,0,-sn.y,0,1,0,sn.y,0,cs.y);
  mat3 rz=mat3(cs.z,-sn.z,0,sn.z,cs.z,0,0,0,1);
  mat3 orientation=rx*ry*rz*uCloudView;
  vec3 light=orientation*normalize(lightDirection);
  float convection=phase+uBehavior.x*.32;
  float colorPhase=phase+uBehavior.x*.95;
  float expression=clamp((uEmotion.y*.12+uEmotion.z*.24-uEmotion.x*.1)*uEmotionColor,-.2,.5);
  vec3 heartColor=mix(pigment,deep,.28);
  vec3 warmLayer=mix(pigment,hot,.85);
  vec3 coolLayer=mix(pigment,deep,.85);
  vec3 transmission=vec3(1.0),radiance=vec3(0.0);
  // Once the camera crosses the boundary, only matter in front of it contributes.
  float nearPlane=min(1.28,cameraZ);
  float stepLength=(nearPlane+1.28)/32.0;
  // Open the field of view inside to keep the near folds and deeper layers in frame.
  float inside=smoothstep(.55,1.0,uDive);
  float focalLength=mix(3.5,.72,inside);
  vec2 slope=xy/focalLength+inside*vec2(.18,-.21);
  vec2 cameraShift=uDive*vec2(.15+.11*sin(phase),-.18+.06*sin(phase+.8));
  vec3 rayStep=vec3(slope,-1.0)*stepLength;
  float rayLength=length(rayStep);
  vec3 viewStep=orientation*rayStep;
  vec3 firstSample=orientation*vec3(cameraShift+slope*(cameraZ-nearPlane),nearPlane)+.5*viewStep;
  for(int i=0;i<32;i++){
    vec3 position=firstSample+float(i)*viewStep;
    vec4 medium=plasmaMatter(position,convection,complexity,softness);
    if(medium.x<.0001)continue;

    // Sample the SAME density toward the light. The dense heart shadows
    // layers behind it; there is no sphere normal or painted highlight.
    float lightDepth=plasmaMatter(position+light*.18,convection,complexity,softness).x*.32
      +plasmaMatter(position+light*.55,convection,complexity,softness).x*.48;
    float illumination=exp(-lightDepth*(.65+lighting.y*.45));
    float circulation=.5+.5*sin(colorPhase+position.y*1.6-position.z*1.3);
    float layerA=medium.z*(.8+circulation*(.35+expression));
    float layerB=medium.w*(1.15-circulation*.3);
    // Emission and opacity have separate component weights. The dense
    // center absorbs strongly but emits softly; foreground plasma sheets
    // glow through the thinner carrier and hide deeper sheets naturally.
    float coreDensity=medium.y*3.4;
    float sheetA=layerA*.8,sheetB=layerB*.65;
    float total=.32+coreDensity+sheetA+sheetB;
    vec3 tint=(pigment*.32+heartColor*coreDensity+warmLayer*sheetA+coolLayer*sheetB)/total;
    // A luminous carrier and softly emitting center bind the layers into
    // one body; broad tints supply depth without visible separate sheets.
    vec3 emission=(pigment*.55+heartColor*coreDensity*.22
      +warmLayer*sheetA*(1.8+lighting.z*.6)+coolLayer*sheetB*1.3)/total;
    vec3 source=emission*(.65+illumination*(.2+lighting.x*.2));
    source+=hot*illumination*sheetA*lighting.w*.12/total;
    float density=medium.x;
    if(uSurfaceFocus>0.){
      // A dense cool fold in front absorbs the light of the deeper warm fold.
      // Both travel through the rotating medium and share its transmission.
      float z=nearPlane-(float(i)+.5)*stepLength;
      float front=smoothstep(-.21,.54,z);
      float veil=front*layerB*uSurfaceFocus;
      float backlight=(1.-front)*layerA*uSurfaceFocus;
      density*=1.+1.8*veil;
      source*=1.-.63*veil;
      source+=vec3(.84,.58,.52)*backlight;
      source+=vec3(.25,.32,.56)*front*sheetA*illumination*uSurfaceFocus;
    }
    if(inside>.001){
      // These illuminated folds occupy different depths in the medium. Near
      // material occludes the farther light and shifts faster as the camera drifts.
      float nearFold=position.z-(.16+.18*sin(position.x*3.9+position.y*2.4+phase*.56));
      float arch=position.y-(.04+.21*sin(position.x*4.8+.65*sin(phase)));
      float lateral=position.x-.27;
      float nearLight=exp(-nearFold*nearFold/.009-arch*arch/.021-lateral*lateral/.09);
      float farFold=position.z-(-.58+.18*sin(position.x*2.6-position.y*3.7-phase*.46));
      vec2 pool=(position.xy-vec2(-.22,.16))*vec2(2.2,2.95);
      float farLight=exp(-farFold*farFold/.035-dot(pool,pool));
      vec3 pocket=(position-vec3(-.12,.32,-.44))*vec3(3.2,3.0,4.0);
      float scattered=exp(-dot(pocket,pocket));
      vec3 nearGlow=mix(coolLayer,hot,.50)*nearLight*4.2;
      vec3 farGlow=mix(pigment,hot,.55)*(farLight*4.0+scattered*3.6);
      vec3 ambient=mix(source,pigment,.18)*.46;
      source=mix(source,ambient+nearGlow+farGlow,inside);
      density*=mix(1.0,.17+nearLight*.48+farLight*.43+scattered*.31,inside);
    }
    vec3 absorption=vec3(1.05)+(1.0-normalize(tint+.04))*.55;
    vec3 absorbed=1.0-exp(-density*rayLength*absorption*1.8);
    radiance+=transmission*absorbed*source;
    transmission*=1.0-absorbed;
  }
  float opacity=1.0-dot(transmission,vec3(1.0/3.0));
  return vec4(radiance*2.7,opacity);
}
`;
