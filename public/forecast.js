function forecast(model,discount){
  const d=discount/100, features=[d,d-model.previous];
  const treeScore=model.trees.reduce((sum,node)=>{
    while(Array.isArray(node))node=node[features[node[0]]<=node[1]?2:3];
    return sum+node;
  },0);
  const logUnits=model.knots.reduce((v,k,i)=>v+model.slopes[i]*Math.min(i===3?1-k:.15,Math.max(0,d-k)),model.base);
  return {discount,tweedie:Math.exp(treeScore),monotone:Math.exp(logUnits)};
}
if(typeof module!=="undefined")module.exports=forecast;
