import { useMemo } from "react";

import useTranslation from "hooks/use-translation";
import calculateMinutesAgo from "utils/calculate-minutes-ago";

/** Compact relative time for an ISO date: `3m`, `2h`, `4d`. */
const useTimeAgo = (isoDate: string): string => {
  const { t } = useTranslation();

  return useMemo(() => {
    const date = new Date(isoDate);
    const minutesAgo = calculateMinutesAgo(date.getTime());

    if (minutesAgo < 60) {
      return t("General/Time/Minutes", { count: minutesAgo });
    }

    const hoursAgo = Math.floor(minutesAgo / 60);

    if (hoursAgo < 24) {
      return t("General/Time/Hours", { count: hoursAgo });
    }

    return t("General/Time/Days", { count: Math.floor(hoursAgo / 24) });
  }, [isoDate, t]);
};

export default useTimeAgo;
