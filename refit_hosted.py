"""Rebuild seed-zero checkpoints for the public, single-context calculator."""
import sys, json
from pathlib import Path
sys.path.insert(0, 'work/final_report/robust')
import study as s
from study import p, pd, torch

torch.set_num_threads(2)
data = pd.read_parquet(s.ROOT/'out/features.parquet')
tr, va = [data[data.split==k].reset_index(drop=True) for k in ['train','val']]
schema=p.fit_schema(tr)
out=Path('hosted-refit')
out.mkdir(exist_ok=True)
p.save_json(out/'schema.json',schema)
selections=json.loads(Path('docs/results/selections.json').read_text())
p.save_json(out/'selections.json',selections)
tree,score=s.fit_tree(tr,va,schema,selections['LightGBM Tweedie']['config'])
tree.save_model(str(out/'lightgbm_tweedie_0.txt'))
print('Tree validation WAPE',score,flush=True)
nn,score,_,epoch=s.fit_nn(p.tensors(tr,schema),p.tensors(va,schema),schema,selections['Piecewise monotone']['config'],'Piecewise monotone')
torch.save(nn.state_dict(),out/'piecewise_monotone_0.pt')
print('Net validation WAPE',score,epoch,flush=True)
