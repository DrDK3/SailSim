// Gull Britannia: (vitrine) a small path tracer for the shop windows' displays. It draws one display as light leaves it:
// the street's sky comes in at the glass and nowhere else, so what stands at the front is bright, its far side is dark and
// it throws a shadow on what is behind it. tools/vitrine/make.py builds it with g++ and feeds it; nothing here ships.
//   trace <scene.bin> <out.bin> <width> <height> <samples>
// The look is oblique: straight in at the glass, falling K metres for each metre of depth, so a thing at depth z and height
// y is drawn at y + K z (src/render/fabric/goods.ts GOODS_FALL, which must be the same).
// out.bin: width x height x (r, g, b, depth) as floats, the bottom row first. 1.0 is a white wall on the street in shade.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
using std::max;
using std::min;
struct V {
  float x = 0, y = 0, z = 0;
};
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static V norm(V a) { return a * (1.f / std::sqrt(max(dot(a, a), 1e-20f))); }
static float ax(V a, int k) { return k == 0 ? a.x : k == 1 ? a.y : a.z; }

struct Tri {
  V p[3], n[3];
  float uv[6];
  int32_t mat;
};
// kind 0 painted or bare, 1 metal, 2 thin glass, 3 lamp
struct Mat {
  float col[3];
  float gloss, rough, bump, bumpScale, mottle, mottleScale;
  int32_t kind, tex;
};
struct Tex {
  int32_t w, h;
  std::vector<uint8_t> px;
};
struct Node {
  float lo[3], hi[3];
  int32_t left, count;  // count > 0: a leaf from `left`
};
static std::vector<Tri> T;
static std::vector<Mat> M;
static std::vector<Tex> X;
static std::vector<Node> N;
static V LAMP;  // the lamps behind the window's head: a strip 5 cm deep (props.py room)
static float WIDE, HIGH, DEEP, FALL, SEEN;

struct Rng {
  uint64_t s;
  float operator()() {
    s = s * 6364136223846793005ull + 1442695040888963407ull;
    uint32_t x = uint32_t(((s >> 18) ^ s) >> 27), r = uint32_t(s >> 59);
    return float(((x >> r) | (x << ((-r) & 31))) >> 8) * (1.f / 16777216.f);
  }
};

static void bounds(Node& n, int a, int b) {
  for (int k = 0; k < 3; k++) n.lo[k] = 1e9f, n.hi[k] = -1e9f;
  for (int i = a; i < b; i++)
    for (auto& p : T[i].p)
      for (int k = 0; k < 3; k++) n.lo[k] = min(n.lo[k], ax(p, k)), n.hi[k] = max(n.hi[k], ax(p, k));
}
static void build(int at, int a, int b) {
  bounds(N[at], a, b);
  N[at].left = a, N[at].count = b - a;
  if (b - a <= 4) return;
  float best = 1e30f;
  int bk = -1, bs = 0;
  float cl[3] = {1e9f, 1e9f, 1e9f}, ch[3] = {-1e9f, -1e9f, -1e9f};
  auto mid = [](const Tri& t, int k) { return (ax(t.p[0], k) + ax(t.p[1], k) + ax(t.p[2], k)) / 3; };
  for (int i = a; i < b; i++)
    for (int k = 0; k < 3; k++) cl[k] = min(cl[k], mid(T[i], k)), ch[k] = max(ch[k], mid(T[i], k));
  const int B = 16;
  for (int k = 0; k < 3; k++) {
    if (ch[k] - cl[k] < 1e-6f) continue;
    struct Bin {
      float lo[3] = {1e9f, 1e9f, 1e9f}, hi[3] = {-1e9f, -1e9f, -1e9f};
      int n = 0;
    } bin[B];
    float sc = B / (ch[k] - cl[k]);
    for (int i = a; i < b; i++) {
      Bin& q = bin[min(B - 1, int((mid(T[i], k) - cl[k]) * sc))];
      q.n++;
      for (auto& p : T[i].p)
        for (int j = 0; j < 3; j++) q.lo[j] = min(q.lo[j], ax(p, j)), q.hi[j] = max(q.hi[j], ax(p, j));
    }
    auto area = [](const Bin& q) {
      float x = q.hi[0] - q.lo[0], y = q.hi[1] - q.lo[1], z = q.hi[2] - q.lo[2];
      return q.n ? x * y + y * z + z * x : 0.f;
    };
    auto join = [](Bin& q, const Bin& r) {
      q.n += r.n;
      for (int j = 0; j < 3; j++) q.lo[j] = min(q.lo[j], r.lo[j]), q.hi[j] = max(q.hi[j], r.hi[j]);
    };
    float right[B];
    Bin acc;
    for (int s = B - 1; s > 0; s--) join(acc, bin[s]), right[s] = area(acc) * acc.n;
    Bin l;
    for (int s = 1; s < B; s++) {
      join(l, bin[s - 1]);
      float c = area(l) * l.n + right[s];
      if (l.n && l.n < b - a && c < best) best = c, bk = k, bs = s;
    }
  }
  if (bk < 0) return;
  float sc = B / (ch[bk] - cl[bk]);
  auto it = std::partition(T.begin() + a, T.begin() + b, [&](const Tri& t) { return min(B - 1, int((mid(t, bk) - cl[bk]) * sc)) < bs; });
  int m = int(it - T.begin());
  if (m == a || m == b) return;
  int l = int(N.size());
  N.push_back({}), N.push_back({});
  N[at].left = l, N[at].count = 0;
  build(l, a, m);
  build(l + 1, m, b);
}

