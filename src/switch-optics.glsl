// LiquidGlass.hlsl optical(), with a precomposited, opaque incident plate.
in vec2 uv;
out vec4 pixel;
uniform sampler2D plate, profile;
uniform vec2 shape, light;
uniform float pressed;
void main() {
    float radius = min(shape.x, shape.y) * .5;
    float bevel = clamp(shape.y * .29, 2.2, 8.);
    vec2 p = (uv - .5) * shape;
    vec2 q = abs(p) - (shape * .5 - radius);
    vec2 outside = max(q, 0.);
    float len = length(outside);
    float distanceIn = radius - len - min(max(q.x, q.y), 0.);
    if (distanceIn >= bevel) {
        pixel = texture(plate, uv);
        return;
    }
    vec2 normal = sign(p) * outside / max(len, .001);
    float incidence = clamp(1. - distanceIn / bevel, 0., 1.);
    float bend = texture(profile, vec2(incidence, .5)).r;
    vec2 sampleAt = clamp(uv - normal * bend * (1.9 * bevel) / shape, 0., 1.);
    vec2 delta = normal / shape * (5.8 * incidence * incidence) * (.72 + .56 * abs(normal.x * normal.y));
    vec3 c = vec3(texture(plate, sampleAt - delta).r, texture(plate, sampleAt).g, texture(plate, sampleAt + delta).b);
    float angle = dot(light, normal);
    float edge = clamp(1. - abs(distanceIn - .72) / 1.15, 0., 1.);
    float key = clamp(angle, 0., 1.), bounce = clamp(-angle, 0., 1.);
    float strength = 1.12 * .38;
    float reflection = strength * ((.77 * key * key + .42 * bounce * bounce + .07) * edge + (.07 + .09 * pressed) * incidence * key);
    c = mix(c, vec3(.12, .22, .38), edge * (.13 - .09 * abs(angle)) * strength);
    pixel = vec4(mix(c, vec3(.97, .99, 1.), reflection), 1.);
}
