// Deterministic "random" number in [0, 1) for item n and property k:
// looks random, but is the same on every render (pure, no Math.random).
// Used by the falling leaves and the snow.
export const noise = (n, k) => {
    const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
};

export const between = (n, k, min, max) => min + noise(n, k) * (max - min);
