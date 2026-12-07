// hooks/useWatchLists.js
import { useQuery } from "@tanstack/react-query";
import useAppState from "../store/useAppState";
import { getWatchLists } from "../functions/WatchListApi"; // wherever that file lives

const useWatchLists = (filters = {}) => {
    const { base_url, token } = useAppState();
    return useQuery({
        queryKey: ["watch-lists", filters],
        queryFn: () => getWatchLists({ base_url, token, filters }),
    });
};

export default useWatchLists;
