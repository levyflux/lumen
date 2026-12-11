"""Correlate validated pixels, Canvas command groups and trace-thread clocks."""
from pathlib import Path
import gzip
import json
import statistics as st
import sys

path=Path(sys.argv[1])
raw=json.loads((path/'trace-raw.json').read_text())
out=[]
for sample in raw['samples']:
    assert sample['status']=='ok' and not sample['trace']['loss']
    pixel_batch=next(c for c in sample['diagnostics']['canvas'] if c['complete'])
    assert pixel_batch['pixelCounts']==sample['mount']['pixelCounts']
    file=path/sample['trace']['file']
    with gzip.open(file) as f:
        events=json.load(f)['traceEvents']
    markers={e.get('args',{}).get('data',{}).get('message'):e for e in events if e['name']=='TimeStamp'}
    def mark(name):
        return markers['direct10:'+name]
    mount=mark('mount')
    ident=(mount['pid'],mount['tid'])
    local=sorted((e for e in events if (e.get('pid'),e.get('tid'))==ident),key=lambda e:e['ts'])
    begin=markers['phase13:canvas:start:'+str(pixel_batch['id'])]
    end=markers['phase13:canvas:flush:'+str(pixel_batch['id'])]
    assert (begin['pid'],begin['tid'])==(end['pid'],end['tid'])==ident
    def seconds(a,b,key='ts'):
        return (b[key]-a[key])/1000
    def request_before(fire):
        return next(e for e in reversed(local) if e['name']=='RequestAnimationFrame' and e['ts']<=fire['ts']
                    and e['args']['data']['id']==fire['args']['data']['id']
                    and e['args']['data']['frame']==fire['args']['data']['frame'])
    def callback_for(timestamp):
        return next((e for e in reversed(local) if e['name']=='FireAnimationFrame' and
                     e['ts']<=timestamp['ts']<e['ts']+e.get('dur',0)),None)
    qualifier=callback_for(mark('qualifying:first:wall'))
    second=callback_for(mark('qualifying:next:wall'))
    renderer=callback_for(begin)
    assert qualifier and second
    first_registered=next(e for e in local if e['name']=='RequestAnimationFrame' and
                          e['ts']>=mark('await-qualification')['ts'] and
                          e['args']['data']['frame']==mount['args']['data']['frame'])
    setup=mark('adapter:return')
    assert pixel_batch['firstWall']<=pixel_batch['lastWall']
    p=dict(sample['diagnostics']['phases'])
    out.append({'round':sample['round'],'variant':sample['variant'],'pixelCounts':pixel_batch['pixelCounts'],
      'operations':pixel_batch['operations'],'paintStartedFromMount':seconds(mount,begin),
      'lastCanvasCallFromMount':pixel_batch['lastWall']-p['mount'],
      'canvasCommandWall':pixel_batch['lastWall']-pixel_batch['firstWall'],
      'paintEnvelopeWall':seconds(begin,end),'paintEnvelopeThreadCPU':seconds(begin,end,'tts'),
      'flushAfterLastCommandWall':seconds(mount,end)-(pixel_batch['lastWall']-p['mount']),
      'setupEndedFromMount':seconds(mount,setup),'setupThreadCPU':seconds(mount,setup,'tts'),
      'paintInsideSetupWall':max(0,seconds(begin,min((setup,end),key=lambda x:x['ts']))),
      'paintInsideDrawRAF':renderer is not None,
      'engineDrawRAFBeganFromMount':seconds(mount,renderer) if renderer else None,
      'engineDrawRAFRegisteredFromMount':seconds(mount,request_before(renderer)) if renderer else None,
      'probeFirstRAFRegisteredFromMount':seconds(mount,first_registered),
      'probeQualifiedRAFRegisteredFromMount':seconds(mount,request_before(qualifier)),
      'probeQualifiedRAFEnteredFromMount':seconds(mount,qualifier),
      'probeQualifiedMarkerFromMount':seconds(mount,mark('qualifying:first:wall')),
      'probeQualifiedWaitAfterRegistration':seconds(request_before(qualifier),qualifier),
      'probeSecondRAFRegisteredFromMount':seconds(mount,request_before(second)),
      'probeSecondRAFEnteredFromMount':seconds(mount,second),
      'probeSecondRAFWaitAfterRegistration':seconds(request_before(second),second),
      'probeSecondMarkerFromMount':seconds(mount,mark('qualifying:next:wall')),
      'lastCanvasCommandBeforeQualifiedWall':p['qualifying:first:wall']-pixel_batch['lastWall'],
      'secondRAFOriginalEndpoint':sample['mount']['ms']})
print(json.dumps(out,indent=2))
for name in ('previous','candidate','lwc'):
    xs=[v for v in out if v['variant']==name]
    keys=['paintStartedFromMount','lastCanvasCallFromMount','canvasCommandWall','paintEnvelopeWall',
          'paintEnvelopeThreadCPU','setupEndedFromMount','paintInsideSetupWall','engineDrawRAFBeganFromMount',
          'probeQualifiedRAFEnteredFromMount','probeQualifiedWaitAfterRegistration','probeSecondRAFWaitAfterRegistration']
    print(name,' '.join(f'{k}={st.median(x[k] for x in xs if x[k] is not None):.3f}' for k in keys
          if any(x[k] is not None for x in xs)),file=sys.stderr)
