import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
    IoArrowBack,
    IoLocationSharp,
    IoCheckmarkCircle,
    IoWarningOutline,
} from "react-icons/io5";
import OperationMap from "../components/map/OperationMap";
import useOperations from "../hooks/useOperations";
import { OPERATION_STATUSES } from "../components/operations/StatusBadge";
import { getApiError } from "../functions/OperationApi";
import { getCenter, round8 } from "../functions/geo";
import useZones from "../hooks/useZones";
import useWatchLists from "../hooks/useWatchLists";
import useSightings from "../hooks/useSightings";
import SightingsLayer from "../components/map/SightingsLayer";
import { fadeIn } from "../utils/motion";

const CARD =
    "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900";

const INPUT =
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 placeholder-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:[color-scheme:dark] focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400";

const LABEL =
    "flex flex-col gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200";

const SectionTitle = ({ children }) => (
    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
        {children}
    </h2>
);

// Numbered circle that turns into a check once the step is done.
const StepBadge = ({ n, done }) =>
    done ? (
        <IoCheckmarkCircle
            aria-hidden="true"
            className="size-5 shrink-0 text-green-500"
        />
    ) : (
        <span
            aria-hidden="true"
            className="flex size-5 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-semibold text-green-700 dark:bg-green-900/40 dark:text-green-300"
        >
            {n}
        </span>
    );

