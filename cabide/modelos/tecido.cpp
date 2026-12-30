// Núcleo: distância ao corpo (SDF), simulação de tecido (XPBD) e luz por raios (Embree).
#include <embree4/rtcore.h>
#include <cmath>
#include <vector>
#include <algorithm>
#include <unordered_map>
#include <cstring>
#include <cstdio>
#include <cstdint>
#include <random>
#include <omp.h>
#include <limits>
using namespace std;
struct V3 { float x, y, z; };
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 1e-12f ? a * (1 / l) : V3{0, 0, 0}; }

static V3 pertoTri(V3 p, V3 a, V3 b, V3 c) {
  V3 ab = b - a, ac = c - a, ap = p - a; float d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  V3 bp = p - b; float d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  float vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return a + ab * (d1 / (d1 - d3));
  V3 cp = p - c; float d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  float vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return a + ac * (d2 / (d2 - d6));
  float va = d3 * d6 - d5 * d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) return b + (c - b) * ((d4 - d3) / ((d4 - d3) + (d5 - d6)));
  float dn = 1 / (va + vb + vc); return a + ab * (vb * dn) + ac * (vc * dn);
}
struct Cena { RTCDevice d; RTCScene s; const float* v; const int* t; int nt; };
static Cena cena(const float* v, int nv, const int* t, int nt) {
  Cena c; c.d = rtcNewDevice(nullptr); c.s = rtcNewScene(c.d); rtcSetSceneFlags(c.s, RTC_SCENE_FLAG_ROBUST); c.v = v; c.t = t; c.nt = nt;
  RTCGeometry g = rtcNewGeometry(c.d, RTC_GEOMETRY_TYPE_TRIANGLE);
  float* vb = (float*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, nv); memcpy(vb, v, 12L * nv);
  unsigned* ib = (unsigned*)rtcSetNewGeometryBuffer(g, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, nt); memcpy(ib, t, 12L * nt);
  rtcCommitGeometry(g); rtcAttachGeometry(c.s, g); rtcReleaseGeometry(g); rtcCommitScene(c.s); return c;
}
static void solta(Cena& c) { rtcReleaseScene(c.s); rtcReleaseDevice(c.d); }
struct PQ { const Cena* c; V3 p; float best; };
static bool pqf(RTCPointQueryFunctionArguments* a) {
  PQ* q = (PQ*)a->userPtr; const int* t = q->c->t + 3 * a->primID; const V3* v = (const V3*)q->c->v;
  V3 r = pertoTri(q->p, v[t[0]], v[t[1]], v[t[2]]); float d = len(r - q->p); if (d < q->best) { q->best = d; a->query->radius = d; return true; } return false;
}
static int cruza(const Cena& c, V3 o, V3 d) {
  int n = 0; float t0 = 0; for (int k = 0; k < 64; k++) {
    RTCRayHit r; r.ray.org_x = o.x; r.ray.org_y = o.y; r.ray.org_z = o.z; r.ray.dir_x = d.x; r.ray.dir_y = d.y; r.ray.dir_z = d.z; r.ray.tnear = t0; r.ray.tfar = 1e9; r.ray.mask = -1; r.ray.flags = 0; r.ray.time = 0;
    r.hit.geomID = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(c.s, &r); if (r.hit.geomID == RTC_INVALID_GEOMETRY_ID) break; n++; t0 = r.ray.tfar + 1e-5f; } return n;
}
extern "C" {
// distância com sinal numa grade (negativa dentro)
void sdf(const float* v, int nv, const int* t, int nt, const float* o, float h, const int* n, float* out) {
  Cena c = cena(v, nv, t, nt); const V3 dirs[5] = {{1, .013f, .021f}, {-1, .017f, -.011f}, {.015f, .021f, 1}, {.011f, -.019f, -1}, {.31f, .02f, .9f}};
#pragma omp parallel for schedule(dynamic, 1)
  for (int k = 0; k < n[2]; k++) for (int j = 0; j < n[1]; j++) for (int i = 0; i < n[0]; i++) {
    V3 p{o[0] + i * h, o[1] + j * h, o[2] + k * h}; PQ q{&c, p, 1e9f}; RTCPointQuery pq; pq.x = p.x; pq.y = p.y; pq.z = p.z; pq.radius = 1e9f; pq.time = 0;
    RTCPointQueryContext ctx; rtcInitPointQueryContext(&ctx); rtcPointQuery(c.s, &pq, &ctx, pqf, &q);
    int s = 0; if (q.best < .3f) for (int a = 0; a < 5; a++) s += cruza(c, p, norm(dirs[a])) & 1;
    out[(long)(k * (long)n[1] + j) * n[0] + i] = s >= 3 ? -q.best : q.best; }
  solta(c);
}
}
struct Grade { const float* d; V3 o; float h; int n[3];
  inline float em(V3 p, V3* g) const {
    float x = (p.x - o.x) / h, y = (p.y - o.y) / h, z = (p.z - o.z) / h; int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] - 1 || j >= n[1] - 1 || k >= n[2] - 1) { if (g) *g = {0, 0, 0}; return 1e3f; }
    float a = x - i, b = y - j, c = z - k; const float* q = d + ((long)k * n[1] + j) * n[0] + i; long sx = 1, sy = n[0], sz = (long)n[0] * n[1];
    float c000 = q[0], c100 = q[sx], c010 = q[sy], c110 = q[sx + sy], c001 = q[sz], c101 = q[sz + sx], c011 = q[sz + sy], c111 = q[sz + sx + sy];
    float x00 = c000 + a * (c100 - c000), x10 = c010 + a * (c110 - c010), x01 = c001 + a * (c101 - c001), x11 = c011 + a * (c111 - c011);
    float y0 = x00 + b * (x10 - x00), y1 = x01 + b * (x11 - x01);
    if (g) { float gx = ((c100 - c000) * (1 - b) + (c110 - c010) * b) * (1 - c) + ((c101 - c001) * (1 - b) + (c111 - c011) * b) * c, gy = (x10 - x00) * (1 - c) + (x11 - x01) * c, gz = y1 - y0; *g = norm({gx, gy, gz}); }
    return y0 + c * (y1 - y0); } };

