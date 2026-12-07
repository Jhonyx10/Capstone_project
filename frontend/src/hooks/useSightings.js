import { useQuery } from "@tanstack/react-query";
import useAppState from "../store/useAppState";
import { getWatchList } from "../functions/WatchListApi";

const useSightings = (watchListId, { enabled = true } = {}) => {
    const { base_url, token } = useAppState();

    return useQuery({
        queryKey: ["watch-list", watchListId, "sightings"],
        queryFn: async () => {
            const watchList = await getWatchList({
                base_url,
                token,
                id: watchListId,
            });
            return watchList.sightings ?? [];
        },
        enabled: enabled && Boolean(watchListId),
    });
};

export default useSightings;
