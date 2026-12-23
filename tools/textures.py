"""Материалы Aldenur Yard: бесшовные цвет + (нормаль XY в RG, шероховатость в B). Всё рассчитано, без сторонних фото."""
import numpy as np, cv2, json, os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tex',''); meta={}
def noise(n,beta,seed,ax=1,ay=1):            # бесшовный фрактальный шум, растянутый по осям
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((n,n)).astype(np.float32))
    fx=np.fft.fftfreq(n)*n*ax; fy=(np.fft.fftfreq(n)*n*ay)[:,None]; k=np.sqrt(fx**2+fy**2); k[0,0]=1
    a=np.real(np.fft.ifft2(f/k**beta)); a=(a-a.mean())/a.std(); return a.astype(np.float32)
def blur(a,s): return cv2.GaussianBlur(np.pad(a,32,mode='wrap'),(0,0),s)[32:-32,32:-32]
def save(name,col,h,rough,size,bump,q=86):
    """col: линейный RGB вокруг 1; h: высота в метрах; size: метры на плитку"""
    n=h.shape[0]; px=(size[0]/n,size[1]/n)
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px[0])*bump; dy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px[1])*bump
    # строка 0 картинки вверху, v растёт вверх: знак по y меняется
    l=np.sqrt(dx*dx+dy*dy+1); N=np.stack([-dx/l,dy/l],-1)
    col=np.clip(col,0,None); g=np.percentile(col,99.7); c=np.clip(col/g,0,1); mean=c.mean((0,1)); 
    s=np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
    cv2.imwrite(OUT+name+'_c.webp',(s[...,::-1]*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
    nr=np.stack([np.clip(rough,0,1),N[...,1]*.5+.5,N[...,0]*.5+.5],-1)
    cv2.imwrite(OUT+name+'_n.webp',(nr*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,90])
    meta[name]={'s':size,'g':[round(float(1/m),3) for m in mean]}
def rgb(l,tint=None,t=None):
    c=np.repeat(l[...,None],3,-1)
    if tint is not None: c=c*(1+t[...,None]*np.array(tint,np.float32))
    return c
def cells(n,cols,rows,off,jx,jy,size,seed,round_=0):
    """Кладка: id элемента, расстояние до шва (м), локальные координаты"""
    y,x=np.mgrid[0:n,0:n].astype(np.float32); u=x/n*cols; v=y/n*rows; r=np.floor(v).astype(int)
    u=(u+off*(r%2)) if np.isscalar(off) else u+off[r%rows]; c=np.floor(u).astype(int)%cols; fu,fv=u-np.floor(u),v-np.floor(v)
    w,h=size[0]/cols,size[1]/rows; ex=np.minimum(fu,1-fu)*w-jx/2; ey=np.minimum(fv,1-fv)*h-jy/2
    rnd=np.random.default_rng(seed); return r*cols+c,ex,ey,fu,fv,lambda:rnd.random(rows*cols).astype(np.float32)[r*cols+c]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
N=1024
# длинный кирпич 50x6.5 см с утопленным швом
S=(2.0,1.95); i,ex,ey,fu,fv,R=cells(N,4,30,.5,.011,.011,S,1); wob=noise(N,1.1,2)*.0009; d=np.minimum(ex,ey)+wob; m=ss(-.001,.0035,d)
fine=noise(N,.7,3); mid=noise(N,1.5,4); a,b,c=R(),R(),R(); pits=ss(1.7,2.6,noise(N,.45,5))
face=.82+.36*(a-.5)+(c>.86)*-.22+.07*mid+.06*fine-.3*pits; streak=noise(N,1.2,6,1,5)*.05
col=rgb(face+streak,(.16,.0,-.16),(b-.5))*m[...,None]+(1-m[...,None])*rgb(.74+.07*fine,(.02,0,-.02),np.ones_like(m))
save('brick',col,m*.007+(a-.5)*.002*m+fine*.00025*m+mid*.0004-pits*.0012*m,.60+.10*fine*.5-.0*m+(1-m)*.2,S,1.25)
# глазурованная плитка 10x30 см: разлив цвета, волна, блеск
S=(2.0,2.1); i,ex,ey,fu,fv,R=cells(N,20,7,0.,.005,.005,S,11); d=np.minimum(ex,ey); m=ss(-.0005,.0015,d); edge=ss(0,.014,d); a,b,c=R(),R(),R(); w=noise(N,1.9,12)
cr=noise(N,1.3,13); g=.80+.42*(a-.5)+.13*w+.05*cr-.22*(1-edge)
col=rgb(g,(-.22,.03,.16),(b-.5)*1.3+.25*w*.3)*m[...,None]+(1-m[...,None])*.62
save('tile',col,m*edge**.5*.004+w*.0011*m+(a-.5)*(fu-.5)*.006*m+(b-.5)*(fv-.5)*.006*m,np.where(m>.5,.20+.10*c+.05*np.abs(cr),.85),S,1.1)
def planks(name,cols,rows,S,joint,seed,dark,tone):
    off=np.random.default_rng(seed).random(rows).astype(np.float32); i,ex,ey,fu,fv,R=cells(N,cols,rows,off,joint,joint,S,seed); d=np.minimum(ex,ey); m=ss(-.0008,.002,d); a,b,c=R(),R(),R()
    y,x=np.mgrid[0:N,0:N]; sh=(a*N).astype(int); sy=(b*N).astype(int)          # у каждой доски свой кусок текстуры
    G=noise(N,1.25,seed+1,9,.55); F=noise(N,.6,seed+2,26,1); K=noise(N,2.0,seed+3,3,1); pick=lambda q:q[(y+sy)%N,(x+sh)%N]
    g,f,k=pick(G),pick(F),pick(K); rings=np.sin((k*2.1+g*.35)*5+a*20)*.5
    t=.8+tone*(c-.5)+.055*g+.05*f+.07*rings; pore=ss(1.2,2.2,f)*.14
    col=rgb(t-pore,(.10,.0,-.14),(b-.5)-.25*rings)*m[...,None]+(1-m[...,None])*dark
    save(name,col,m*.0035+f*.00022*m+g*.0003*m-pore*.0012,.50+.05*f+.08*rings*.5+(1-m)*.3,S,1.1)
planks('parquet',2,12,(2.4,2.16),.0022,21,.3,.42); planks('deck',1,14,(2.8,2.03),.007,31,.12,.30)
# каменные плиты 1.2x0.6: гранит, следы воды
S=(2.4,2.4); i,ex,ey,fu,fv,R=cells(N,2,4,.5,.008,.008,S,41); d=np.minimum(ex,ey)+noise(N,1,42)*.0006; m=ss(-.001,.004,d); a,b=R(),R()
sp=noise(N,.15,43); sp2=noise(N,.5,44); st=noise(N,1.9,45)
g=.82+.16*(a-.5)+.075*sp2+.10*ss(1.2,2,sp)-.17*ss(1.3,2.2,-sp)+.05*st
save('stone',rgb(g,(.05,0,-.06),(b-.5)+.3*st*.3)*m[...,None]+(1-m[...,None])*.38,m*.006+sp2*.00035*m+(a-.5)*.002*m,.70+.06*sp2-.08*ss(.5,1.5,st)+(1-m)*.2,S,1.0)
# асфальт
S=(2.,2.); ag=noise(N,.35,51); ag2=noise(N,.8,52); st=noise(N,2.,53); stone=ss(.7,1.6,ag)
g=.72+.30*stone*(.6+.4*np.sign(ag2))+.09*ag2+.10*st; cr=np.abs(noise(N,1.7,54)); crack=(1-ss(0,.012,cr))*ss(.4,1.2,noise(N,2.2,55))
save('asphalt',rgb(g-.35*crack),stone*.0022+ag2*.0006-crack*.003,.86-.18*stone-.05*st,S,.9)
# бетон со следами опалубки
S=(4.,4.); i,ex,ey,fu,fv,R=cells(N,2,4,0.,.006,.006,S,61); m=ss(-.001,.004,np.minimum(ex,ey)); a=R(); st=noise(N,1.8,62); dr=noise(N,1.4,63,1,7); fine=noise(N,.6,64); pit=ss(2.1,3,noise(N,.7,65))
hx=np.minimum(np.abs(fu-.12),np.abs(fu-.88))*2; hy=np.minimum(np.abs(fv-.2),np.abs(fv-.8))*1; hole=1-ss(.013,.02,np.hypot(hx,hy))
save('concrete',rgb(.86+.09*(a-.5)+.055*st+.045*dr+.02*fine-.18*pit-.35*hole,(.03,0,-.03),st*.4)*(.8+.2*m[...,None]),m*.003+fine*.0002+st*.0006-pit*.003-hole*.008,.78+.05*st-.04*fine,S,1.1)
# штукатурка, ткань, кровля
n=512
S=(1.,1.); f=noise(n,.9,71); k=noise(n,1.8,72); save('plaster',rgb(.93+.012*f+.018*k),f*.0006+k*.0006,.88+.02*f,S,1.0)
y,x=np.mgrid[0:n,0:n]; S=(.5,.5); q=64; wa=np.sin(x/n*2*np.pi*q),np.sin(y/n*2*np.pi*q); chk=((x*q*2//n+y*q*2//n)%2); H=np.where(chk,np.abs(wa[0]),np.abs(wa[1])); f=noise(n,.8,73)
save('fabric',rgb(.72+.22*H+.06*f+.05*noise(n,1.2,74,1,8)),H*.0009+f*.0002,.95-.05*H,S,.9)
S=(2.,2.); rg=np.random.default_rng(81); p=rg.random((5200,2))*N; lab=np.zeros((N,N),np.float32); hh=np.zeros((N,N),np.float32)
for j,(px,py) in enumerate(p):
    r=int(rg.integers(5,12)); v=float(rg.random()); t=np.arange(-r,r+1); X,Y=np.meshgrid(t,t); e=1-(X**2+(Y*(.8+.5*v))**2)/r**2; ix=((int(py)+t)%N)[:,None],((int(px)+t)%N)[None,:]
    z=np.sqrt(np.clip(e,0,1))*r*.0018; o=hh[ix]; k=z>o; hh[ix]=np.where(k,z,o); lab[ix]=np.where(k,v,lab[ix])
save('gravel',rgb(.55+.6*lab*ss(.001,.012,hh)+.1*noise(N,.4,82),(.08,0,-.08),lab-.5),hh,.9-.1*lab,S,.55)
# крупный мрамор 60x60 для ванных
S=(2.4,2.4); i,ex,ey,fu,fv,R=cells(N,4,4,0.,.003,.003,S,91); m=ss(-.0005,.0015,np.minimum(ex,ey)); a,b=R(),R(); y,x=np.mgrid[0:N,0:N]; P=lambda q:q[(y+(a*N).astype(int))%N,(x+(b*N).astype(int))%N]
v=P(np.abs(noise(N,1.75,92))); v2=P(np.abs(noise(N,1.5,93))); cl_=P(noise(N,2,94)); g=.95+.03*cl_-.38*np.exp(-v*26)*ss(-.5,1,cl_)-.14*np.exp(-v2*30)
save('marble',rgb(g,(-.03,0,.03),cl_*.6)*m[...,None]+(1-m[...,None])*.6,m*.002,.22+.05*np.abs(cl_)+(1-m)*.5,S,1.)
# трава: тысячи травинок, верхние светлее
S=(2.,2.); C=np.zeros((N,N,3),np.float32)+np.array([.16,.24,.08],np.float32); hh=np.zeros((N,N),np.float32); P=192; C=np.pad(C,((P,P),(P,P),(0,0)),mode='wrap').copy(); hh=np.pad(hh,P,mode='wrap').copy()
for j in range(26000):
    t=j/26000; px,py=rg.random(2)*N; an=rg.random()*6.283; L=rg.uniform(14,34); cu=rg.uniform(-.5,.5); s=rg.uniform(.75,1.2)*(.35+.75*t); y_=rg.random()<.07; c=(np.array([.62,.60,.26]) if y_ else np.array([.36+.12*rg.random(),.56,.17]))*s
    pts=np.array([[px+np.cos(an+cu*k)*L*k,py+np.sin(an+cu*k)*L*k] for k in(0,.5,1)])
    for ox in(-N,0,N):
        for oy in(-N,0,N):
            q=pts+[ox+P,oy+P]
            if q[:,0].min()>N+P+40 or q[:,0].max()<P-40 or q[:,1].min()>N+P+40 or q[:,1].max()<P-40: continue
            cv2.polylines(C,[(q*16).astype(np.int32)],False,c.tolist(),2,cv2.LINE_AA,4); cv2.polylines(hh,[(q*16).astype(np.int32)],False,float(.004+.018*t),2,cv2.LINE_AA,4)
C=C[P:-P,P:-P];hh=hh[P:-P,P:-P]; pat=noise(N,2.1,99); C=C*(1+.10*pat[...,None]); L_=C.mean(); save('grass',C/np.array([.36,.50,.17],np.float32)*.8,blur(hh,.8),np.full((N,N),.9),S,.45)
# фасады соседних домов
S=(12.8,12.8); i,ex,ey,fu,fv,R=cells(N,4,4,0.,0,0,S,101); a,b=R(),R(); win=ss(.0,.004,np.minimum(fu-.24,.76-fu))*ss(0,.004,np.minimum(fv-.2,.72-fv)); fr=win*(1-ss(.012,.018,np.minimum(np.minimum(fu-.24,.76-fu),np.minimum(fv-.2,.72-fv))))+win*(1-ss(.006,.010,np.abs(fu-.5)))
fr=np.clip(fr,0,1); g=(.92+.03*noise(N,1.6,102))*(1-win)+win*(.17+.16*a+.10*fv); g=g*(1-fr)+fr*.75; belt=1-ss(.012,.02,np.abs(fv-.97)); g=g-belt*.1
save('city',rgb(g,(-.10,0,.12),win*(1-fr)),(1-win)*.12+fr*.06,np.where(win*(1-fr)>.5,.15,.85),S,.6)
# листва: веточка с листьями, альфа
n=512; ss_=4; L=np.zeros((n*2,n*2,4),np.float32)
rg=np.random.default_rng(7)
for j in range(150):
    t=j/150; r=np.sqrt(rg.random())*.78; th=rg.random()*6.283; cx,cy=n+np.cos(th)*r*n,n+np.sin(th)*r*n; an=th+rg.uniform(-1.1,1.1); l=rg.uniform(.13,.2)*n; w=l*rg.uniform(.26,.36); s=rg.uniform(.72,1.05)*(.6+.5*t); base=np.array([.17,.50,.38])*s if rg.random()<.85 else np.array([.18,.58,.52])*s
    k=np.linspace(0,1,14); pr=np.sin(np.pi*k**.8)*w; ax=np.array([np.cos(an),np.sin(an)]); pe=np.array([-ax[1],ax[0]]); mid=np.array([cx,cy])+np.outer(k*2*l-l,ax)
    a_=mid+np.outer(pr,pe); b_=(mid-np.outer(pr,pe))[::-1]
    cv2.fillPoly(L,[(np.vstack([a_,mid[::-1]])*16).astype(np.int32)],(*(base*1.12),1),cv2.LINE_AA,4); cv2.fillPoly(L,[(np.vstack([mid,b_])*16).astype(np.int32)],(*(base*.86),1),cv2.LINE_AA,4); cv2.polylines(L,[(mid*16).astype(np.int32)],False,(*(base*1.45),1),2,cv2.LINE_AA,4)
L=cv2.resize(L,(n,n),interpolation=cv2.INTER_AREA); al=L[...,3:]; c=np.where(al>.01,L[...,:3]/np.maximum(al,.01),np.array([.17,.45,.33]))
for _ in range(1): pass
c=np.where(al>.3,c,np.array([.15,.42,.31])); cv2.imwrite(OUT+'leaf.webp',(np.concatenate([np.clip(c,0,1),al],-1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
open(OUT+'../materials.js','w').write('/* Материалы: s — метры на плитку, g — нормировка яркости. Файлы лежат в tex/ */\nexport const TEX='+json.dumps(meta)+';\n')