struct Par { float dt, amort, grav, esp, atrito, atrau, vmax; int passos, colcada, semente; };
extern "C" {
// tecido: Dm = coordenadas de repouso por triângulo (6 floats: u1 v1 u2 v2 relativo ao canto 0)
// ktri: 3 por triângulo (trama, urdume, viés, em N/m). dobra: índices i j k l (aresta i-j, opostos k,l), kb, ang0
void simular(float* X, const float* massa, int nv, const int* T, int nt, const float* rest, const float* ktri,
             const int* B, const float* kb, const float* ang, int nb, const float* alvo, const float* kalvo, const float* folga, const float* gradeD, const float* go, float gh, const int* gn,
             const int* pares, const float* pcomp, const float* pk, int np, const int* vizIni, const int* viz, const float* vento, const Par* P, float* Vout) {
  vector<V3> x(nv), v(nv, {0, 0, 0}), p(nv); memcpy(x.data(), X, 12L * nv); if (Vout) memcpy(v.data(), Vout, 12L * nv);
  vector<float> w(nv); for (int i = 0; i < nv; i++) w[i] = massa[i] > 0 ? 1 / massa[i] : 0;
  Grade G{gradeD, {go[0], go[1], go[2]}, gh, {gn[0], gn[1], gn[2]}};
  vector<float> Q(4L * nt), A(nt); for (int t = 0; t < nt; t++) { float a = rest[4 * t], b = rest[4 * t + 2], c = rest[4 * t + 1], d = rest[4 * t + 3], det = a * d - b * c; if (fabsf(det) < 1e-12f) det = 1e-12f; Q[4 * t] = d / det; Q[4 * t + 1] = -b / det; Q[4 * t + 2] = -c / det; Q[4 * t + 3] = a / det; A[t] = .5f * fabsf(det); }
  const float dt = P->dt, idt2 = 1 / (dt * dt); vector<pair<int, int>> cand; vector<int> ini, ord; mt19937 rng(P->semente);
  vector<int> to(nt), bo(nb); for (int i = 0; i < nt; i++) to[i] = i; for (int i = 0; i < nb; i++) bo[i] = i; shuffle(to.begin(), to.end(), rng); shuffle(bo.begin(), bo.end(), rng);
  vector<float> fr(nv, 0.f);
  for (int s = 0; s < P->passos; s++) {
    float am = expf(-P->amort * dt);
    for (int i = 0; i < nv; i++) { p[i] = x[i]; if (!w[i]) continue; v[i].y -= P->grav * dt; if (vento) { v[i].x += vento[0] * dt; v[i].z += vento[2] * dt; } v[i] = v[i] * am; float l = len(v[i]); if (l > P->vmax) v[i] = v[i] * (P->vmax / l); x[i] = x[i] + v[i] * dt; }
    // tecido
    for (int qq = 0; qq < nt; qq++) { int t = s & 1 ? qq : to[qq]; const int *a = T + 3 * t; int i0 = a[0], i1 = a[1], i2 = a[2]; const float* q = &Q[4 * t]; const float* k = ktri + 3 * t; float w0 = w[i0], w1 = w[i1], w2 = w[i2];
      for (int c = 0; c < 2; c++) { float qa = c ? q[1] : q[0], qb = c ? q[3] : q[2]; V3 f = (x[i1] - x[i0]) * qa + (x[i2] - x[i0]) * qb; float l = len(f); if (l < 1e-9f) continue; V3 n = f * (1 / l); float C = l - 1;
        float al = idt2 / (k[c] * A[t]) * (C < 0 ? 1.5f : 1.f), g0 = qa + qb, W = w1 * qa * qa + w2 * qb * qb + w0 * g0 * g0; if (W <= 0) continue; float L = -C / (W + al); x[i1] = x[i1] + n * (L * w1 * qa); x[i2] = x[i2] + n * (L * w2 * qb); x[i0] = x[i0] - n * (L * w0 * g0); }
      V3 e1 = x[i1] - x[i0], e2 = x[i2] - x[i0], f1 = e1 * q[0] + e2 * q[2], f2 = e1 * q[1] + e2 * q[3]; float C = dot(f1, f2);
      V3 ga = f2 * q[0] + f1 * q[1], gb = f2 * q[2] + f1 * q[3], gc = (ga + gb) * -1.f; float W = w1 * dot(ga, ga) + w2 * dot(gb, gb) + w0 * dot(gc, gc); if (W <= 0) continue; float L = -C / (W + idt2 / (k[2] * A[t]));
      x[i1] = x[i1] + ga * (L * w1); x[i2] = x[i2] + gb * (L * w2); x[i0] = x[i0] + gc * (L * w0); }
    // dobra (ângulo entre triângulos vizinhos)
    for (int qq = 0; qq < nb; qq++) { int b = s & 1 ? bo[qq] : qq; const int* a = B + 4 * b; V3 p1 = x[a[0]], p2 = x[a[1]], p3 = x[a[2]], p4 = x[a[3]]; V3 e = p2 - p1; float el = len(e); if (el < 1e-9f) continue; float inv = 1 / el;
      V3 n1 = cross(p3 - p1, p3 - p2), n2 = cross(p4 - p2, p4 - p1); float s1 = dot(n1, n1), s2 = dot(n2, n2); if (s1 < 1e-20f || s2 < 1e-20f) continue; n1 = n1 * (1 / s1); n2 = n2 * (1 / s2);
      V3 d0 = n1 * el, d1 = n2 * el, d2 = n1 * (dot(p3 - p2, e) * inv) + n2 * (dot(p4 - p2, e) * inv), d3 = n1 * (dot(p1 - p3, e) * inv) + n2 * (dot(p1 - p4, e) * inv); V3 m1 = norm(n1), m2 = norm(n2);
      float c = max(-1.f, min(1.f, dot(m1, m2))), phi = acosf(c); float sg = dot(cross(m1, m2), e) > 0 ? -1.f : 1.f; float th = sg * phi, C = th - ang[b]; if (C > 3.14159f) C -= 6.28318f; if (C < -3.14159f) C += 6.28318f;
      float W = w[a[2]] * dot(d0, d0) + w[a[3]] * dot(d1, d1) + w[a[0]] * dot(d2, d2) + w[a[1]] * dot(d3, d3); if (W <= 0) continue;
      float AA = .5f * (sqrtf(s1) + sqrtf(s2)); float K = kb[b] * 3 * el * el / AA; float L = -C / (W + idt2 / K); L = -L; // sinal conferido no teste
      x[a[2]] = x[a[2]] + d0 * (-L * w[a[2]]); x[a[3]] = x[a[3]] + d1 * (-L * w[a[3]]); x[a[0]] = x[a[0]] + d2 * (-L * w[a[0]]); x[a[1]] = x[a[1]] + d3 * (-L * w[a[1]]); }
    // elásticos e costuras extras
    for (int i = 0; i < np; i++) { int a = pares[2 * i], b = pares[2 * i + 1]; V3 e = x[b] - x[a]; float l = len(e); if (l < 1e-9f) continue; float C = l - pcomp[i], W = w[a] + w[b]; if (W <= 0) continue; float L = C / (W + idt2 / pk[i]); V3 n = e * (1 / l); x[a] = x[a] + n * (L * w[a]); x[b] = x[b] - n * (L * w[b]); }
    if (kalvo) for (int i = 0; i < nv; i++) if (kalvo[i] > 0 && w[i]) { V3 a{alvo[3 * i], alvo[3 * i + 1], alvo[3 * i + 2]}; float g = w[i] / (w[i] + idt2 / kalvo[i]); x[i] = x[i] + (a - x[i]) * g; }
    // tecido contra tecido
    if (P->esp > 0) {
      if (s % P->colcada == 0) { float R = P->esp * 1.35f, ih = 1 / R; int H = 1; while (H < nv * 2) H <<= 1; ini.assign(H + 1, 0); ord.resize(nv); vector<unsigned> hh(nv);
        auto key = [&](int a, int b, int c) { return ((unsigned)a * 73856093u ^ (unsigned)b * 19349663u ^ (unsigned)c * 83492791u) & (H - 1); };
        for (int i = 0; i < nv; i++) { hh[i] = key((int)floorf(x[i].x * ih), (int)floorf(x[i].y * ih), (int)floorf(x[i].z * ih)); ini[hh[i] + 1]++; } for (int i = 0; i < H; i++) ini[i + 1] += ini[i]; vector<int> pos(ini.begin(), ini.end() - 1); for (int i = 0; i < nv; i++) ord[pos[hh[i]]++] = i;
        cand.clear(); for (int i = 0; i < nv; i++) { int a = (int)floorf(x[i].x * ih), b = (int)floorf(x[i].y * ih), c = (int)floorf(x[i].z * ih); unsigned vis[27]; int nvis = 0;
          for (int A1 = -1; A1 < 2; A1++) for (int B1 = -1; B1 < 2; B1++) for (int C1 = -1; C1 < 2; C1++) { unsigned h = key(a + A1, b + B1, c + C1); bool ja = false; for (int u = 0; u < nvis; u++) if (vis[u] == h) { ja = true; break; } if (ja) continue; vis[nvis++] = h;
            for (int q = ini[h]; q < ini[h + 1]; q++) { int j = ord[q]; if (j <= i) continue; V3 e = x[j] - x[i]; if (dot(e, e) > R * R) continue; bool viz1 = false; for (int u = vizIni[i]; u < vizIni[i + 1]; u++) if (viz[u] == j) { viz1 = true; break; } if (!viz1) cand.push_back({i, j}); } } } }
      float E = P->esp; for (auto& c : cand) { int i = c.first, j = c.second; V3 e = x[j] - x[i]; float l2 = dot(e, e); if (l2 >= E * E || l2 < 1e-16f) continue; float W = w[i] + w[j]; if (W <= 0) continue; float l = sqrtf(l2); V3 d = e * ((l - E) / l / W); x[i] = x[i] + d * w[i]; x[j] = x[j] - d * w[j];
        V3 vi = x[i] - p[i], vj = x[j] - p[j], m = (vi + vj) * .5f; float f = P->atrau; if (w[i]) x[i] = x[i] + (m - vi) * f; if (w[j]) x[j] = x[j] + (m - vj) * f; } }
    // corpo
    for (int i = 0; i < nv; i++) if (w[i]) { V3 g; float d = G.em(x[i], &g) - folga[i]; if (d < 0) { x[i] = x[i] - g * d; V3 dx = x[i] - p[i]; V3 t = dx - g * dot(dx, g); float l = len(t); if (l > 1e-9f) { float m = min(1.f, P->atrito * -d / l + .02f); x[i] = x[i] - t * m; } } }
    for (int i = 0; i < nv; i++) v[i] = (x[i] - p[i]) * (1 / dt);
    if (!isfinite(x[0].x)) { fprintf(stderr, "explodiu no passo %d\n", s); break; }
  }
  memcpy(X, x.data(), 12L * nv); if (Vout) memcpy(Vout, v.data(), 12L * nv);
}
// luz: para cada ponto (posição, normal), quanto chega de cada lóbulo de luz, com sombra e uma visão do céu
// lob: por luz: dx dy dz concentração intensidade
void luz(const float* v, int nv, const int* t, int nt, const float* P, const float* N, long np, const float* lob, int nl, int raios, float desloca, float alcance, float* out, float* ceu) {
  Cena c = cena(v, nv, t, nt); vector<float> nz(nl); for (int l = 0; l < nl; l++) { float k = lob[5 * l + 3]; nz[l] = lob[5 * l + 4]; (void)k; }
#pragma omp parallel for schedule(dynamic, 512)
  for (long i = 0; i < np; i++) { V3 n{N[3 * i], N[3 * i + 1], N[3 * i + 2]}; float* o = out + i * nl; for (int l = 0; l < nl; l++) o[l] = 0; if (ceu) ceu[i] = 0; if (dot(n, n) < .5f) continue;
    V3 p{P[3 * i], P[3 * i + 1], P[3 * i + 2]}; p = p + n * desloca; V3 a = fabsf(n.x) > .9f ? V3{0, 1, 0} : V3{1, 0, 0}, tx = norm(cross(a, n)), ty = cross(n, tx); uint32_t h = (uint32_t)(i * 2654435761u); float r1 = (h & 0xffff) / 65536.f, r2 = (h >> 16) / 65536.f;
    for (int s = 0; s < raios; s++) { float u = (s + .5f) / raios + r1 / raios, w = fmodf(s * .6180339887f + r2, 1.f); u = min(u, .9999f); float r = sqrtf(u), ph = 6.2831853f * w; V3 d = tx * (r * cosf(ph)) + ty * (r * sinf(ph)) + n * sqrtf(1 - u);
      RTCRay y; y.org_x = p.x; y.org_y = p.y; y.org_z = p.z; y.dir_x = d.x; y.dir_y = d.y; y.dir_z = d.z; y.tnear = 0; y.tfar = alcance; y.mask = -1; y.flags = 0; y.time = 0; rtcOccluded1(c.s, &y); if (y.tfar < 0) continue;
      if (ceu) ceu[i] += 1; for (int l = 0; l < nl; l++) { const float* q = lob + 5 * l; float cs = d.x * q[0] + d.y * q[1] + d.z * q[2]; o[l] += nz[l] * expf(q[3] * (cs - 1)); } }
    for (int l = 0; l < nl; l++) o[l] /= raios; if (ceu) ceu[i] /= raios; }
  solta(c);
}
// raios da câmera: devolve triângulo e coordenadas de cada pixel
void raios(const float* v, int nv, const int* t, int nt, const float* O, const float* D, long n, int* tri, float* uvw) {
  Cena c = cena(v, nv, t, nt);
#pragma omp parallel for schedule(dynamic, 1024)
  for (long i = 0; i < n; i++) { RTCRayHit r; r.ray.org_x = O[3 * i]; r.ray.org_y = O[3 * i + 1]; r.ray.org_z = O[3 * i + 2]; r.ray.dir_x = D[3 * i]; r.ray.dir_y = D[3 * i + 1]; r.ray.dir_z = D[3 * i + 2]; r.ray.tnear = 0; r.ray.tfar = 1e9; r.ray.mask = -1; r.ray.flags = 0; r.ray.time = 0; r.hit.geomID = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(c.s, &r);
    if (r.hit.geomID == RTC_INVALID_GEOMETRY_ID) { tri[i] = -1; continue; } tri[i] = r.hit.primID; uvw[3 * i] = r.hit.u; uvw[3 * i + 1] = r.hit.v; uvw[3 * i + 2] = r.ray.tfar; }
  solta(c);
}
// ponto mais perto numa malha (triângulo, baricêntricas) para levar dados de uma malha a outra
void perto(const float* v, int nv, const int* t, int nt, const float* P, long n, int* tri, float* pt, float* dist) {
  Cena c = cena(v, nv, t, nt); const V3* X = (const V3*)v;
#pragma omp parallel for schedule(dynamic, 256)
  for (long i = 0; i < n; i++) { V3 p{P[3 * i], P[3 * i + 1], P[3 * i + 2]}; struct Q2 { const Cena* c; V3 p; float best; int id; V3 r; } q{&c, p, 1e9f, -1, p}; RTCPointQuery pq; pq.x = p.x; pq.y = p.y; pq.z = p.z; pq.radius = 1e9f; pq.time = 0; RTCPointQueryContext ctx; rtcInitPointQueryContext(&ctx);
    rtcPointQuery(c.s, &pq, &ctx, [](RTCPointQueryFunctionArguments* a) { Q2* q = (Q2*)a->userPtr; const int* t = q->c->t + 3 * a->primID; const V3* v = (const V3*)q->c->v; V3 r = pertoTri(q->p, v[t[0]], v[t[1]], v[t[2]]); float d = len(r - q->p); if (d < q->best) { q->best = d; q->id = a->primID; q->r = r; a->query->radius = d; return true; } return false; }, &q);
    tri[i] = q.id; pt[3 * i] = q.r.x; pt[3 * i + 1] = q.r.y; pt[3 * i + 2] = q.r.z; dist[i] = q.best; }
  solta(c); (void)X;
}
}