struct Hit {
  float t = 1e9f, u = 0, v = 0;
  int tri = -1;
};
static bool box(const Node& n, V o, V inv, float tm, float& t0) {
  float a = 0, b = tm;
  for (int k = 0; k < 3; k++) {
    float p = (n.lo[k] - ax(o, k)) * ax(inv, k), q = (n.hi[k] - ax(o, k)) * ax(inv, k);
    a = max(a, min(p, q)), b = min(b, max(p, q) * 1.0000004f);
  }
  t0 = a;
  return a <= b;
}
static bool look(V o, V d, Hit& h) {
  V inv = {1 / (std::fabs(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (std::fabs(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (std::fabs(d.z) < 1e-9f ? 1e-9f : d.z)};
  int st[96], sp = 0, at = 0;
  float t0;
  if (!box(N[0], o, inv, h.t, t0)) return false;
  for (;;) {
    const Node& n = N[at];
    if (n.count) {
      for (int i = n.left; i < n.left + n.count; i++) {
        V e1 = T[i].p[1] - T[i].p[0], e2 = T[i].p[2] - T[i].p[0], p = cross(d, e2);
        float det = dot(e1, p);
        if (std::fabs(det) < 1e-14f) continue;
        float id = 1 / det;
        V s = o - T[i].p[0];
        float u = dot(s, p) * id;
        if (u < 0 || u > 1) continue;
        V q = cross(s, e1);
        float v = dot(d, q) * id;
        if (v < 0 || u + v > 1) continue;
        float t = dot(e2, q) * id;
        if (t > 2e-5f && t < h.t) h.t = t, h.u = u, h.v = v, h.tri = i;
      }
    } else {
      float ta, tb;
      bool a = box(N[n.left], o, inv, h.t, ta), b = box(N[n.left + 1], o, inv, h.t, tb);
      if (a && b) {
        bool near = ta < tb;
        st[sp++] = near ? n.left + 1 : n.left;
        at = near ? n.left : n.left + 1;
        continue;
      }
      if (a || b) {
        at = a ? n.left : n.left + 1;
        continue;
      }
    }
    if (!sp) break;
    at = st[--sp];
  }
  return h.tri >= 0;
}

static float h3(int x, int y, int z) {
  uint32_t h = uint32_t(x) * 374761393u + uint32_t(y) * 668265263u + uint32_t(z) * 2147483647u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float((h ^ (h >> 16)) & 0xffffff) / 16777215.f;
}
static float noise(V p) {
  int x = int(std::floor(p.x)), y = int(std::floor(p.y)), z = int(std::floor(p.z));
  float f[3] = {p.x - x, p.y - y, p.z - z};
  for (float& q : f) q = q * q * (3 - 2 * q);
  float r = 0;
  for (int i = 0; i < 8; i++) r += h3(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2)) * ((i & 1) ? f[0] : 1 - f[0]) * ((i >> 1 & 1) ? f[1] : 1 - f[1]) * ((i >> 2) ? f[2] : 1 - f[2]);
  return r;
}
static float fbm(V p) { return 0.55f * noise(p) + 0.3f * noise(p * 2.13f) + 0.15f * noise(p * 4.41f); }

// The street by day: sky over the roofs across the way, brightest to the upper left (so everything has a lit side),
// the fronts opposite and the pavement below.
static V street(V d) {
  V s = {0, 0, 0};
  float up = d.y;
  if (up > 0.34f) {
    float k = 0.85f + 0.5f * up;
    V key = norm({-0.55f, 0.62f, -0.56f});
    float c = max(0.f, dot(d, key));
    k += 5.5f * std::pow(c, 14.f);
    s = V{0.95f, 1.0f, 1.08f} * (k * 1.9f);
  } else if (up > -0.05f)
    s = V{0.95f, 0.88f, 0.78f} * 0.42f;
  else
    s = V{0.9f, 0.88f, 0.84f} * 0.36f;
  return s;
}
static void frame(V n, V& a, V& b) {
  a = std::fabs(n.x) > 0.5f ? norm(cross(n, {0, 1, 0})) : norm(cross(n, {1, 0, 0}));
  b = cross(n, a);
}
// How much light gets from here to the glass: shelves of thin glass let it by, tinted.
static V clear(V o, V d, float far) {
  V k = {1, 1, 1};
  for (int i = 0; i < 10; i++) {
    Hit h;
    h.t = far;
    if (!look(o, d, h)) return k;
    const Mat& m = M[T[h.tri].mat];
    if (m.kind != 2) return {0, 0, 0};
    k = k * V{m.col[0], m.col[1], m.col[2]} * 0.93f;
    o = o + d * (h.t + 1e-4f);
    far -= h.t + 1e-4f;
    if (far <= 0) return k;
  }
  return {0, 0, 0};
}
static float lin(uint8_t c) {
  static float t[256];
  static bool made = false;
  if (!made) {
    for (int i = 0; i < 256; i++) {
      float s = i / 255.f;
      t[i] = s <= 0.04045f ? s / 12.92f : std::pow((s + 0.055f) / 1.055f, 2.4f);
    }
    made = true;
  }
  return t[c];
}

// What the look meets first is kept beside the light (its colour and its slope): make.py takes the grain out by them.
static V trace(V o, V d, Rng& R, float& depth, V& own, V& slope) {
  V sum = {0, 0, 0}, w = {1, 1, 1};
  depth = -1;
  own = {1, 1, 1}, slope = {0, 0, -1};
  bool mirror = true, glint = true;
  int soft = 0;
  for (int b = 0; b < 14; b++) {
    Hit h;
    // Out at the glass: the street (seen by what mirrors; what is matt has asked for it already).
    float tg = d.z < -1e-6f ? -o.z / d.z : 1e9f;
    look(o, d, h);
    if (tg < h.t) {
      if (mirror) sum = sum + w * street(d);
      break;
    }
    if (h.tri < 0) break;
    const Tri& t = T[h.tri];
    const Mat& m = M[t.mat];
    V p = o + d * h.t;
    if (depth < 0) depth = p.z;
    float wa = 1 - h.u - h.v;
    V ng = norm(cross(t.p[1] - t.p[0], t.p[2] - t.p[0]));
    V n = norm(t.n[0] * wa + t.n[1] * h.u + t.n[2] * h.v);
    if (dot(ng, d) > 0) ng = ng * -1.f;
    if (dot(n, ng) < 0) n = n * -1.f;
    V c = {m.col[0], m.col[1], m.col[2]};
    if (m.kind == 3) {
      if (glint) sum = sum + w * c;
      break;
    }
    if (m.tex >= 0) {
      const Tex& x = X[m.tex];
      float u = t.uv[0] * wa + t.uv[2] * h.u + t.uv[4] * h.v, v = t.uv[1] * wa + t.uv[3] * h.u + t.uv[5] * h.v;
      u -= std::floor(u), v -= std::floor(v);
      float fx = u * x.w - 0.5f, fy = (1 - v) * x.h - 0.5f;
      int x0 = int(std::floor(fx)), y0 = int(std::floor(fy));
      fx -= x0, fy -= y0;
      V q = {0, 0, 0};
      for (int i = 0; i < 4; i++) {
        const uint8_t* s = &x.px[size_t(((y0 + (i >> 1) + x.h) % x.h) * x.w + (x0 + (i & 1) + x.w) % x.w) * 3];
        q = q + V{lin(s[0]), lin(s[1]), lin(s[2])} * (((i & 1) ? fx : 1 - fx) * ((i >> 1) ? fy : 1 - fy));
      }
      c = c * q;
    }
    if (m.mottle > 0) c = c * max(0.f, 1 + m.mottle * 2 * (fbm(p * m.mottleScale) - 0.5f));
    if (m.bump > 0) {
      float e = 0.25f / m.bumpScale, f0 = fbm(p * m.bumpScale);
      V g = {fbm((p + V{e, 0, 0}) * m.bumpScale) - f0, fbm((p + V{0, e, 0}) * m.bumpScale) - f0, fbm((p + V{0, 0, e}) * m.bumpScale) - f0};
      n = norm(n - (g - n * dot(g, n)) * (m.bump * 4));
      if (dot(n, d) > -0.02f) n = norm(n - d * (dot(n, d) + 0.05f));
    }
    if (!b) slope = n, own = m.kind == 0 ? c : V{1, 1, 1};
    float cosI = min(1.f, max(0.f, -dot(n, d)));
    if (m.kind == 2) {  // thin glass
      float f = 0.05f + 0.95f * std::pow(1 - cosI, 5.f);
      f = min(0.9f, f * 1.7f);
      if (R() < f) {
        d = norm(d + n * (2 * cosI));
        o = p + ng * 1e-4f;
        mirror = true;
      } else {
        w = w * c;
        o = p + d * 1e-4f;
      }
      continue;
    }
    float f = m.kind == 1 ? 1.f : m.gloss * (0.04f + 0.96f * std::pow(1 - cosI, 5.f) * (1 - m.rough));
    if (R() < f) {
      if (m.kind == 1) w = w * c;
      V r = norm(d + n * (2 * cosI));
      V a, bb;
      frame(r, a, bb);
      float ph = 6.2831853f * R(), rr = m.rough * m.rough * std::sqrt(-std::log(max(1e-6f, 1 - R())));
      r = norm(r + (a * std::cos(ph) + bb * std::sin(ph)) * rr);
      if (dot(r, ng) <= 0) r = norm(r - ng * (2 * dot(r, ng)));
      o = p + ng * 1e-4f;
      d = r;
      mirror = glint = true;
      continue;
    }
    w = w * c;
    if (LAMP.x > 0) {
      V to = V{p.x + (R() - 0.5f) * 2.4f, HIGH - 0.0045f, 0.02f + 0.05f * R()} - p;
      float r2 = dot(to, to), r = std::sqrt(r2);
      to = to * (1 / r);
      float cn = dot(n, to);
      if (cn > 0 && dot(ng, to) > 0 && to.y > 0) sum = sum + w * clear(p + ng * 1e-4f, to, r - 1e-3f) * LAMP * min(20.f, cn * to.y / r2 * 0.12f * 0.3183099f);
    }
    // Light straight from the glass: one point of it, by its area. Hard by the glass, which is half of all it sees there, a
    // thing looks out at random instead (the next step finds the street).
    const bool close = p.z < 0.3f;
    if (!close) {
      float gx = p.x + (R() - 0.5f) * 3.2f, gy = R() * HIGH;
      float pdf = 1 / (3.2f * HIGH);
      V to = V{gx, gy, 0} - p;
      float r2 = dot(to, to), r = std::sqrt(r2);
      to = to * (1 / r);
      float cn = dot(n, to), cg = -to.z;
      if (cn > 0 && dot(ng, to) > 0 && cg > 0) {
        V k = clear(p + ng * 1e-4f, to, r - 2e-4f);
        sum = sum + w * k * street(to) * min(40.f, cn * cg / (r2 * pdf) * 0.3183099f);
      }
    }
    if (++soft >= 4) break;
    float q = max(w.x, max(w.y, w.z));
    if (soft > 1) {
      if (R() > q) break;
      w = w * (1 / q);
    }
    V a, bb;
    frame(n, a, bb);
    float r1 = 6.2831853f * R(), r2 = R(), s = std::sqrt(r2);
    d = norm(a * (std::cos(r1) * s) + bb * (std::sin(r1) * s) + n * std::sqrt(1 - r2));
    if (dot(d, ng) <= 0) break;
    o = p + ng * 1e-4f;
    mirror = close;
    glint = false;
  }
  return sum;
}

template <class A>
static void rd(FILE* f, A* p, size_t n) {
  if (n && fread(p, sizeof(A), n, f) != n) {
    fprintf(stderr, "short scene\n");
    exit(1);
  }
}
int main(int argc, char** argv) {
  if (argc < 6) return fprintf(stderr, "usage: trace <scene.bin> <out.bin> <width> <height> <samples>\n"), 1;
  FILE* f = fopen(argv[1], "rb");
  if (!f) return perror(argv[1]), 1;
  float head[5];  // the picture's width, the opening's height, the depth, the fall, the picture's height
  rd(f, head, 5);
  WIDE = head[0], HIGH = head[1], DEEP = head[2], FALL = head[3], SEEN = head[4];
  int32_t n[3];
  rd(f, n, 3);
  T.resize(n[0]), M.resize(n[1]), X.resize(n[2]);
  rd(f, T.data(), T.size());
  rd(f, M.data(), M.size());
  for (Tex& x : X) {
    rd(f, &x.w, 1), rd(f, &x.h, 1);
    x.px.resize(size_t(x.w) * x.h * 3);
    rd(f, x.px.data(), x.px.size());
  }
  fclose(f);
  for (const Mat& m : M)
    if (m.kind == 3) LAMP = {m.col[0], m.col[1], m.col[2]};
  lin(0);
  N.reserve(T.size() * 2 + 2);
  N.push_back({});
  build(0, 0, int(T.size()));
  const int W = atoi(argv[3]), H = atoi(argv[4]), S = atoi(argv[5]);
  // What a white wall on the street would send back: the picture's 1.
  double sun = 0;
  Rng q0{12345};
  for (int k = 0; k < 400000; k++) {
    float r1 = 6.2831853f * q0(), r2 = q0(), s = std::sqrt(r2);
    sun += street({std::cos(r1) * s, std::sin(r1) * s, -std::sqrt(1 - r2)}).y;
  }
  const float unit = float(400000 / sun);
  const int CH = 11;
  std::vector<float> out(size_t(W) * H * CH);
#pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < H; y++)
    for (int x = 0; x < W; x++) {
      Rng R{uint64_t(y) * 9781 + uint64_t(x) * 6271 + 77};
      R(), R();
      V s = {0, 0, 0}, ow = {0, 0, 0}, sl = {0, 0, 0};
      double sq = 0;
      float near = 1e9f;
      double dep = 0;
      for (int k = 0; k < S; k++) {
        V o = {(x + R()) / W * WIDE, (y + R()) / H * SEEN, 0};
        // Over the opening's head the look comes in under the ceiling, further back.
        if (o.y > HIGH - 1e-3f) o.z = (o.y - HIGH + 1e-3f) / FALL, o.y = HIGH - 1e-3f;
        float z;
        V a1, n1;
        V c = trace(o, norm({0, -FALL, 1}), R, z, a1, n1);
        float l = max(c.x, max(c.y, c.z));
        if (l > 12) c = c * (12 / l);
        s = s + c, ow = ow + a1, sl = sl + n1;
        sq += double(c.y) * c.y;
        if (z < 0) z = DEEP;
        near = min(near, z), dep += z;
      }
      float* q = &out[(size_t(y) * W + x) * CH];
      q[0] = s.x / S * unit, q[1] = s.y / S * unit, q[2] = s.z / S * unit;
      q[3] = float(dep / S);
      q[4] = ow.x / S, q[5] = ow.y / S, q[6] = ow.z / S, q[7] = sl.x / S, q[8] = sl.y / S, q[9] = sl.z / S;
      q[10] = float(max(0.0, sq / S - double(s.y) / S * (s.y / S)) / S) * unit * unit;
    }
  f = fopen(argv[2], "wb");
  fwrite(out.data(), 4, out.size(), f);
  fclose(f);
}
