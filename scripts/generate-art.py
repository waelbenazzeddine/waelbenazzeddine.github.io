"""Generate the original spherical material, static poster and cursor grain.

Requires Python 3, numpy, scipy and Pillow. No external images or network.
The web shader uses the same spherical mapping and lighting as the poster.
"""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'public' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(1081)
W,H = 1024,512
u=(np.arange(W)+.5)/W; v=1-(np.arange(H)+.5)/H
lon=(u-.5)*2*np.pi; lat=(v-.5)*np.pi
x=np.cos(lat)[:,None]*np.cos(lon)[None,:]
y=np.sin(lat)[:,None]*np.ones((1,W))
z=np.cos(lat)[:,None]*np.sin(lon)[None,:]
p=np.stack((x,y,z))
def field(freq, size=None):
    n=size or freq*2+5
    cube=rng.random((n,n,n)).astype(np.float32)
    return map_coordinates(cube,(p+1)*freq+2,order=1,mode='wrap')
def norm(arr):
    lo,hi=np.percentile(arr,[2,98])
    return np.clip((arr-lo)/max(hi-lo,1e-6),0,1)

terrain=.53*field(4)+.27*field(11)+.13*field(25)+.07*field(52)
# Irregular low-frequency basins and subtle raised rims, spherical and seamless.
for i in range(35):
    direction=rng.normal(size=3); direction/=np.linalg.norm(direction)
    radius=rng.uniform(.035,.18)
    distance=np.sqrt(np.maximum(0,2-2*np.einsum('i,ihw->hw',direction,p)))
    terrain+=rng.uniform(.025,.073)*np.exp(-((distance-radius)/(radius*.29))**2)
    terrain-=rng.uniform(.035,.095)*np.exp(-(distance/(radius*.68))**2)
terrain=norm(terrain)
fine=norm(.56*field(66)+.28*field(115)+.16*field(164))
# Dense grain at the surface; the random fine points do not track the screen.
speck=norm(.58*field(156)+.23*field(76)+.19*rng.random((H,W)))
surface=np.stack((terrain,fine,speck),axis=-1)
surface_img=Image.fromarray(np.uint8(surface*255),'RGB')
surface_img.save(OUT/'lunar-surface.webp',quality=74,method=6)

# Poster from orthographic ray / sphere intersection, identical initial angles.
size=720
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
tex=np.stack([map_coordinates(surface[:,:,k],np.stack((sv,su)),order=1,mode='grid-wrap') for k in range(3)])
light=np.array([-.96,.28,-.04]);light/=np.linalg.norm(light)
inc=np.einsum('i,ihw->hw',light,n)
illum=np.maximum(inc,0)**.72
tt=np.clip(.27+(tex[0]-.5)*.24+tex[1]*.72,0,1)
a=np.clip((tex[2]+illum*.17-.35)/.33,0,1);a=a*a*(3-2*a)
brightness=.035+.016*np.maximum(n[2],0)+.028*tex[0]+illum*(.14+.66*tt)*(.38+.76*a)
brightness+=np.maximum(inc,0)**1.7*.07
brightness+=(1-np.maximum(n[2],0))**7*(.015+.075*np.maximum(inc,0))
base=np.array([.87,.91,.98]);bright=np.array([1.,.987,.958])
tint=base[:,None,None]+(bright-base)[:,None,None]*illum*.54
aa=1.6/size;k=np.clip((r-(1-aa))/(2*aa),0,1);alpha=1-k*k*(3-2*k)
rgba=np.concatenate((np.moveaxis(np.clip(tint*brightness,0,1),0,-1),alpha[...,None]),axis=-1)
Image.fromarray(np.uint8(rgba*255),'RGBA').save(OUT/'lunar-poster.webp',quality=87,method=6)

# Small monochrome, directionally correlated microtexture, revealed by a soft mask.
S=300
noise=rng.random((S,S))
coarse=gaussian_filter(noise,3)
finegrain=gaussian_filter(noise,(.45,1.1))
lines=norm(finegrain-coarse)
points=np.maximum(0,(lines-.48)*1.5)
arr=np.uint8(np.clip(points*155+11,0,255))
Image.fromarray(arr,'L').convert('RGB').save(OUT/'cursor-grain.webp',quality=82,method=6)
# Local favicon, derived from the same analytic geometry (not an external logo).
poster=Image.open(OUT/'lunar-poster.webp').convert('RGBA')
poster.resize((64,64),Image.Resampling.LANCZOS).save(OUT/'favicon.png')
