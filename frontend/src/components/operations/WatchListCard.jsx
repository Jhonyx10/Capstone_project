import {
    IoCarOutline,
    IoPersonOutline,
    IoWarningOutline,
} from "react-icons/io5";
import { formatDateTime } from "../WatchListUi";

const CARD =
    "rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900";

// Shows the watch list linked to an operation (set when the operation was
// created): its details and sighting count. Its sightings are always shown
// on the operation map.
// Renders nothing when the operation has no linked watch list.
const WatchListCard = ({
    watchListId, // operation.watch_list_id
    watchList, // the loaded entry (with `sightings` for staff)
    loading = false,
}) => {
    if (!watchListId) return null;

    const sightings = watchList?.sightings ?? [];
    const lastSeen = sightings.reduce((latest, s) => {
        const t = new Date(s.created_at).getTime();
        return Number.isFinite(t) && t > latest ? t : latest;
    }, 0);

    const TypeIcon =
        watchList?.type === "vehicle" ? IoCarOutline : IoPersonOutline;

    return (
        <section className={`${CARD} p-4`}>
            <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 dark:text-white">
                    Watch list
                </h2>
                {watchList?.status && (
                    <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            watchList.status === "active"
                                ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400"
                                : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                        }`}
                    >
                        {watchList.status}
                    </span>
                )}
            </div>

            {loading ? (
                <div className="flex animate-pulse gap-3" aria-busy="true">
                    <div className="h-14 w-14 rounded-lg bg-gray-200 dark:bg-gray-800" />
                    <div className="flex-1 space-y-2">
                        <div className="h-3 w-2/3 rounded bg-gray-200 dark:bg-gray-800" />
                        <div className="h-3 w-full rounded bg-gray-200 dark:bg-gray-800" />
                    </div>
                </div>
            ) : !watchList ? (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400">
                    <IoWarningOutline
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                    />
                    Couldn’t load the linked watch list entry. It may have been
                    deleted.
                </div>
            ) : (
                <div className="flex flex-col gap-3">
                    <div className="flex gap-3">
                        {watchList.image_url ? (
                            <img
                                src={watchList.image_url}
                                alt={watchList.identifier}
                                className="h-14 w-14 shrink-0 rounded-lg object-cover"
                            />
                        ) : (
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                                <TypeIcon size={24} aria-hidden="true" />
                            </span>
                        )}
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                                {watchList.type === "vehicle"
                                    ? "Vehicle"
                                    : "Person"}
                                : {watchList.identifier}
                            </p>
                            {watchList.details && (
                                <p className="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">
                                    {watchList.details}
                                </p>
                            )}
                        </div>
                    </div>

                    {watchList.reason && (
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                            <span className="font-medium">Reason: </span>
                            {watchList.reason}
                        </p>
                    )}

                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        {sightings.length} sighting
                        {sightings.length === 1 ? "" : "s"}
                        {lastSeen > 0 &&
                            ` · Last seen ${formatDateTime(
                                new Date(lastSeen).toISOString()
                            )}`}
                    </p>
                </div>
            )}
        </section>
    );
};

export default WatchListCard;
