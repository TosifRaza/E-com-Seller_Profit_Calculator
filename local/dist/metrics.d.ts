export declare function shipping(cm: [string, string, string], kg: string, divisor: string, minimum: string, step: string): {
    volume: import("decimal.js").Decimal;
    basis: import("decimal.js").Decimal;
    charged: import("decimal.js").Decimal;
};
export declare function withholding(params: {
    netTaxable: string;
    grossBase: string;
    yearGross: string;
    individualOrHuf: boolean;
    validId: boolean;
    tcsRate: string;
    tdsRate: string;
    limit: string;
}): {
    tcs: import("decimal.js").Decimal;
    tds: import("decimal.js").Decimal;
    exempt: boolean;
};
export declare function bank(events: {
    id: string;
    amount: string;
}[]): import("decimal.js").Decimal;
export declare function landed(batch: string, usable: number): import("decimal.js").Decimal;
export declare function ads(spend: string, sales: string, orders: number): {
    blended: import("decimal.js").Decimal | null;
    acos: import("decimal.js").Decimal | null;
    roas: import("decimal.js").Decimal | null;
};
export declare function funding(flows: string[]): import("decimal.js").Decimal;
