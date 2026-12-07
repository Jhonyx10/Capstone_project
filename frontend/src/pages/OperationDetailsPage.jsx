import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
    IoArrowBack,
    IoAddCircleOutline,
    IoLocationOutline,
    IoCalendarOutline,
    IoLayersOutline,
    IoPulseOutline,
    IoPauseCircleOutline,
    IoRemoveCircleOutline,
    IoSearchOutline,
    IoWarningOutline,
    IoMapOutline,
} from "react-icons/io5";
import OperationMap from "../components/map/OperationMap";
import AreaForm from "../components/operations/AreaForm";
import AreaPersonnelPanel from "../components/operations/AreaPersonnelPanel";
import StatusBadge, {
    OPERATION_STATUSES,
} from "../components/operations/StatusBadge";
import OperationDetailsSkeleton, {
    Bone,
    AreaRowSkeleton,
} from "../components/operations/OperationDetailsSkeleton";
import useOperations from "../hooks/useOperations";
import useAreas from "../hooks/useAreas";
import useAppState from "../store/useAppState";
import MapStyleSwitch from "../components/map/MapStyleSwitch";
import { getStyleOptions, defaultStyleKey } from "../components/map/mapStyles";
import useVolunteers from "../hooks/useVolunteers"; // <-- swap for your tanod roster hook
import SightingsLayer from "../components/map/SightingsLayer";
import useWatchListEntry from "../hooks/useWatchListEntry";
import WatchListCard from "../components/operations/WatchListCard";
import { getApiError } from "../functions/OperationApi";
import { round8 } from "../functions/geo";
import { fadeIn, rowFade } from "../utils/motion"; // <-- adjust to where your helpers live

const CARD =
    "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900";

const FIELD =
    "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 cursor-pointer";

// Full class strings so Tailwind can see them.
const TONES = {
    gray: {
        icon: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
        bar: "bg-gray-400",
    },
    green: {
        icon: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400",
        bar: "bg-green-500",
    },
    amber: {
        icon: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400",
        bar: "bg-amber-500",
    },
    slate: {
        icon: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
        bar: "bg-slate-400",
    },
};

// How well staffed an area is, at a glance.
const staffing = (active, capacity) => {
    if (!(capacity > 0))
        return {
            label: "No limit",
            text: "text-gray-500 dark:text-gray-400",
            bar: "bg-green-500",
            pct: 0,
        };
    const pct = Math.min(100, Math.round((active / capacity) * 100));
    if (active >= capacity)
        return {
            label: "Fully staffed",
            text: "text-green-600 dark:text-green-400",
            bar: "bg-green-500",
            pct,
        };
    if (active === 0)
        return {
            label: "Unstaffed",
            text: "text-red-500 dark:text-red-400",
            bar: "bg-red-500",
            pct,
        };
    return {
        label: `Needs ${capacity - active} more`,
        text: "text-amber-600 dark:text-amber-400",
        bar: "bg-amber-500",
        pct,
    };
};

