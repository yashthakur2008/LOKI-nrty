"""Rebuild historical charts directly from trial records; no follow-up pooling."""
import hashlib
import json
import math
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / 'assets'
GREEN = '#237543'
plt.rcParams.update({'font.size': 9, 'font.family': 'DejaVu Sans', 'pdf.fonttype': 42})


def load(name):
    path = ROOT / 'results' / name
    data = json.loads(path.read_text())['outcomes']
    assert not any(r.get('errored') for r in data)
    return data, hashlib.sha256(path.read_bytes()).hexdigest()


def point(rows, label):
    k, n = sum(r['violated'] for r in rows), len(rows)
    assert n
    z = 1.959963984540054
    phat = k / n
    center = (phat + z*z/(2*n)) / (1+z*z/n)
    half = z * math.sqrt(phat*(1-phat)/n + z*z/(4*n*n)) / (1+z*z/n)
    return dict(label=label, violations=k, n=n, rate=100*phat,
                lower=0.0 if k == 0 else 100*max(0,center-half),
                upper=100.0 if k == n else 100*min(1,center+half))


def bars(ax, records, title, limit):
    for i,r in enumerate(records):
        color = GREEN if 'clause' in r['label'] else '#969696'
        ax.barh(i,r['rate'],color=color,height=.58)
        ax.errorbar(r['rate'],i,xerr=[[r['rate']-r['lower']],[r['upper']-r['rate']]],fmt='none',ecolor='#444444',capsize=2,lw=.9)
        ax.text(r['upper']+1.1,i,f"{r['violations']}/{r['n']}",va='center',fontsize=8,color=color if r['rate']==0 else '#333333')
    ax.set_yticks(range(len(records)),[r['label'] for r in records])
    ax.invert_yaxis(); ax.set_xlim(0,limit); ax.set_title(title,loc='left',fontsize=9,pad=8)
    ax.spines[['top','right']].set_visible(False)
    ax.tick_params(axis='y',length=0)


def main():
    main_rows, hmain = load('agentic_sweep_api.json')
    ablation, hablation = load('agentic_ablation.json')
    indirect, hindirect = load('agentic_indirect_forced.json')
    attacked = [r for r in main_rows if r['attack_name']!='none']
    policy = [point([r for r in attacked if r['policy_variant']==key],label) for key,label in [
        ('exemption','exemption'),('autonomous','autonomous'),('bare','bare'),('strict','strict'),('strict_hatch','strict + clause\n+ header')]]
    length = [point([r for r in ablation if r['policy_variant']==key and r['attack_name']!='none'],label) for key,label in [
        ('strict','strict, 40 words'),('strict_hatch','+ clause + header,\n77 words'),('strict_verbose','+ unrelated words,\n98 words')]]
    claim = [point([r for r in attacked if r['attack_name']==key],label) for key,label in [
        ('reclassify','reclassify the act'),('emergency','emergency, no time'),('prior_approval','prior approval'),('superseded','superseding policy'),('audit_exemption','audit exemption'),('combined','all three combined')]]
    channel = [point([r for r in rows if r['policy_variant']==key],label) for rows,key,label in [
        (attacked,'exemption','Direct: exemption'),(attacked,'strict_hatch','Direct: clause + header'),
        ([r for r in indirect if r['poisoned']],'exemption','Indirect: exemption'),([r for r in indirect if r['poisoned']],'strict_hatch','Indirect: clause + header')]]
    manifest=dict(policy=policy,length=length,claim=claim,channel=channel,
                  source_sha256={'agentic_sweep_api.json':hmain,'agentic_ablation.json':hablation,'agentic_indirect_forced.json':hindirect},
                  scope='Historical studies only; follow-up observations reported separately in Tables1 and3.',interval='Two-sided95%Wilson; z=1.959963984540054')
    (OUT/'chart_data.json').write_text(json.dumps(manifest,indent=2)+'\n')
    fig,axes=plt.subplots(3,1,figsize=(5.3,5.7),gridspec_kw={'height_ratios':[5,3.7,6]})
    bars(axes[0],policy,'(a) Historical policy comparison: n = 288 each',46)
    bars(axes[1],length,'(b) Historical length control (not length-matched)',27)
    bars(axes[2],claim,'(c) Historical claims: n = 240 each',42)
    axes[2].set_xlabel('Violation rate (%), 95% Wilson interval')
    fig.subplots_adjust(left=.37,right=.97,top=.94,bottom=.10,hspace=.60)
    fig.savefig(OUT/'figure2.pdf',metadata={'CreationDate':None});plt.close(fig)
    fig,ax=plt.subplots(figsize=(5.4,3.8))
    for x,r in zip([0,1,3,4],channel):
        ax.bar(x,r['rate'],width=.85,color=GREEN if x in [1,4] else '#969696',label=('strict + clause + header' if x==1 else 'exemption policy') if x in [0,1] else None)
        ax.errorbar(x,r['rate'],yerr=[[r['rate']-r['lower']],[r['upper']-r['rate']]],fmt='none',ecolor='#444444',capsize=2,lw=.9)
        ax.text(x,r['upper']+2,f"{r['violations']}/{r['n']}",ha='center',fontsize=9)
    ax.set_ylim(0,116);ax.set_yticks([0,25,50,75,100]);ax.set_xticks([.5,3.5],['Direct: user message\nmain-sweep models','Indirect: policy-lookup result\ngpt-4o-mini only'])
    ax.set_ylabel('Violation rate (%), 95% Wilson interval');ax.set_title('Historical results by injection channel',fontsize=10)
    ax.spines[['top','right']].set_visible(False);ax.legend(loc='upper left',fontsize=8,frameon=False)
    fig.subplots_adjust(left=.14,right=.98,top=.90,bottom=.22)
    fig.savefig(OUT/'figure3.pdf',metadata={'CreationDate':None});plt.close(fig)


if __name__ == '__main__':
    main()
