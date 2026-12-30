# Une los comercios de Overture (ya en mapa.json) con la lista de negocios consultada en Google Maps: tipo exacto, dirección y los que faltaban, en la pared que les toca.
# Uso: comercios.py <negocios.json> <mapa.json> <edificios.json>
import json,sys,math,re,unicodedata,collections,difflib
import numpy as np
from shapely.geometry import Polygon,LineString,Point
from shapely.strtree import STRtree
G=json.load(open(sys.argv[1]));D=json.load(open(sys.argv[2]));ED=json.load(open(sys.argv[3]))
if isinstance(ED,dict):ED=ED.get('b') or list(ED.values())[0]
KX=111320*math.cos(math.radians(39.2850))*1.0011;KZ=111030
no=lambda s:re.sub(r'[^a-z0-9 ]',' ',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode())
VAC=set('bar restaurante restaurant cafeteria cafe peluqueria perruqueria barber shop barberia de la el los les las del d l i y en s c b a farmacia clinica centre centro supermercados supermercado forn horno pastisseria pastelería estanco autoescuela tienda benifaio benifayo almussafes estetica floristeria ferreteria carniceria talleres taller sl avenida numero by agencia seguros heladeria optica panaderia joieria joiers estilista numero n'.split())
tok=lambda s:{w for w in no(s).split() if w not in VAC and len(w)>1}
TI=[('taller','automóv|Taller|neumát|motocic|segunda mano y de|alquiler de coches|bicicletas'),('gasolinera','Gasolinera'),('barberia','Barber'),('mascotas','mascotas|Tienda de animales'),('peluqueria','Peluquer'),('estetica','estética|Masajista|bienestar'),('kebab','kebab'),('pizzeria','Pizzer'),('horno','Panader|Pasteler'),('helado','Helader'),('copas','Pub|nocturno'),('bar','^Bar$|Bar rest'),('cafe','Cafeter'),('chino','chino|sushi'),('restaurante','Restaurante|bodas'),('super','Supermercado|alimentación|congelados'),('mercado','Mercado de alimentos'),('carniceria','Carnicer'),('fruteria','Fruter|Mayorista de frutas|productos agr'),('farmacia','Farmacia|medicamentos'),('ropa','ropa|Mercer|Sombrer|deportes'),('zapateria','Zapater'),('joyeria','Joyer'),('optica','Óptica|audífonos'),('ferreteria','Ferreter|construcción|pinturas'),('muebles','muebles|Colchon|armarios|import'),('movil','móviles|informática|Internet|Locutorio'),('electro','electrodom|electrónica'),('papeleria','Papeler|regalos'),('estanco','Estanco'),('flores','Florister'),('gimnasio','Gimnasio|pilates|Entrenador|deportivo'),('taller','Taller|neumáticos|motocicletas|segunda mano y de|alquiler de coches|bicicletas'),('clinica','fisio|Fisio'),('academia','Academia|formación|Escuela de m'),('perfumeria','Perfumer'),('bazar','Bazar|hogar|artículos de segunda'),('oficina','Asesor|seguros|Consultor|Diseñador'),('kiosko','Quiosco'),('herbo','Comercio')]
OV={'restaurant':'restaurante','personal_or_beauty_service':'peluqueria','food_and_beverage_store':'super','fashion_and_apparel_store':'ropa','bar':'bar','hardware_home_and_garden_store':'ferreteria','automotive_service':'taller','casual_eatery':'cafe','pharmacy_and_drug_store':'farmacia','financial_service':'oficina','bank_or_credit_union':'banco','specialty_school':'academia','dental_clinic':'dentista','shopping':'bazar','flowers_and_gifts_store':'flores','gas_station':'gasolinera','animal_or_pet_service':'mascotas','travel_service':'oficina','cafe':'cafe','real_estate_service':'oficina','sport_or_fitness_facility':'gimnasio','printing_service':'papeleria','fitness_studio':'gimnasio','gym':'gimnasio','hotel':'hotel','electronics_store':'movil','laundry_service':'tintoreria','auto_dealer':'taller'}
PAL=[('mascotas','canina'),('peluqueria','peinados'),('estetica','estetica|estètica|bellez|belleza|beautiful|beauty|bellas|mima|tattoo|maria aleixos|gema|raquel|alfonsa'),('barberia','barber'),('joyeria','joier|jaume joi'),('optica','optic'),('zapateria','sabater[ií]a'),('horno','forn |pa i dolc|pastiss'),('helado','horchater|gelater|helader'),('carniceria','carnic|iberic|marina burgos|raul reyes|pollos'),('fruteria','frut|frescor'),('estanco','estanco'),('herbo','herbo|salut'),('kebab','kebab|doner'),('pizzeria','pizz'),('chino','sushi'),('muebles','moblia|^mobil|viamar|doos|llanyflex|^mob$|styl 2'),('electro','milar'),('papeleria','paper|copist|imag '),('flores','agrojard|cultivar'),('ropa','roba|moda|lencer|mercer'),('peluqueria','peluq|perruq'),('gimnasio','hipica|dansa|danza')]
def tipog(q):
    c=q['category']
    if re.search('barber',q['title'],re.I):return 'barberia'
    if 'canina' in q['title'].lower():return 'mascotas'
    if c=='Fábrica' or c in('Mercadillo','Escuela secundaria','Tienda ecuestre','Polideportivo','Taller de maquinaria'):return None
    for t,r in TI:
        if re.search(r,c):return t
