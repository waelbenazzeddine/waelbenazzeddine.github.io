"""Generate the original lunar labyrinth material and matching static poster.

Requires NumPy, SciPy and Pillow. No source artwork is copied. A periodic,
narrow-band pattern grows by alternating spectral selection and local saturation.
The lighting translates its phase into stippled shadows and labyrinthine highlights.
"""
from pathlib import Path
import numpy as np
from scipy import fft
from scipy.ndimage import map_coordinates
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(1081)
W,H = 2048,1024
# A periodic band of spatial frequencies creates an organic maze, with
# alternating saturation and filtering regularising the local stripe spacing.
kx=fft.rfftfreq(W)[None,:]
ky=fft.fftfreq(H)[:,None]
kr=np.hypot(kx,ky)
band=np.exp(-.5*((kr-.128)/.031)**2).astype(np.float32)
a=rng.standard_normal((H,W),dtype=np.float32)
for i in range(12):
    a=fft.irfft2(fft.rfft2(a)*band,s=(H,W))
    a/=max(a.std(),1e-6)
    if i<11:
        a=np.tanh(a*1.15)
# Percentiles preserve a useful continuous threshold from dots to connected lines.
quantiles=np.quantile(a,np.linspace(0,1,1025))
phase=np.interp(a,quantiles,np.linspace(0,1,1025)).astype(np.float32)
surface=np.repeat(phase[:,:,None],3,axis=2)
Image.fromarray(np.uint8(surface*255),'RGB').save(OUT/'lunar-surface.webp',quality=90,method=6)

def smooth(lo,hi,x):
    t=np.clip((x-lo)/(hi-lo),0,1)
    return t*t*(3-2*t)

size=900
coords=(np.arange(size)+.5)/size*2-1
qx,qy=np.meshgrid(coords,-coords)
qx/=.82;qy/=.82
r=np.hypot(qx,qy)
nz=np.sqrt(np.maximum(0,1-r*r))
n=np.stack((qx,qy,nz));n/=np.maximum(np.linalg.norm(n,axis=0),1e-9)
yaw,pitch=.35,-.12
cy,sy=np.cos(yaw),np.sin(yaw);cp,sp=np.cos(pitch),np.sin(pitch)
RY=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
RX=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])
t=np.einsum('ij,jhw->ihw',RY@RX,n)
su=(np.arctan2(t[2],t[0])/(2*np.pi)+.5)*W-.5
sv=(.5-np.arcsin(np.clip(t[1],-1,1))/np.pi)*H-.5
tex=map_coordinates(phase,np.stack((sv,su)),order=1,mode='grid-wrap')
light=np.array([-.83,.48,-.28]);light/=np.linalg.norm(light)
inc=np.einsum('i,ihw->hw',light,n)
illum=np.maximum(inc,0)**.68
cut=.94-.68*illum
mark=smooth(cut-.08,cut+.08,tex)
base=.026+.028*illum
contrast=.104+.67*illum**.55
brightness=base+mark*contrast
tint=np.array([.92,.94,.98])[:,None,None]
aa=1.6/size;alpha=1-smooth(1-aa,1+aa,r)
rgba=np.concatenate((np.moveaxis(np.clip(tint*brightness,0,1),0,-1),alpha[...,None]),axis=-1)
poster=Image.fromarray(np.uint8(rgba*255),'RGBA')
poster.save(OUT/'lunar-poster.webp',quality=93,method=6)
poster.resize((64,64),Image.Resampling.LANCZOS).save(OUT/'favicon.png')
