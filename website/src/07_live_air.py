"""Latest external CAMS display. Separate from all saved team model experiments."""
from __future__ import annotations
from datetime import datetime, timedelta, timezone
import bisect
import json
import math
from pathlib import Path
import threading
import urllib.parse
import urllib.request

MYT=timezone(timedelta(hours=8))
SOURCE='Open-Meteo / CAMS global atmospheric composition forecasts'
DOC='https://open-meteo.com/en/docs/air-quality-api'
FRESH_SECONDS=1800

def hour(value):
    return value.astimezone(MYT).replace(minute=0,second=0,microsecond=0)

def parse_response(payload,nodes):
    """Validate structure, unit, time order, timezone and finite concentrations before caching."""
    if not isinstance(payload,list) or len(payload)!=len(nodes):
        raise ValueError('Expected one CAMS response per registered region')
    parsed=[]
    for node,block in zip(nodes,payload):
        if block.get('utc_offset_seconds')!=28800 or block.get('hourly_units',{}).get('pm2_5') not in ('μg/m³','µg/m³'):
            raise ValueError('Unexpected CAMS timezone or PM2.5 unit')
        hourly = block.get('hourly', {})
        times, values = hourly.get('time'), hourly.get('pm2_5')
        if not isinstance(times, list) or not isinstance(values, list) or len(times) != len(values):
            raise ValueError('Incomplete CAMS hourly arrays')
        rows=[]
        for timestamp,value in zip(times,values):
            when = datetime.fromisoformat(timestamp)
            when = when.astimezone(MYT) if when.tzinfo else when.replace(tzinfo=MYT)
            if when.minute or when.second: raise ValueError('Expected hourly timestamps')
            if rows and when<=datetime.fromisoformat(rows[-1]['time']): raise ValueError('Unordered CAMS hours')
            if value is not None and (isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value) or value<0):
                raise ValueError('Invalid PM2.5 concentration')
            rows.append({'time':when.isoformat(),'pm':value})
        lat,lon=block.get('latitude'),block.get('longitude')
        if not isinstance(lat,(int,float)) or not isinstance(lon,(int,float)) or abs(lat-node['lat'])>1 or abs(lon-node['lon'])>1:
            raise ValueError('Returned CAMS coordinate does not match requested region')
        parsed.append({'id':node['id'],'lat':node['lat'],'lon':node['lon'],
                       'dataLat':lat,'dataLon':lon,'rows':rows})
    return parsed

class LiveAir:
    def __init__(self,cache_path,nodes,thresholds,fetcher=None,clock=None,*,all_points=False):
        self.path = Path(cache_path)
        self.nodes = list(nodes) if all_points else [n for n in nodes if n['role'] in ('receptor', 'display')]
        self.thresholds = thresholds
        self.clock=clock or (lambda:datetime.now(timezone.utc));self.fetcher=fetcher or self.fetch
        self.lock=threading.Lock();self.cache=None;self.error=None;self.last_attempt=None
        try:
            saved=json.loads(self.path.read_text(encoding='utf-8'))
            validated=parse_response(saved['payload'],self.nodes)
            datetime.fromisoformat(saved['retrievedAt'])
            self.cache={**saved,'regions':validated}
        except (OSError,ValueError,KeyError,TypeError): pass

    def fetch(self):
        params={'latitude':','.join(str(n['lat']) for n in self.nodes),'longitude':','.join(str(n['lon']) for n in self.nodes),
                'hourly':'pm2_5','past_days':1,'forecast_days':3,'domains':'cams_global','timezone':'Asia/Kuala_Lumpur'}
        req=urllib.request.Request('https://air-quality-api.open-meteo.com/v1/air-quality?'+urllib.parse.urlencode(params),
                                  headers={'User-Agent':'HazeGuard-KL educational preview / Member7'})
        with urllib.request.urlopen(req,timeout=15) as response:
            body=response.read(5_000_001)
        if len(body)>5_000_000: raise ValueError('Unexpectedly large CAMS response')
        return json.loads(body)

    def snapshot(self,force=False):
        now=self.clock();due=not self.cache or (now-datetime.fromisoformat(self.cache['retrievedAt'])).total_seconds()>=FRESH_SECONDS
        cooldown=self.last_attempt is not None and (now-self.last_attempt).total_seconds()<60
        if (due or force) and not cooldown:
            with self.lock:
                now=self.clock()
                if self.last_attempt is None or (now-self.last_attempt).total_seconds()>=60:
                    self.last_attempt=now
                    try:
                        payload=self.fetcher();regions=parse_response(payload,self.nodes)
                        # Reject obsolete batches while preserving gaps within a current forecast.
                        reference = hour(now)
                        start, end = reference.isoformat(), (reference + timedelta(hours=24)).isoformat()
                        if not any(start <= row['time'] <= end for region in regions for row in region['rows']):
                            raise ValueError('CAMS response does not overlap the current forecast window')
                        saved={'retrievedAt':now.isoformat(),'payload':payload}
                        self.path.parent.mkdir(parents=True,exist_ok=True)
                        temporary=self.path.with_suffix('.tmp');temporary.write_text(json.dumps(saved,allow_nan=False),encoding='utf-8');temporary.replace(self.path)
                        self.cache={**saved,'regions':regions};self.error=None
                    except Exception as exc:
                        self.error=f'{type(exc).__name__}: {exc}'
        now=self.clock();reference=hour(now);future=reference+timedelta(hours=3)
        age=max(0,(now-datetime.fromisoformat(self.cache['retrievedAt'])).total_seconds()) if self.cache else None
        status='unavailable' if not self.cache else 'cached' if self.error or age>=FRESH_SECONDS else 'fresh'
        regions=[]
        for n in self.cache['regions'] if self.cache else []:
            by_time={r['time']:r['pm'] for r in n['rows']}
            current=by_time.get(reference.isoformat());forecast=by_time.get(future.isoformat())
            level=lambda v:bisect.bisect_right(self.thresholds,v) if v is not None else None
            regions.append({k:n[k] for k in ('id','lat','lon','dataLat','dataLon')}|
                           {'current':current,'forecast':forecast,'currentLevel':level(current),'forecastLevel':level(forecast),
                            'hours':[r for r in n['rows'] if reference<=datetime.fromisoformat(r['time'])<=reference+timedelta(hours=24)]})
        return {'status':status,'source':SOURCE,'sourceUrl':DOC,'retrievedAt':self.cache['retrievedAt'] if self.cache else None,
                'referenceTime':reference.isoformat(),'validTime':future.isoformat(),'ageSeconds':age,'error':self.error,
                'lastAttemptAt':self.last_attempt.isoformat() if self.last_attempt else None,'regions':regions,
                'sourceRunTime':None,'refreshAfterSeconds':300,'nativeScaleKm':45,
                'note':'External CAMS forecast, not team M5/M6/M7 output or ground observations. Retrieval time is not source model issue time.'}
