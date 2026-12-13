const score=require('./public/forecast.js'), assert=require('node:assert/strict');
const model=require('./public/api/refit.json'),expected=require('./hosted-refit/expected.json');
assert.equal(expected.length,61);
for(const x of expected){
 const y=score(model,x.discount);
 for(const k of ['monotone','tweedie']) assert(Math.abs(y[k]-x[k])<1e-5,JSON.stringify({x,y}));
}
console.log("122 forecasts matched the native models within 0.00001 units.");
