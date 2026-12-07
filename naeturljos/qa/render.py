# Teiknar arineldinn og ljósið með sömu shader-skrám og appið (Mesa, án skjás) til að skoða útlitið.
import math, sys, numpy as np, moderngl
from PIL import Image
S = "naeturljos/assets/shaders/"
def conv(src, frag):
    s = src.replace("precision mediump float;", "").replace("texture2D", "texture")
    if frag:
        return "#version 330\nout vec4 fragColor;\n" + s.replace("varying", "in").replace("gl_FragColor", "fragColor")
    return "#version 330\n" + s.replace("attribute", "in").replace("varying", "out")
ctx = moderngl.create_standalone_context(backend="egl", require=330)
W, H = 1280, 720
fbo = ctx.simple_framebuffer((W, H)); fbo.use()
vbo = ctx.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], "f4").tobytes())
rng = np.random.default_rng(7)
tex = ctx.texture((256, 256), 1, rng.integers(0, 256, (256, 256), dtype=np.uint8).tobytes())
tex.repeat_x = tex.repeat_y = True; tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
def prog(frag):
    return ctx.program(vertex_shader=conv(open(S + "quad.vert").read(), False), fragment_shader=conv(open(S + frag).read(), True))
def setu(p, name, *v):
    if name in p: p[name].value = v if len(v) > 1 else v[0]
wrap = lambda v: v - math.floor(v)
ph = lambda v: v % (2 * math.pi)
fire = prog("fire.frag"); light = prog("light.frag")
shots = []
for t in (4.0, 4.4, 37.0, 1800.0):
    p = fire; tex.use(0); setu(p, "uN", 0); setu(p, "uRes", float(W), float(H))
    setu(p, "uOff", wrap(t*0.80*0.0136), wrap(t*0.95*0.02805), wrap(t*1.10*0.0595), wrap(t*1.30*0.1275))
    setu(p, "uW", wrap(t*0.013), wrap(t*0.006), wrap(t*0.0035), wrap(t*0.004))
    setu(p, "uFl", 0.9, ph(t*2.0), 0.0, 0.0)
    setu(p, "uPh", ph(t*1.7), ph(t*1.7+2), ph(t*1.7+4))
    setu(p, "uBright", 1.0)
    setu(p, "uDrift", 0.045*math.sin(2*math.pi*(t%617)/617), 0.018*math.sin(2*math.pi*(t%877)/877))
    ctx.vertex_array(p, [(vbo, "2f", "aPos")]).render(moderngl.TRIANGLE_STRIP)
    shots.append(Image.frombytes("RGB", (W, H), fbo.read(components=3)).transpose(Image.FLIP_TOP_BOTTOM))
for col in ((1.0,0.81,0.63),(1.0,0.58,0.18),(1.0,0.19,0.06),(1.0,0.36,0.52),(0.62,0.30,1.0),(0.22,0.42,1.0),(0.10,0.85,0.72),(0.35,0.95,0.35)):
    p = light; setu(p, "uRes", float(W), float(H)); setu(p, "uCol", *col); setu(p, "uBright", 0.35)
    ctx.vertex_array(p, [(vbo, "2f", "aPos")]).render(moderngl.TRIANGLE_STRIP)
    shots.append(Image.frombytes("RGB", (W, H), fbo.read(components=3)).transpose(Image.FLIP_TOP_BOTTOM))
sheet = Image.new("RGB", (W, H * 2))
for i, im in enumerate(shots[:4]): sheet.paste(im.resize((W//2, H//2)), ((i % 2) * W//2, (i // 2) * H//2))
for i, im in enumerate(shots[4:]): sheet.paste(im.resize((W//4, H//4)), ((i % 4) * W//4, H + (i // 4) * H//4))
sheet.save(sys.argv[1])
print("ok", len(shots))
