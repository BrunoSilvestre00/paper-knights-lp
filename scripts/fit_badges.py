"""Fit each realm badge over the black outline of its slot, measured on the card art.

Usage: python scripts/fit_badges.py   (run after prepare_assets.py; rewrites "badge" in game-data.js)
"""
import json,re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.optimize import minimize

ROOT=Path(__file__).resolve().parents[1]
W,H=1500,1152  # the game's 375x288 card, 4x
WEIGHT=6       # leaving black visible is worse than covering a little of the cream rim
MIN_GROW={'macucos_farm':1.04}  # its outline is ragged

def slot(card,rect):
    """Slot interior plus its black outline."""
    lum=np.asarray(card.convert('L')).astype(float)
    x,y,w,h=rect; cx,cy=int((x+w/2)*W),int((y+h/2)*H)
    labels,_=nd.label(lum>105)
    inner=nd.binary_fill_holes(labels==labels[cy,cx])
    near=nd.binary_dilation(inner,iterations=16)
    dark=near&(lum<120)
    ring,_=nd.label(dark|inner)
    return nd.binary_fill_holes(ring==ring[cy,cx]),inner

def fit(id,rect):
    card=Image.open(ROOT/f'assets/realms/{id}.webp').convert('RGBA').resize((W,H),Image.Resampling.LANCZOS)
    target,inner=slot(card,rect)
    alpha=np.asarray(Image.open(ROOT/f'assets/badges/{id}.webp').convert('RGBA').getchannel('A')).astype(float)/255
    bh,bw=alpha.shape; ys,xs=np.where(target); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    pad=40; gy,gx=np.mgrid[y0-pad:y1+pad:2,x0-pad:x1+pad:2]; goal=target[y0-pad:y1+pad:2,x0-pad:x1+pad:2]
    def cost(p):
        px,py,pw,ph=p
        cover=nd.map_coordinates(alpha,[(gy-py)/ph*bh,(gx-px)/pw*bw],order=1)
        return WEIGHT*((1-cover)*goal).sum()+(cover*~goal).sum()
    start=[x0-3,y0-3,x1-x0+6,y1-y0+6]
    simplex=[start]+[[v+(8 if i==j else 0) for j,v in enumerate(start)] for i in range(4)]
    best=minimize(cost,start,method='Nelder-Mead',options={'initial_simplex':simplex,'xatol':.1,'fatol':1})
    px,py,pw,ph=map(float,best.x)
    # General adjustment: grow from the center until no black is left around the frame.
    solid=lambda q:nd.map_coordinates(alpha,[(gy-q[1])/q[3]*bh,(gx-q[0])/q[2]*bw],order=1)>.6
    for grow in np.arange(MIN_GROW.get(id,1.02),1.0701,.005):
        box=[px-pw*(grow-1)/2,py-ph*(grow-1)/2,pw*grow,ph*grow]
        left=int((goal&~solid(box)).sum())
        if left<=12: break
    return [round(float(v),4) for v in (box[0]/W,box[1]/H,box[2]/W,box[3]/H)],grow,left

if __name__=='__main__':
    path=ROOT/'game-data.js'; text=path.read_bytes().decode('utf-8')
    realms=json.loads(text.split('export const characters')[0].split('=',1)[1].strip().rstrip(';'))
    for realm in realms:
        new,grow,left=fit(realm['id'],realm['badge'])
        print(f"{realm['id']:22} {realm['badge']} -> {new} grow {grow:.3f} black left {left}")
        at=text.index(f'"id": "{realm["id"]}"')
        text=text[:at]+re.sub(r'"badge": \[[^\]]*\]','"badge": '+json.dumps(new,separators=(',',':')),text[at:],count=1)
    path.write_bytes(text.encode('utf-8'))
