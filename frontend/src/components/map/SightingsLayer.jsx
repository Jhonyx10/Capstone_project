import { useEffect, useMemo } from "react";
import { Marker, Popup, Source, Layer, useMap } from "react-map-gl";
import { formatDateTime } from "../WatchListUi";

const boundsOf = (pts) => {
    const lngs = pts.map((p) => p.lng);
    const lats = pts.map((p) => p.lat);
    return [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
    ];
};

// Renders a watch list's sightings INSIDE an existing react-map-gl <Map>
// (pass it as a child of OperationMap). Pin 1 is the latest sighting and is
// red; earlier ones are amber. A green path shows movement, oldest -> latest.
const SightingsLayer = ({
    sightings = [],
    selectedId = null,
    onSelect,
    passthrough = false, // true: pins ignore clicks (e.g. while dropping a pin)
}) => {
    const { current: map } = useMap();

    // newest first, so n = 1 is always the latest
    const points = useMemo(
        () =>
            [...sightings]
                .sort(
                    (a, b) =>
                        new Date(b.created_at).getTime() -
                        new Date(a.created_at).getTime()
                )
                .map((s, i) => ({
                    ...s,
                    n: i + 1,
                    lat: Number(s.latitude),
                    lng: Number(s.longitude),
                }))
                .filter(
                    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)
                ),
        [sightings]
    );

    const path = useMemo(
        () => ({
            type: "Feature",
            geometry: {
                type: "LineString",
                coordinates: [...points].reverse().map((p) => [p.lng, p.lat]),
            },
        }),
        [points]
    );

    const selected = points.find((p) => p.id === selectedId) ?? null;

    // zoom to fit every sighting whenever the set changes
    const key = points.map((p) => p.id).join(",");
    useEffect(() => {
        if (!map || points.length === 0) return;
        if (points.length === 1) {
            map.flyTo({
                center: [points[0].lng, points[0].lat],
                zoom: 16,
                duration: 600,
            });
        } else {
            map.fitBounds(boundsOf(points), {
                padding: 80,
                maxZoom: 16,
                duration: 600,
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [map, key]);

    // picking a sighting centers the map on it
    useEffect(() => {
        if (!map || !selected) return;
        map.flyTo({
            center: [selected.lng, selected.lat],
            zoom: Math.max(map.getZoom(), 16),
            duration: 600,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedId]);

    return (
        <>
            {points.length > 1 && (
                <Source id="sighting-path" type="geojson" data={path}>
                    <Layer
                        id="sighting-path-casing"
                        type="line"
                        layout={{ "line-cap": "round", "line-join": "round" }}
                        paint={{
                            "line-color": "#052e16",
                            "line-width": 6,
                            "line-opacity": 0.6,
                        }}
                    />
                    <Layer
                        id="sighting-path-line"
                        type="line"
                        layout={{ "line-cap": "round", "line-join": "round" }}
                        paint={{
                            "line-color": "#22c55e",
                            "line-width": 3.5,
                        }}
                    />
                </Source>
            )}

            {points.map((p) => {
                const latest = p.n === 1;
                return (
                    <Marker
                        key={p.id}
                        longitude={p.lng}
                        latitude={p.lat}
                        anchor="center"
                        style={{
                            zIndex: latest ? 2 : 1,
                            pointerEvents: passthrough ? "none" : "auto",
                        }}
                        onClick={(e) => {
                            e.originalEvent.stopPropagation();
                            onSelect?.(p.id);
                        }}
                    >
                        <div className="relative">
                            {latest && (
                                <span className="absolute inset-0 animate-ping rounded-full bg-red-500 opacity-60" />
                            )}
                            <button
                                type="button"
                                aria-label={`Sighting ${p.n}${
                                    latest ? " (latest)" : ""
                                }: ${p.location ?? ""}`}
                                className={`relative flex items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow transition-transform cursor-pointer ${
                                    latest
                                        ? "h-8 w-8 bg-red-500"
                                        : "h-7 w-7 bg-amber-500"
                                } ${
                                    p.id === selectedId
                                        ? "scale-125 ring-2 ring-white"
                                        : ""
                                }`}
                            >
                                {p.n}
                            </button>
                        </div>
                    </Marker>
                );
            })}

            {selected && (
                <Popup
                    longitude={selected.lng}
                    latitude={selected.lat}
                    anchor="bottom"
                    offset={22}
                    closeOnClick={false}
                    onClose={() => onSelect?.(null)}
                >
                    <div className="max-w-[200px] text-xs leading-snug text-gray-900">
                        {selected.n === 1 && (
                            <span className="mb-1 inline-block rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-700">
                                Latest
                            </span>
                        )}
                        <strong className="block">{selected.location}</strong>
                        <span className="block text-gray-600">
                            {formatDateTime(selected.created_at)}
                        </span>
                        {selected.note && (
                            <span className="mt-1 block line-clamp-3">
                                {selected.note}
                            </span>
                        )}
                    </div>
                </Popup>
            )}
        </>
    );
};

export default SightingsLayer;
