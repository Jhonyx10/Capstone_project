import { IoLayersOutline } from "react-icons/io5";

// Segmented control for choosing the basemap. Sits above the map.
// Renders nothing when there is only one style to choose from.
const MapStyleSwitch = ({ options = [], value, onChange }) => {
    if (options.length < 2) return null;

    return (
        <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                <IoLayersOutline size={16} aria-hidden="true" />
                Map style
            </span>
            <div
                role="radiogroup"
                aria-label="Map style"
                className="inline-flex max-w-full overflow-x-auto rounded-lg border border-gray-200 bg-white p-0.5 shadow-sm dark:border-gray-700 dark:bg-gray-900"
            >
                {options.map((o) => {
                    const active = o.key === value;
                    return (
                        <button
                            key={o.key}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onChange(o.key)}
                            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-green-400 ${
                                active
                                    ? "bg-green-600 text-white shadow-sm"
                                    : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                            }`}
                        >
                            {o.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default MapStyleSwitch;
