import Decimal from 'decimal.js';
import { z } from 'zod';
export declare const d: (x: Decimal.Value) => Decimal;
export declare const pct: (x: Decimal) => Decimal;
export declare const money: (x: Decimal | null) => string | null;
export declare const tier: z.ZodEffects<z.ZodObject<{
    gst: z.ZodString;
    credit: z.ZodString;
    invoice: z.ZodBoolean;
    id: z.ZodString;
    source: z.ZodString;
    revision: z.ZodNumber;
    from: z.ZodString;
    until: z.ZodNullable<z.ZodString>;
    lo: z.ZodString;
    hi: z.ZodNullable<z.ZodString>;
    minG: z.ZodNumber;
    maxG: z.ZodNullable<z.ZodNumber>;
    priority: z.ZodNumber;
    basis: z.ZodEnum<["gross", "net"]>;
    fixed: z.ZodString;
    rate: z.ZodString;
}, "strict", z.ZodTypeAny, {
    id: string;
    source: string;
    revision: number;
    from: string;
    until: string | null;
    lo: string;
    hi: string | null;
    minG: number;
    maxG: number | null;
    priority: number;
    basis: "gross" | "net";
    fixed: string;
    rate: string;
    gst: string;
    credit: string;
    invoice: boolean;
}, {
    id: string;
    source: string;
    revision: number;
    from: string;
    until: string | null;
    lo: string;
    hi: string | null;
    minG: number;
    maxG: number | null;
    priority: number;
    basis: "gross" | "net";
    fixed: string;
    rate: string;
    gst: string;
    credit: string;
    invoice: boolean;
}>, {
    id: string;
    source: string;
    revision: number;
    from: string;
    until: string | null;
    lo: string;
    hi: string | null;
    minG: number;
    maxG: number | null;
    priority: number;
    basis: "gross" | "net";
    fixed: string;
    rate: string;
    gst: string;
    credit: string;
    invoice: boolean;
}, {
    id: string;
    source: string;
    revision: number;
    from: string;
    until: string | null;
    lo: string;
    hi: string | null;
    minG: number;
    maxG: number | null;
    priority: number;
    basis: "gross" | "net";
    fixed: string;
    rate: string;
    gst: string;
    credit: string;
    invoice: boolean;
}>;
export declare const spec: z.ZodObject<{
    name: z.ZodString;
    channel: z.ZodString;
    asOf: z.ZodString;
    classification: z.ZodEnum<["review", "assumed", "confirmed"]>;
    regime: z.ZodEnum<["regular", "composition", "unregistered"]>;
    supply: z.ZodEnum<["intra", "inter"]>;
    sale: z.ZodString;
    buy: z.ZodString;
    saleGst: z.ZodString;
    purchase: z.ZodObject<{
        gst: z.ZodString;
        credit: z.ZodString;
        invoice: z.ZodBoolean;
    }, "strict", z.ZodTypeAny, {
        gst: string;
        credit: string;
        invoice: boolean;
    }, {
        gst: string;
        credit: string;
        invoice: boolean;
    }>;
    levy: z.ZodString;
    requiredFees: z.ZodArray<z.ZodString, "many">;
    fees: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodEffects<z.ZodObject<{
        gst: z.ZodString;
        credit: z.ZodString;
        invoice: z.ZodBoolean;
        id: z.ZodString;
        source: z.ZodString;
        revision: z.ZodNumber;
        from: z.ZodString;
        until: z.ZodNullable<z.ZodString>;
        lo: z.ZodString;
        hi: z.ZodNullable<z.ZodString>;
        minG: z.ZodNumber;
        maxG: z.ZodNullable<z.ZodNumber>;
        priority: z.ZodNumber;
        basis: z.ZodEnum<["gross", "net"]>;
        fixed: z.ZodString;
        rate: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }>, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }>, "many">>;
    billedGrams: z.ZodNumber;
    kept: z.ZodString;
    returned: z.ZodObject<{
        prob: z.ZodString;
        expense: z.ZodString;
        recovery: z.ZodString;
        reimbursement: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }>;
    rto: z.ZodObject<{
        prob: z.ZodString;
        expense: z.ZodString;
        recovery: z.ZodString;
        reimbursement: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }>;
    lost: z.ZodObject<{
        prob: z.ZodString;
        expense: z.ZodString;
        recovery: z.ZodString;
        reimbursement: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }>;
    cancelled: z.ZodObject<{
        prob: z.ZodString;
        expense: z.ZodString;
        recovery: z.ZodString;
        reimbursement: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }, {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    }>;
    adsPerOrder: z.ZodString;
    orders: z.ZodNumber;
    monthlyFixed: z.ZodString;
    target: z.ZodString;
    priceCap: z.ZodString;
    buyCap: z.ZodString;
}, "strict", z.ZodTypeAny, {
    name: string;
    channel: string;
    asOf: string;
    classification: "review" | "assumed" | "confirmed";
    regime: "regular" | "composition" | "unregistered";
    supply: "intra" | "inter";
    sale: string;
    buy: string;
    saleGst: string;
    purchase: {
        gst: string;
        credit: string;
        invoice: boolean;
    };
    levy: string;
    requiredFees: string[];
    fees: Record<string, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }[]>;
    billedGrams: number;
    kept: string;
    returned: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    rto: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    lost: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    cancelled: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    adsPerOrder: string;
    orders: number;
    monthlyFixed: string;
    target: string;
    priceCap: string;
    buyCap: string;
}, {
    name: string;
    channel: string;
    asOf: string;
    classification: "review" | "assumed" | "confirmed";
    regime: "regular" | "composition" | "unregistered";
    supply: "intra" | "inter";
    sale: string;
    buy: string;
    saleGst: string;
    purchase: {
        gst: string;
        credit: string;
        invoice: boolean;
    };
    levy: string;
    requiredFees: string[];
    fees: Record<string, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }[]>;
    billedGrams: number;
    kept: string;
    returned: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    rto: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    lost: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    cancelled: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    adsPerOrder: string;
    orders: number;
    monthlyFixed: string;
    target: string;
    priceCap: string;
    buyCap: string;
}>;
export type Input = z.infer<typeof spec>;
export type Tier = z.infer<typeof tier>;
export declare function input(raw: unknown): {
    name: string;
    channel: string;
    asOf: string;
    classification: "review" | "assumed" | "confirmed";
    regime: "regular" | "composition" | "unregistered";
    supply: "intra" | "inter";
    sale: string;
    buy: string;
    saleGst: string;
    purchase: {
        gst: string;
        credit: string;
        invoice: boolean;
    };
    levy: string;
    requiredFees: string[];
    fees: Record<string, {
        id: string;
        source: string;
        revision: number;
        from: string;
        until: string | null;
        lo: string;
        hi: string | null;
        minG: number;
        maxG: number | null;
        priority: number;
        basis: "gross" | "net";
        fixed: string;
        rate: string;
        gst: string;
        credit: string;
        invoice: boolean;
    }[]>;
    billedGrams: number;
    kept: string;
    returned: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    rto: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    lost: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    cancelled: {
        prob: string;
        expense: string;
        recovery: string;
        reimbursement: string;
    };
    adsPerOrder: string;
    orders: number;
    monthlyFixed: string;
    target: string;
    priceCap: string;
    buyCap: string;
};
export declare function tax(value: Decimal.Value, rate: Decimal.Value, inclusive?: boolean): {
    gross: Decimal;
    base: Decimal;
    gst: Decimal;
};
export declare function pick(rows: Tier[], price: Decimal, day: string, g: number): {
    id: string;
    source: string;
    revision: number;
    from: string;
    until: string | null;
    lo: string;
    hi: string | null;
    minG: number;
    maxG: number | null;
    priority: number;
    basis: "gross" | "net";
    fixed: string;
    rate: string;
    gst: string;
    credit: string;
    invoice: boolean;
};
export declare const evaluate: (raw: unknown) => {
    out: {
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    split: {
        cgst: Decimal;
        sgst: Decimal;
        igst: Decimal;
    };
    purchase: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    lines: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
        component: string;
        rule: string;
    }[];
    costs: Decimal;
    levy: Decimal;
    credit: Decimal;
    keptTaxDifference: Decimal;
    outcomes: Record<string, Decimal>;
    beforeAds: Decimal;
    sales: Decimal;
    contribution: Decimal;
    overhead: Decimal;
    profit: Decimal;
    monthly: Decimal;
    margin: Decimal | null;
    slack: Decimal;
    adLimit: Decimal;
    breakEvenOrders: Decimal | null;
    decision: string;
};
export declare function report(raw: unknown): {
    breakEven: Decimal | null;
    targetSale: Decimal | null;
    maxBuy: Decimal | null;
    maxBuyAtCap: boolean;
    discountToTarget: Decimal | null;
    out: {
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    split: {
        cgst: Decimal;
        sgst: Decimal;
        igst: Decimal;
    };
    purchase: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    lines: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
        component: string;
        rule: string;
    }[];
    costs: Decimal;
    levy: Decimal;
    credit: Decimal;
    keptTaxDifference: Decimal;
    outcomes: Record<string, Decimal>;
    beforeAds: Decimal;
    sales: Decimal;
    contribution: Decimal;
    overhead: Decimal;
    profit: Decimal;
    monthly: Decimal;
    margin: Decimal | null;
    slack: Decimal;
    adLimit: Decimal;
    breakEvenOrders: Decimal | null;
    decision: string;
    status: "estimate";
    issues: string[];
};
export declare function screen(raw: unknown): {
    breakEven: Decimal | null;
    targetSale: Decimal | null;
    maxBuy: Decimal | null;
    maxBuyAtCap: boolean;
    discountToTarget: Decimal | null;
    out: {
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    split: {
        cgst: Decimal;
        sgst: Decimal;
        igst: Decimal;
    };
    purchase: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
    };
    lines: {
        credit: Decimal;
        cost: Decimal;
        gross: Decimal;
        base: Decimal;
        gst: Decimal;
        component: string;
        rule: string;
    }[];
    costs: Decimal;
    levy: Decimal;
    credit: Decimal;
    keptTaxDifference: Decimal;
    outcomes: Record<string, Decimal>;
    beforeAds: Decimal;
    sales: Decimal;
    contribution: Decimal;
    overhead: Decimal;
    profit: Decimal;
    monthly: Decimal;
    margin: Decimal | null;
    slack: Decimal;
    adLimit: Decimal;
    breakEvenOrders: Decimal | null;
    decision: string;
    status: "estimate";
    issues: string[];
} | {
    status: "blocked";
    issues: string[];
};
