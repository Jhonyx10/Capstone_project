// Helpers for the basemap switcher. `map_styles` is the object from useAppState,
// e.g. { realistic: "mapbox://...", dark: "mapbox://...", ... }.

// "realistic" -> "Realistic", "street_map" -> "Street map"
export const styleLabel = (key) => {
    const text = String(key).replace(/[_-]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
};

// Only string URLs become options.
export const getStyleOptions = (mapStyles) =>
    Object.entries(mapStyles ?? {})
        .filter(([, url]) => typeof url === "string" && url)
        .map(([key, url]) => ({ key, url, label: styleLabel(key) }));

// The default follows the app's current mode: the "dark" style in dark mode,
// the "light" style otherwise. Falls back to "realistic", then the first style
// if a matching one doesn't exist.
export const defaultStyleKey = (options, darkMode = false) => {
    const wanted = darkMode ? /dark/i : /light/i;
    return (
        (
            options.find((o) => wanted.test(o.key)) ??
            options.find((o) => o.key === "realistic") ??
            options[0]
        )?.key ?? null
    );
};