const CreateOperationPage = () => {
    const navigate = useNavigate();
    const { create } = useOperations();

    const [name, setName] = useState("");
    const [status, setStatus] = useState("upcoming");
    const [point, setPoint] = useState(null); // { lat, lng }
    const [geofence, setGeofence] = useState(null); // GeoJSON Polygon
    const [pinning, setPinning] = useState(false);
    const [eventDate, setEventDate] = useState("");
    const [error, setError] = useState("");
    const { data: zones = [], isLoading: zonesLoading } = useZones();
    const [zoneId, setZoneId] = useState("");
    const zone = zones.find((z) => String(z.id) === zoneId);
    const { data: watchLists = [], isLoading: watchListsLoading } =
        useWatchLists({ status: "active" });
    const [watchListId, setWatchListId] = useState("");
    const [selectedSightingId, setSelectedSightingId] = useState(null);

    // sightings of the chosen watch list, shown on the map
    const { data: sightings = [], isLoading: sightingsLoading } = useSightings(
        watchListId,
        { enabled: Boolean(watchListId) }
    );

    const handlePoint = (p) => {
        setPoint(p);
        setPinning(false);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!name.trim()) return setError("Operation name is required.");
        if (!geofence)
            return setError("Draw the operation's geofence on the map.");

        const location = point ?? getCenter(geofence);

        try {
            const operation = await create.mutateAsync({
                name: name.trim(),
                status,
                zone_id: zoneId || null,
                watch_list_id: watchListId || null,
                event_date: eventDate || null,
                latitude: round8(location.lat),
                longitude: round8(location.lng),
                geofence,
            });
            navigate(`/operations/${operation.id}`);
        } catch (err) {
            setError(getApiError(err, "Could not create the operation."));
        }
    };

    // Helper text floating over the map
    const mapHint = pinning
        ? "Click the map to drop the pin"
        : !geofence
        ? "Use the polygon tool (top-left) to draw the geofence"
        : "Geofence drawn. Ready to create";

    const checklist = [
        { label: "Name", done: Boolean(name.trim()) },
        { label: "Geofence", done: Boolean(geofence) },
    ];

    return (
        <div className="mx-auto max-w-7xl p-4 sm:p-6">
            {/* Header */}
            <motion.header
                {...fadeIn()}
                className={`${CARD} mb-5 bg-gradient-to-br from-green-50 via-white to-white p-5 dark:from-green-900/20 dark:via-gray-900 dark:to-gray-900 sm:p-6`}
            >
                <button
                    type="button"
                    onClick={() => navigate("/operations")}
                    className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 transition hover:text-gray-800 dark:text-gray-400 dark:hover:text-white cursor-pointer"
                >
                    <IoArrowBack aria-hidden="true" /> Operations
                </button>
                <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                    New operation
                </h1>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    Fill in the details, then draw the operation's boundary on
                    the map.
                </p>
            </motion.header>

            <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
                {/* Form */}
                <motion.form
                    {...fadeIn(0.05)}
                    onSubmit={handleSubmit}
                    className={`${CARD} flex flex-col overflow-hidden lg:h-[660px]`}
                >
                    <div className="hide-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto p-5">
                        <section className="flex flex-col gap-4">
                            <SectionTitle>Details</SectionTitle>

                            <label className={LABEL}>
                                Name
                                <input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className={INPUT}
                                    placeholder="e.g. Barangay fiesta security"
                                />
                            </label>

                            <label className={LABEL}>
                                Zone
                                <select
                                    value={zoneId}
                                    onChange={(e) => setZoneId(e.target.value)}
                                    className={`${INPUT} cursor-pointer`}
                                >
                                    <option value="">
                                        {zonesLoading
                                            ? "Loading zones..."
                                            : "No zone"}
                                    </option>
                                    {zones.map((z) => (
                                        <option key={z.id} value={z.id}>
                                            {z.zone_name}
                                        </option>
                                    ))}
                                </select>
                                <span className="text-xs font-normal text-gray-400">
                                    You can also click a zone dot on the map.
                                </span>
                            </label>

                            <label className={LABEL}>
                                Watch list
                                <span className="text-xs font-normal text-gray-400">
                                    Optional. Link a person or vehicle to watch
                                    for during this operation.
                                </span>
                                <select
                                    value={watchListId}
                                    onChange={(e) =>
                                        setWatchListId(e.target.value)
                                    }
                                    className={`${INPUT} cursor-pointer`}
                                >
                                    <option value="">
                                        {watchListsLoading
                                            ? "Loading watch list..."
                                            : "None"}
                                    </option>
                                    {watchLists.map((w) => (
                                        <option key={w.id} value={w.id}>
                                            {w.type === "vehicle"
                                                ? "Vehicle"
                                                : "Person"}
                                            : {w.identifier}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <label className={LABEL}>
                                    Status
                                    <select
                                        value={status}
                                        onChange={(e) =>
                                            setStatus(e.target.value)
                                        }
                                        className={`${INPUT} cursor-pointer capitalize`}
                                    >
                                        {OPERATION_STATUSES.map((s) => (
                                            <option key={s} value={s}>
                                                {s}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label className={LABEL}>
                                    Event date
                                    <input
                                        type="date"
                                        value={eventDate}
                                        onChange={(e) =>
                                            setEventDate(e.target.value)
                                        }
                                        className={`${INPUT} cursor-pointer`}
                                    />
                                </label>
                            </div>
                        </section>

                        <hr className="border-gray-200 dark:border-gray-800" />

                        <section className="flex flex-col gap-4">
                            <SectionTitle>Map</SectionTitle>

                            {/* Step 1 */}
                            <div className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                                <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                                    <StepBadge n={1} done={Boolean(point)} />
                                    Pin the location
                                    <span className="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                                        Optional
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPinning((p) => !p)}
                                    className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                                        pinning
                                            ? "border-green-600 bg-green-600 text-white"
                                            : "border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                                    }`}
                                >
                                    <IoLocationSharp aria-hidden="true" />
                                    {pinning
                                        ? "Click the map to drop the pin"
                                        : point
                                        ? "Move pin"
                                        : "Pin location on map"}
                                </button>
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                    {point
                                        ? `${point.lat.toFixed(
                                              6
                                          )}, ${point.lng.toFixed(
                                              6
                                          )}. Drag the pin to adjust.`
                                        : "Skipped: the center of the geofence is used."}
                                </span>
                            </div>

                            {/* Step 2 */}
                            <div className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                                <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
                                    <StepBadge n={2} done={Boolean(geofence)} />
                                    Draw the geofence
                                    <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                                        Required
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Use the polygon tool at the top-left of the
                                    map: click to add corners and click the
                                    first corner to finish. Drawing again
                                    replaces it.
                                </p>
                                <span
                                    className={`text-xs font-medium ${
                                        geofence
                                            ? "text-green-600 dark:text-green-400"
                                            : "text-gray-400"
                                    }`}
                                >
                                    {geofence
                                        ? "Geofence drawn."
                                        : "No geofence yet."}
                                </span>
                            </div>
                        </section>
                    </div>

                    {/* Footer stays visible while the fields scroll */}
                    <div className="border-t border-gray-200 p-4 dark:border-gray-800">
                        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                            {checklist.map(({ label, done }) => (
                                <li
                                    key={label}
                                    className={`inline-flex items-center gap-1 ${
                                        done
                                            ? "text-green-600 dark:text-green-400"
                                            : "text-gray-400"
                                    }`}
                                >
                                    <IoCheckmarkCircle aria-hidden="true" />
                                    {label}
                                </li>
                            ))}
                        </ul>

                        {error && (
                            <div
                                role="alert"
                                className="mb-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400"
                            >
                                <IoWarningOutline
                                    className="mt-0.5 shrink-0"
                                    aria-hidden="true"
                                />
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={create.isPending}
                            className="w-full cursor-pointer rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-50 dark:focus-visible:ring-offset-gray-900"
                        >
                            {create.isPending
                                ? "Saving..."
                                : "Create operation"}
                        </button>
                    </div>
                </motion.form>

                {/* Map */}
                <motion.div
                    {...fadeIn(0.1)}
                    className={`${CARD} relative h-[420px] overflow-hidden lg:h-[660px]`}
                >
                    <OperationMap
                        onDraftGeofenceChange={setGeofence}
                        point={point}
                        onPointChange={handlePoint}
                        pinning={pinning}
                        zones={zones}
                        selectedZoneId={zoneId}
                        onSelectZone={(id) =>
                            setZoneId((prev) =>
                                prev === String(id) ? "" : String(id)
                            )
                        }
                        focus={
                            zone
                                ? {
                                      latitude: Number(zone.latitude),
                                      longitude: Number(zone.longitude),
                                      zoom: 16,
                                  }
                                : null
                        }
                    >
                        {watchListId && (
                            <SightingsLayer
                                sightings={sightings}
                                selectedId={selectedSightingId}
                                onSelect={setSelectedSightingId}
                                passthrough={pinning}
                            />
                        )}
                    </OperationMap>

                    {watchListId && (
                        <div className="pointer-events-none absolute bottom-8 right-3 rounded-xl bg-gray-900/90 px-3 py-2 text-xs text-white shadow-lg backdrop-blur">
                            <p className="mb-1 font-medium">
                                {sightingsLoading
                                    ? "Loading sightings…"
                                    : sightings.length === 0
                                    ? "No sightings recorded yet"
                                    : `${sightings.length} sighting${
                                          sightings.length === 1 ? "" : "s"
                                      }`}
                            </p>
                            <div className="flex items-center gap-3 text-gray-300">
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                                    Latest
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                                    Earlier
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
                        <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-gray-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur">
                            <span className="relative flex h-2 w-2 shrink-0">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
                            </span>
                            <span className="truncate">{mapHint}</span>
                        </div>
                    </div>

                    {zone && (
                        <div className="pointer-events-none absolute bottom-3 left-3">
                            <div className="inline-flex items-center gap-2 rounded-xl bg-gray-900/90 px-3 py-2 text-xs text-white shadow-lg backdrop-blur">
                                <IoLocationSharp aria-hidden="true" />
                                <span className="font-medium">
                                    {zone.zone_name}
                                </span>
                            </div>
                        </div>
                    )}
                </motion.div>
            </div>
        </div>
    );
};

export default CreateOperationPage;
