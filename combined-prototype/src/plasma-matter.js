const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

// Small lateral squash, stronger depth compression. A damped material
// spring opens again after contact; density is the inverse 3D determinant.
export function createPlasmaMatter(){
  let compression=0,velocity=0;
  return {
    excite(amount){velocity=clamp(velocity+amount*7,-5,7);},
    sample({guard=0,hold=0,gain=1}={},dt=0){
      dt=clamp(dt,0,.05);
      const target=guard*.3-hold*.08;
      velocity=clamp(velocity+((target-compression)*36-velocity*6)*dt,-5,7);
      compression=clamp(compression+velocity*dt,-.35,1);
      const strain=clamp(compression*gain,-.5,1.8);
      const x=Math.exp(-strain*.035),y=Math.exp(-strain*.025),z=Math.exp(-strain*.19);
      return [x,y,z,1/(x*y*z)];
    },
    reset(){compression=0;velocity=0;},
  };
}