const OperationDetailsPage = () => {
    const { operationId } = useParams();
    const navigate = useNavigate();

    const {
        details,
        setStatus,
        update,
        personnel: operationPersonnel,
    } = useOperations({ operationId });

    const {
        areas,
        create: createArea,
        remove: removeArea,
    } = useAreas(operationId);

    // each item needs an `id` and a name (`name` or `first_name` + `last_name`)
    const { data: tanods = [] } = useVolunteers();

    const people = operationPersonnel.data ?? [];
    const assignedUserIds = people.map((p) => p.user_id);
    const countBy = (s) => people.filter((p) => p.status === s).length;

    const operation = details.data;
    const areaList = areas.data ?? [];

    const [selectedAreaId, setSelectedAreaId] = useState(null);
    const [adding, setAdding] = useState(false);
    const [draftPoint, setDraftPoint] = useState(null);
    const [draftGeofence, setDraftGeofence] = useState(null);
    const [pinning, setPinning] = useState(false);
    const [resetKey, setResetKey] = useState(0);
    const [areaError, setAreaError] = useState("");
    const [query, setQuery] = useState("");
    const [selectedSightingId, setSelectedSightingId] = useState(null);

    // basemap switcher: follows the app's light/dark mode until one is picked
    const { map_styles, darkMode } = useAppState();
    const styleOptions = useMemo(
        () => getStyleOptions(map_styles),
        [map_styles]
    );
    const [mapStyleKey, setMapStyleKey] = useState(null);
    const activeStyleKey =
        mapStyleKey ?? defaultStyleKey(styleOptions, darkMode);

    // the linked watch list entry (with its sightings), loaded from watch_list_id
    const { data: watchList, isLoading: watchListLoading } = useWatchListEntry(
        operation?.watch_list_id
    );
    const sightings = watchList?.sightings ?? [];
    const sightingsLoading = watchListLoading;
    // sightings are always shown on the map when the operation has a linked
    // watch list (no toggle)
    const showSightings =
        Boolean(operation?.watch_list_id) &&
        (watchListLoading || Boolean(watchList));

    const filteredAreas = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q
            ? areaList.filter((a) => a.name?.toLowerCase().includes(q))
            : areaList;
    }, [areaList, query]);

    const selectedArea = areaList.find((a) => a.id === selectedAreaId) ?? null;
    const focus = selectedArea
        ? {
              latitude: selectedArea.latitude,
              longitude: selectedArea.longitude,
              zoom: 17,
          }
        : null;

    const resetDraft = () => {
        setDraftPoint(null);
        setDraftGeofence(null);
        setPinning(false);
        setAreaError("");
        setResetKey((k) => k + 1); // clears the polygon on the map
    };

    const startAdding = () => {
        setSelectedAreaId(null);
        resetDraft();
        setAdding(true);
    };

    const cancelAdding = () => {
        resetDraft();
        setAdding(false);
    };

    const handlePoint = (p) => {
        setDraftPoint(p);
        setPinning(false);
    };

    const handleCreateArea = async ({ name, capacity }) => {
        setAreaError("");
        try {
            const area = await createArea.mutateAsync({
                name,
                capacity,
                latitude: round8(draftPoint.lat),
                longitude: round8(draftPoint.lng),
                geofence: draftGeofence,
            });
            resetDraft();
            setAdding(false);
            setSelectedAreaId(area.id);
        } catch (err) {
            // e.g. "The area must be located inside the operation geofence."
            setAreaError(getApiError(err, "Could not create the area."));
        }
    };

    const handleDeleteArea = async () => {
        if (!selectedArea) return;
        if (
            !window.confirm(
                `Delete "${selectedArea.name}" and its assignments?`
            )
        )
            return;
        await removeArea.mutateAsync({ areaId: selectedArea.id });
        setSelectedAreaId(null);
    };

    if (details.isLoading) return <OperationDetailsSkeleton />;

    if (details.isError || !operation)
        return (
            <div className="p-6">
                <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/50 dark:bg-red-950/30">
                    <IoWarningOutline
                        size={28}
                        className="mx-auto mb-2 text-red-500"
                        aria-hidden="true"
                    />
                    <p className="text-sm font-medium text-red-600 dark:text-red-400">
                        Failed to load this operation.
                    </p>
                    <button
                        onClick={() => navigate("/operations")}
                        className="mt-4 inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white cursor-pointer"
                    >
                        <IoArrowBack aria-hidden="true" /> Back to operations
                    </button>
                </div>
            </div>
        );

    const statsLoading = areas.isLoading || operationPersonnel.isLoading;

    const stats = [
        {
            label: "Areas",
            value: areaList.length,
            icon: IoLayersOutline,
            tone: "gray",
        },
        {
            label: "Active",
            value: countBy("active"),
            icon: IoPulseOutline,
            tone: "green",
        },
        {
            label: "Standby",
            value: countBy("standby"),
            icon: IoPauseCircleOutline,
            tone: "amber",
        },
        {
            label: "Inactive",
            value: countBy("inactive"),
            icon: IoRemoveCircleOutline,
            tone: "slate",
        },
    ];

    const totalPeople = people.length;

    // Helper text floating over the map while drawing a new area.
    const drawHint = pinning
        ? "Click the map to drop the pin"
        : !draftPoint
        ? "Place a pin to set the area’s location"
        : !draftGeofence
        ? "Pin set. Draw the area boundary on the map"
        : "Boundary drawn. Review the details and save";

    return (
        <div className="mx-auto max-w-7xl p-4 sm:p-6">
            {/* Header */}
            <motion.header
                {...fadeIn()}
                className={`${CARD} relative mb-5 overflow-hidden bg-gradient-to-br from-green-50 via-white to-white p-5 dark:from-green-900/20 dark:via-gray-900 dark:to-gray-900 sm:p-6`}
            >
                <button
                    onClick={() => navigate("/operations")}
                    className="mb-4 inline-flex items-center gap-1 text-sm text-gray-500 transition hover:text-gray-800 dark:text-gray-400 dark:hover:text-white cursor-pointer"
                >
                    <IoArrowBack aria-hidden="true" /> Operations
                </button>

                <div className="flex flex-wrap items-end justify-between gap-5">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="truncate text-2xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
                                {operation.name}
                            </h1>
                            <StatusBadge status={operation.status} />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/70 px-2.5 py-1 text-gray-600 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-300">
                                <IoLocationOutline aria-hidden="true" />
                                {operation.zone?.zone_name ?? "No zone"}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white/70 px-2.5 py-1 text-gray-600 dark:border-gray-700 dark:bg-gray-800/60 dark:text-gray-300">
                                <IoCalendarOutline aria-hidden="true" />
                                {operation.event_date
                                    ? new Date(
                                          `${operation.event_date}T00:00:00`
                                      ).toLocaleDateString(undefined, {
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                      })
                                    : "No date set"}
                            </span>
                        </div>

                        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                            Draw areas on the map, then station personnel in
                            them.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                        <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            Event date
                            <input
                                type="date"
                                value={operation.event_date ?? ""}
                                onChange={(e) =>
                                    update.mutate({
                                        operationId: operation.id,
                                        form: {
                                            event_date: e.target.value || null,
                                        },
                                    })
                                }
                                className={FIELD}
                            />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                            Status
                            <select
                                value={operation.status}
                                onChange={(e) =>
                                    setStatus.mutate({
                                        operationId: operation.id,
                                        status: e.target.value,
                                    })
                                }
                                className={`${FIELD} capitalize`}
                            >
                                {OPERATION_STATUSES.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>
                </div>

                {!operation.geofence && (
                    <div className="mt-4 inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-400">
                        <IoWarningOutline aria-hidden="true" />
                        This operation has no geofence, so areas can be placed
                        anywhere.
                    </div>
                )}
            </motion.header>

            {/* Stats */}
            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map(({ label, value, icon: Icon, tone }, i) => (
                    <motion.div
                        key={label}
                        {...rowFade(i)}
                        className={`${CARD} flex items-center gap-3 px-4 py-3`}
                    >
                        <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONES[tone].icon}`}
                        >
                            <Icon size={20} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                {label}
                            </p>
                            <div className="text-2xl font-semibold leading-tight text-gray-900 dark:text-white">
                                {statsLoading ? (
                                    <Bone className="mt-1 h-7 w-10" />
                                ) : (
                                    value
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Personnel split bar */}
            {!statsLoading && totalPeople > 0 && (
                <motion.div
                    {...fadeIn(0.05)}
                    className="mb-5"
                    role="img"
                    aria-label={`${countBy("active")} active, ${countBy(
                        "standby"
                    )} standby, ${countBy("inactive")} inactive`}
                >
                    <div className="flex h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                        {[
                            ["active", TONES.green.bar],
                            ["standby", TONES.amber.bar],
                            ["inactive", TONES.slate.bar],
                        ].map(([s, bar]) => (
                            <div
                                key={s}
                                className={`${bar} transition-all`}
                                style={{
                                    width: `${
                                        (countBy(s) / totalPeople) * 100
                                    }%`,
                                }}
                            />
                        ))}
                    </div>
                    <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                        {totalPeople} personnel assigned across this operation
                    </p>
                </motion.div>
            )}

            {/* Map + side column */}
            <div className="grid gap-4 lg:grid-cols-[1fr_390px]">
                <div className="flex min-w-0 flex-col gap-2">
                    <MapStyleSwitch
                        options={styleOptions}
                        value={activeStyleKey}
                        onChange={setMapStyleKey}
                    />
                    <motion.div
                        {...fadeIn(0.1)}
                        className={`${CARD} relative h-[420px] overflow-hidden lg:h-[660px]`}
                    >
                        <OperationMap
                            styleKey={activeStyleKey}
                            operationGeofence={operation.geofence}
                            areas={areaList}
                            selectedAreaId={selectedAreaId}
                            onSelectArea={(id) =>
                                !adding && setSelectedAreaId(id)
                            }
                            onDraftGeofenceChange={
                                adding ? setDraftGeofence : undefined
                            }
                            resetKey={resetKey}
                            point={adding ? draftPoint : null}
                            onPointChange={adding ? handlePoint : undefined}
                            pinning={adding && pinning}
                            focus={focus}
                        >
                            {showSightings && (
                                <SightingsLayer
                                    sightings={sightings}
                                    selectedId={selectedSightingId}
                                    // don't let marker clicks compete with dropping the area pin
                                    onSelect={(id) =>
                                        !pinning && setSelectedSightingId(id)
                                    }
                                />
                            )}
                        </OperationMap>

                        {showSightings && (
                            <div
                                className={`pointer-events-none absolute left-3 rounded-xl bg-gray-900/90 px-3 py-2 text-xs text-white shadow-lg backdrop-blur ${
                                    adding ? "bottom-3" : "top-3"
                                }`}
                            >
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

                        {/* Floating map overlays */}
                        {adding && (
                            <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center px-3">
                                <div className="inline-flex items-center gap-2 rounded-full bg-gray-900/90 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur">
                                    <span className="relative flex h-2 w-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                                        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-400" />
                                    </span>
                                    {drawHint}
                                </div>
                            </div>
                        )}

                        {!adding && selectedArea && (
                            <div className="pointer-events-none absolute bottom-3 left-3 max-w-[70%]">
                                <div className="inline-flex items-center gap-2 rounded-xl bg-gray-900/90 px-3 py-2 text-xs text-white shadow-lg backdrop-blur">
                                    <IoMapOutline aria-hidden="true" />
                                    <span className="truncate font-medium">
                                        {selectedArea.name}
                                    </span>
                                    <span className="text-gray-300">
                                        {selectedArea.active_personnel_count}/
                                        {selectedArea.capacity > 0
                                            ? selectedArea.capacity
                                            : "∞"}
                                    </span>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>

                <div className="hide-scrollbar flex flex-col gap-4 lg:max-h-[660px] lg:overflow-y-auto">
                    {adding ? (
                        <AreaForm
                            point={draftPoint}
                            geofence={draftGeofence}
                            pinning={pinning}
                            onTogglePin={() => setPinning((p) => !p)}
                            onCancel={cancelAdding}
                            onSubmit={handleCreateArea}
                            submitting={createArea.isPending}
                            error={areaError}
                            operationGeofence={operation.geofence}
                        />
                    ) : (
                        <>
                            <WatchListCard
                                watchListId={operation.watch_list_id}
                                watchList={watchList}
                                loading={watchListLoading}
                            />

                            <motion.section
                                {...fadeIn(0.15)}
                                className={`${CARD} p-4`}
                            >
                                <div className="mb-3 flex items-center justify-between">
                                    <h2 className="font-semibold text-gray-900 dark:text-white">
                                        Areas
                                        <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                            {areas.isLoading
                                                ? "…"
                                                : areaList.length}
                                        </span>
                                    </h2>
                                    <button
                                        onClick={startAdding}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-green-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-gray-900 cursor-pointer"
                                    >
                                        <IoAddCircleOutline size={18} />
                                        Add area
                                    </button>
                                </div>

                                {areaList.length > 5 && (
                                    <div className="relative mb-3">
                                        <IoSearchOutline
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                            aria-hidden="true"
                                        />
                                        <input
                                            type="search"
                                            value={query}
                                            onChange={(e) =>
                                                setQuery(e.target.value)
                                            }
                                            placeholder="Search areas"
                                            aria-label="Search areas"
                                            className="w-full rounded-lg border border-gray-300 bg-white py-1.5 pl-9 pr-3 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                                        />
                                    </div>
                                )}

                                {areas.isLoading ? (
                                    <ul
                                        className="flex flex-col gap-2"
                                        aria-busy="true"
                                    >
                                        {[0, 1, 2].map((i) => (
                                            <AreaRowSkeleton key={i} />
                                        ))}
                                    </ul>
                                ) : areaList.length === 0 ? (
                                    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-gray-300 px-4 py-10 text-center dark:border-gray-700">
                                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
                                            <IoLocationOutline
                                                size={22}
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                            No areas yet
                                        </p>
                                        <p className="max-w-[16rem] text-xs text-gray-500 dark:text-gray-400">
                                            Add the first area to start
                                            stationing personnel.
                                        </p>
                                        <button
                                            onClick={startAdding}
                                            className="mt-1 text-xs font-medium text-green-600 hover:underline dark:text-green-400 cursor-pointer"
                                        >
                                            Add an area
                                        </button>
                                    </div>
                                ) : filteredAreas.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                                        No areas match “{query}”.
                                    </p>
                                ) : (
                                    <ul className="flex flex-col gap-2">
                                        {filteredAreas.map((area, i) => {
                                            const active =
                                                area.active_personnel_count;
                                            const hasLimit = area.capacity > 0;
                                            const s = staffing(
                                                active,
                                                area.capacity
                                            );
                                            const isSelected =
                                                area.id === selectedAreaId;

                                            return (
                                                <motion.li
                                                    key={area.id}
                                                    {...rowFade(i)}
                                                >
                                                    <button
                                                        onClick={() =>
                                                            setSelectedAreaId(
                                                                area.id
                                                            )
                                                        }
                                                        aria-pressed={
                                                            isSelected
                                                        }
                                                        className={`w-full cursor-pointer rounded-xl border px-3 py-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 ${
                                                            isSelected
                                                                ? "border-green-500 bg-green-50 ring-1 ring-green-500/30 dark:bg-green-900/20"
                                                                : "border-gray-200 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:border-gray-600 dark:hover:bg-gray-800"
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                                                                {area.name}
                                                            </span>
                                                            <span className="shrink-0 text-xs font-medium tabular-nums text-gray-700 dark:text-gray-200">
                                                                {active}
                                                                <span className="text-gray-400">
                                                                    {" "}
                                                                    /{" "}
                                                                    {hasLimit
                                                                        ? area.capacity
                                                                        : "∞"}
                                                                </span>
                                                            </span>
                                                        </div>

                                                        {hasLimit && (
                                                            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                                                                <div
                                                                    className={`h-full rounded-full transition-all ${s.bar}`}
                                                                    style={{
                                                                        width: `${s.pct}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                        )}
                                                        <p
                                                            className={`mt-1.5 text-[11px] ${s.text}`}
                                                        >
                                                            {s.label}
                                                        </p>
                                                    </button>
                                                </motion.li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </motion.section>

                            {selectedArea && (
                                <AreaPersonnelPanel
                                    key={selectedArea.id}
                                    area={selectedArea}
                                    candidates={tanods}
                                    assignedUserIds={assignedUserIds}
                                    onDeleteArea={handleDeleteArea}
                                    deleting={removeArea.isPending}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OperationDetailsPage;
