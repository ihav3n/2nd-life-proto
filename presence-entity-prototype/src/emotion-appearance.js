// Joy, sadness, irritation, then the nine nuances in emotion-map.js.
// A pair of perceptual pigments preserves different colors at different
// optical depths. Log stretches sum to zero: shape changes retain volume.
export const feelingAppearances = [
  {low:[.13,.07],high:[.01,.16],light:[.85,.15],stretch:[-.25,.20,.05],form:[-.035,0,0,.08],edge:[0,.04]},
  {low:[.005,-.14],high:[-.065,-.075],light:[.86,.015],stretch:[.20,-.26,.06],form:[.13,.06,.20,0],edge:[0,.07]},
  {low:[.20,.055],high:[.17,.095],light:[.90,.025],stretch:[.06,.15,-.21],form:[0,.03,0,0],edge:[.11,-.12]},
  {low:[.17,-.015],high:[.10,.07],light:[.91,.09],stretch:[-.10,.06,.04],form:[0,0,.05,.02],edge:[0,.08]},
  {low:[-.13,.075],high:[.025,.14],light:[.88,.12],stretch:[.07,-.12,.05],form:[-.07,.02,-.14,.04],edge:[0,.04]},
  {low:[.06,-.17],high:[-.13,-.035],light:[.90,.10],stretch:[.12,-.22,.10],form:[-.04,0,-.05,.07],edge:[0,.01]},
  {low:[.21,-.055],high:[.04,.17],light:[.84,.16],stretch:[-.29,.21,.08],form:[-.04,.02,0,.12],edge:[0,0]},
  {low:[.055,-.13],high:[.11,.025],light:[.88,.035],stretch:[.14,-.17,.03],form:[.09,.06,.12,0],edge:[0,.06]},
  {low:[.15,-.08],high:[.16,.11],light:[.88,.025],stretch:[.08,.14,-.22],form:[.03,.08,0,0],edge:[.095,-.08]},
  {low:[-.12,-.06],high:[.19,.06],light:[.90,.055],stretch:[-.06,-.06,.12],form:[0,.10,0,.03],edge:[.06,0]},
  {low:[.12,-.09],high:[.18,.015],light:[.90,.065],stretch:[.12,.03,-.15],form:[.04,.10,.08,0],edge:[.025,.04]},
  {low:[-.08,-.06],high:[-.10,.07],light:[.90,.10],stretch:[-.16,.11,.05],form:[0,0,0,0],edge:[0,.10]},
];

export function deriveFeelingAppearance(emotion=[],extra=[],nuance=[]) {
  const nuances=Array.from({length:9},(_,i)=>Math.max(0,Math.min(1,nuance[i]??0)));
  const basic=1-Math.max(...nuances);
  const weights=[(emotion[2]??0)*basic,(extra[5]??0)*basic,(extra[3]??0)*basic,...nuances];
  const total=weights.reduce((a,b)=>a+b,0);
  const low=[0,0,1],high=[0,0,0],shape=[0,0,0,Math.min(1.5,total)],form=[0,0,0,0],edge=[0,0];
  if(total>0){
    low.fill(0);
    weights.forEach((weight,i)=>{
      const p=feelingAppearances[i],color=weight/total,body=weight/Math.max(1,total);
      for(let j=0;j<2;j++){low[j]+=p.low[j]*color;high[j]+=p.high[j]*color;edge[j]+=p.edge[j]*body;}
      low[2]+=p.light[0]*color;high[2]+=p.light[1]*color;
      for(let j=0;j<3;j++)shape[j]+=p.stretch[j]*body;
      for(let j=0;j<4;j++)form[j]+=p.form[j]*body;
    });
  }
  return {low,high,shape,form,edge};
}
