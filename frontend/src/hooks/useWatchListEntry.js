import { useQuery } from "@tanstack/react-query";
import useAppState from "../store/useAppState";
import { getWatchList } from "../functions/WatchListApi";

// One watch list entry. For staff the API also returns its `sightings`.
const useWatchListEntry = (id, { enabled = true } = {}) => {
    const { base_url, token } = useAppState();

    return useQuery({
        queryKey: ["watch-list", id],
        queryFn: () => getWatchList({ base_url, token, id }),
        enabled: enabled && Boolean(id),
    });
};

export default useWatchListEntry;
