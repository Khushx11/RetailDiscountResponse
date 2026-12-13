"""Fold constant splits and hidden activations for the first eligible test context."""
import sys, json, hashlib
from pathlib import Path
sys.path.insert(0,'work/final_report/robust')
import study as s
from study import p, pd, torch
import scenario_grid

s.O=Path('hosted-refit')
test=pd.read_parquet(s.ROOT/'out/features.parquet', filters=[('split','==','test')])
row=test.loc[test.disc_missing.eq(0)].iloc[[0]]
schema=json.loads((s.O/'schema.json').read_text())
sel=json.loads((s.O/'selections.json').read_text())
tree=s.lgb.Booster(model_file=str(s.O/'lightgbm_tweedie_0.txt'))
design=p.tree_frame(row,p.NUM+p.CAT,schema)
for c in p.CAT:
    design[c]=design[c].cat.codes
values=design.iloc[0].to_dict()
def fold(node):
    if 'leaf_value' in node:
        return node['leaf_value']
    feature=design.columns[node['split_feature']]
    threshold=node['threshold']
    if feature in ('disc','disc_change'):
        assert node['decision_type']=='<='
        return [int(feature=='disc_change'),threshold,fold(node['left_child']),fold(node['right_child'])]
    x=values[feature]
    if pd.isna(x) or (feature in p.CAT and x<0):
        left=node['default_left']
    elif node['decision_type']=='==':
        left=int(x) in map(int,threshold.split('||'))
    else:
        left=x<=threshold
    return fold(node['left_child'] if left else node['right_child'])
trees=[fold(t['tree_structure']) for t in tree.dump_model()['tree_info']]
net=s.Piecewise(schema,sel['Piecewise monotone']['config'])
net.load_state_dict(torch.load(s.O/'piecewise_monotone_0.pt',map_location='cpu',weights_only=True))
net.eval()
x,c,d,_=p.tensors(row,schema)
with torch.no_grad():
    base,slopes=net(x,c,d*0)
replay=scenario_grid.replay()
expected=replay.pop('forecast')
model=dict(context=replay,previous=float(row.disc_prev.iloc[0]),trees=trees,base=base.item(),slopes=slopes[0].tolist(),knots=s.KNOTS,
           sha256={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(s.O.glob('*')) if f.suffix in ['.pt','.txt']})
Path('public/api/refit.json').write_text(json.dumps(model,allow_nan=False))
(s.O/'expected.json').write_text(json.dumps(expected))
