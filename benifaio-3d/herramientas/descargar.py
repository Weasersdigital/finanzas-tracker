import pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, pyarrow.parquet as pq, os, sys, time
from concurrent.futures import ThreadPoolExecutor
proxy=os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=proxy,tls_ca_file_path='/root/.ccr/ca-bundle.crt') if True else None
W,S,E,N=-0.452,39.262,-0.398,39.308
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
def go(t):
    t0=time.time()
    try:
        d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={t[0]}/type={t[1]}',filesystem=s3,format='parquet')
        tb=d.to_table(filter=f); pq.write_table(tb,f'data/{t[1]}.parquet'); print(t,tb.num_rows,len(d.files),round(time.time()-t0),flush=True)
    except Exception as e: print(t,'ERR',str(e)[:400],flush=True)
with ThreadPoolExecutor(3) as ex: list(ex.map(go,[('divisions','division'),('places','place'),('base','land_use'),('base','water'),('base','infrastructure'),('base','land'),('transportation','segment'),('transportation','connector'),('buildings','building_part'),('buildings','building')]))
