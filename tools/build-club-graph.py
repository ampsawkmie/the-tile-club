"""Build the club lexicon's KWG (DAWG and GADDAG), without external word lists."""
import pathlib, re, struct
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'words.js').read_text()
words=set(re.search(r'new Set\("([A-Z ]+)"',raw).group(1).split())
exclusions=re.search(r"const excluded='([A-Z ]+)'",(root/'rules.js').read_text()).group(1).split()
words=sorted(words-set(exclusions))
assert all(re.fullmatch('[A-Z]{2,15}',w) for w in words)
words=[bytes(ord(c)-64 for c in w) for w in words]
states=[];intern={}
def state(final,children):
    key=(final,tuple(children))
    i=intern.get(key)
    if i is None:
        i=len(states); intern[key]=i;states.append(key)
    return i
def make(seq):
    old=b'';stack=[[False,[]]]
    def finish(n):
        for k in range(len(old),n,-1):
            f,ch=stack.pop();idx=state(f,ch);stack[-1][1].append((old[k-1],idx))
    for w in seq:
        p=0
        while p<min(len(old),len(w)) and old[p]==w[p]: p+=1
        finish(p)
        stack.extend([False,[]] for i in range(p,len(w)))
        stack[-1][0]=True;old=w
    finish(0);return state(*stack[0])
dawg=make(words)
gads=set()
for w in words:
    gads.add(w[::-1])
    for i in range(1,len(w)): gads.add(w[:i][::-1]+b'\0'+w[i:])
gad=make(sorted(gads)); del gads
nodes=[0,0];loc={}
for i,(_,ch) in enumerate(states):
    if not ch:loc[i]=0;continue
    loc[i]=len(nodes)
    for j,(tile,child) in enumerate(ch):
        nodes.append((tile<<24)|(states[child][0]<<23)|((j==len(ch)-1)<<22)|loc[child])
nodes[0]=0x400000|loc[dawg];nodes[1]=0x400000|loc[gad]
assert len(nodes)<0x400000
out=root/'engine/club.kwg'
out.write_bytes(struct.pack('<%dI'%len(nodes),*nodes))
print(f'{len(words)} words, {len(nodes)} graph nodes, {out.stat().st_size} bytes')
