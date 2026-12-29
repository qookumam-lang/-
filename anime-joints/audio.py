# 風の音と、場面の切り替わりごとに鳴るやわらかい音を合成する (著作権フリーの自作音)
import numpy as np, wave, sys
sr=44100; D=24.0; n=int(sr*D); t=np.arange(n)/sr; rng=np.random.default_rng(3)
def note(f,t0,dur=3.2,amp=.22):
    x=np.zeros(n); i0=int(t0*sr); m=min(n-i0,int(dur*sr)); tt=np.arange(m)/sr
    env=np.exp(-tt*2.2)*(1-np.exp(-tt*220))
    x[i0:i0+m]=amp*env*(np.sin(2*np.pi*f*tt)+.35*np.sin(2*np.pi*2*f*tt)*np.exp(-tt*3)+.12*np.sin(2*np.pi*4*f*tt)*np.exp(-tt*6)); return x
P=[261.63,293.66,329.63,392.0,440.0,523.25,587.33,659.25]
mix=np.zeros(n)
chords=[[0,2,3],[1,3,5],[0,3,4],[2,4,6],[1,3,5],[0,2,5]]
for i,ch in enumerate(chords):
    for k,p in enumerate(ch): mix+=note(P[p],i*4+.05+k*.22)
    for k,p in enumerate([ch[2],ch[1],ch[0],ch[1]]): mix+=note(P[p]*2,i*4+1.6+k*.5,1.8,.07)
pad=sum(np.sin(2*np.pi*f*t+ph) for f,ph in [(130.81,0),(196.0,1),(261.63,2)])*.035*(1+.3*np.sin(2*np.pi*.11*t))
w=rng.standard_normal(n); W=np.fft.rfft(w); fr=np.fft.rfftfreq(n,1/sr); W*=1/(1+(fr/420)**2)*(fr>60); w=np.fft.irfft(W,n); w/=np.abs(w).max()
wind=w*.10*(.6+.4*np.sin(2*np.pi*.07*t+1)*np.sin(2*np.pi*.031*t))
mix+=pad+wind
fade=np.minimum(1,t/.6)*np.minimum(1,(D-t)/1.2); mix*=fade; mix=mix/np.abs(mix).max()*.7
st=np.stack([mix,np.roll(mix,180)*.96],1)
with wave.open(sys.argv[1],'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(sr); f.writeframes((st*32767).astype('<i2').tobytes())