def tipoo(p):
    n=no(p[0])
    for t,r in PAL:
        if re.search(r,n) or re.search(r,p[0].lower()):return t
    return OV.get(p[1],'bazar')
P=[]
for p in D['places']:
    p=p[:8]
    if p[1]=='gas_station':
        if p[0]!='BP':continue
        if p[2]<0:p[0]='Autoil'
    if any(abs(p[2]-q[2])+abs(p[3]-q[3])<150 and no(p[0]).split()==no(q[0]).split() for q in P):continue
    P.append(p+[tipoo(p),''])
print(len(D['places']),'->',len(P))
PO=[Polygon(np.array(b[7][0][0],float).reshape(-1,2)/10).buffer(0) for b in ED];st=STRtree(PO)
usados=collections.defaultdict(list)
for p in P:usados[p[7]].append((p[2],p[3]))
def pared(x,z):
    g=Point(x,z);C=[]
    for j in st.query(g.buffer(40)):
        r=np.array(ED[j][7][0][0],float).reshape(-1,2)/10
        for i in range(len(r)):
            a,b=r[i],r[(i+1)%len(r)];L=np.hypot(*(b-a))
            if L<3.4:continue
            n=np.array([b[1]-a[1],a[0]-b[0]])/L;m=(a+b)/2
            if PO[j].contains(Point(m+n*.2)):n=-n
            s0=min(max((np.array([x,z])-a)@(b-a)/L,2),L-2) if L>4 else L/2
            for s in sorted(np.r_[s0,np.arange(2,L-1.9,1.)] if L>4 else [s0],key=lambda s:abs(s-s0))[:12]:
                q=a+(b-a)/L*s
                if any(math.hypot(q[0]-u,q[1]-v)<4.6 for u,v in usados[j]):continue
                f=q+n*2.4;f2=q+n*5
                if any(PO[k].contains(Point(f)) or PO[k].contains(Point(f2)) for k in st.query(Point(f).buffer(4))):continue
                C.append((np.hypot(q[0]-x,q[1]-z),q,n,L,int(j)));break
    if C:
        d,q,n,L,j=min(C,key=lambda c:c[0]);return [round(q[0],2),round(q[1],2),round(n[0],3),round(n[1],3),round(min(4.2,L-.4),1),j]
nu=un=0
for p in P:
    if p[0]=='Autoil':p[2:8]=pared(-409,-347)
    if p[0]=='Mercadona':p[6]=4.2
IG=[-13.6,-30.0,.868,.497,4.0,int(min(range(len(PO)),key=lambda i:PO[i].distance(Point(-22,-36))))]
P.append(['Església de Sant Pere Apòstol','iglesia',*IG,'iglesia','Plaça Major, 17'])
for q in sorted(G,key=lambda q:-(q['rating_count'] or 0)):
    t=tipog(q);x=(q['longitude']+.4272)*KX;z=-(q['latitude']-39.285)*KZ
    if not t or abs(x)>1780 or abs(z)>1980:continue
    n=re.split(r'(?i) \| | - |\(|/|: | calle |, avd',q['title'])[0].strip(' .}');n=re.sub(r"(?i),? (s\.?l\.?|c\. ?b\.|s\.l\.)\b\.?",'',n).strip(' ,.');dr=q['address'].split(', 46450')[0]
    if re.match(r'\d|46450|mercat',dr):dr=''
    if n.isupper() and len(n)>5:n=n.title()
    n=re.sub(r'\bBenifai[oó]$','',n,flags=re.I).strip(' ,') or n
    if len(n)<2 or 'Mercado Municipal' in n and 0:continue
    if n=='Sport Club':continue
    b=None;T=tok(q['title'])
    for p in P:
        d=math.hypot(p[2]-x,p[3]-z)
        if d>(520 if no(p[0]).strip()==no(n).strip() else 130):continue
        U=tok(p[0]);s=len(T&U)/max(1,min(len(T),len(U))) if T and U else (difflib.SequenceMatcher(None,no(p[0]),no(q['title'])).ratio() if d<40 else 0)
        s=max(s,difflib.SequenceMatcher(None,no(p[0]),no(q['title'])).ratio()-.05)
        if 'HERBO' in q['title'] and 'Mercat' in p[0]:s=0
        if t=='gasolinera' and p[8]=='gasolinera' or t=='mercado' and 'Mercat' in p[0]:s=1
        if no(p[0]).strip()==no(n).strip():s=1.5
        if s>(.62 if T&U or d<25 else .74) and (b is None or s-d/400>b[0]):b=(s-d/400,p)
    if b:
        p=b[1];un+=1
        if not p[9]:p[8]=t if p[0]!='Marí Sela' else 'ropa';p[9]=dr
        continue
    w=pared(x,z)
    if not w:print('sin pared',n,round(x),round(z));continue
    usados[w[5]].append((w[0],w[1]));P.append([n[:34],'google',*w,t,dr]);nu+=1
print('unidos',un,'nuevos',nu,'total',len(P));print(collections.Counter(p[8] for p in P))
D['places']=P;json.dump(D,open(sys.argv[2],'w'),separators=(',',':'),ensure_ascii=False)
for p in P:print(p[0],p[8],end='; ')
