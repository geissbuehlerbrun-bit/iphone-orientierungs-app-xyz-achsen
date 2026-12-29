import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
# Schatten des Aufnahmetags abmildern: grossflaechige Helligkeit teilweise ausgleichen
a=np.asarray(Image.open(sys.argv[1])).astype('float32')/255;L=a@np.array([.3,.55,.15],'float32')
q=L[::4,::4];b=np.minimum(nd.gaussian_filter(q,5),nd.gaussian_filter(q,16)*1.25);g=np.clip(.37/(b+.03),.85,2.7)**.62;g=nd.zoom(g,4,order=1)
dark=np.clip((.24-L)/.24,0,1)[...,None]  # Schattenblau zuruecknehmen
a=a*g[...,None];a=a*(1-dark*np.array([-.04,0,.16],'float32'))
Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(sys.argv[2],quality=80)
