import { useEffect, useState } from "react";

import api from "./api";

const NAMES = { CHRISTMAS: "Christmas sale", NEW_YEAR: "New Year sale" };

// Asked once per page load and shared by every component
let request = null;

const loadSale = () => {
    request ??= api.get("/products/sale")
        .then(({ data }) => (data?.percent > 0 && NAMES[data.theme]
            ? { ...data, name: NAMES[data.theme] }
            : null))
        .catch(() => {
            request = null; // try again on the next page
            return null;
        });
    return request;
};

// { percent, theme, name, lastDay } while a sale is on, otherwise null.
// The server decides, so the decorations and the prices always agree.
export function useSale() {
    const [sale, setSale] = useState(null);

    useEffect(() => {
        let current = true;
        loadSale().then((result) => current && setSale(result));
        return () => {
            current = false;
        };
    }, []);

    return sale;
}
