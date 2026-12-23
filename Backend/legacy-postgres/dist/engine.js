"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluate = exports.spec = exports.tier = exports.money = exports.pct = exports.d = void 0;
exports.input = input;
exports.tax = tax;
exports.pick = pick;
exports.report = report;
exports.screen = screen;
const decimal_js_1 = __importDefault(require("decimal.js"));
const zod_1 = require("zod");
const Num = decimal_js_1.default.clone({ precision: 65, rounding: decimal_js_1.default.ROUND_HALF_UP });
const d = (x) => new Num(x);
exports.d = d;
const zero = (0, exports.d)(0), one = (0, exports.d)(1);
// Strip only sub-tolerance residues from recurring tax division. Never round to paise here.
const clean = (v) => v.abs().lt('1e-40') ? zero : v;
function volume(fixed, contribution) {
    if (contribution.lte(0))
        return null;
    const count = (0, exports.d)(fixed).div(contribution).floor();
    return clean(count.times(contribution).minus(fixed)).gte(0) ? count : count.plus(1);
}
const pct = (x) => x.times(100);
exports.pct = pct;
const money = (x) => x === null ? null : x.toFixed(2);
exports.money = money;
const positiveText = zod_1.z.string().trim().min(1);
const amount = zod_1.z.string().regex(/^\d{1,12}(\.\d{1,6})?$/);
const price = zod_1.z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);
const fraction = zod_1.z.string().regex(/^(?:0(?:\.\d{1,10})?|1(?:\.0{1,10})?)$/);
const date = zod_1.z.string().date();
const creditFields = { gst: fraction, credit: fraction, invoice: zod_1.z.boolean() };
exports.tier = zod_1.z.object({
    id: positiveText, source: positiveText, revision: zod_1.z.number().int().positive(), from: date, until: date.nullable(),
    lo: price, hi: price.nullable(), minG: zod_1.z.number().int().nonnegative(), maxG: zod_1.z.number().int().positive().nullable(),
    priority: zod_1.z.number().int(), basis: zod_1.z.enum(['gross', 'net']), fixed: amount, rate: fraction, ...creditFields
}).strict().refine(t => (!t.until || t.until > t.from) && (!t.hi || (0, exports.d)(t.hi).gt(t.lo)) && (t.maxG === null || t.maxG > t.minG), 'Invalid fee interval');
const failure = zod_1.z.object({ prob: fraction, expense: amount, recovery: fraction, reimbursement: amount }).strict();
exports.spec = zod_1.z.object({
    name: positiveText, channel: positiveText, asOf: date, classification: zod_1.z.enum(['review', 'assumed', 'confirmed']),
    regime: zod_1.z.enum(['regular', 'composition', 'unregistered']), supply: zod_1.z.enum(['intra', 'inter']),
    sale: price, buy: price, saleGst: fraction, purchase: zod_1.z.object(creditFields).strict(), levy: fraction,
    requiredFees: zod_1.z.array(positiveText).min(1), fees: zod_1.z.record(zod_1.z.array(exports.tier)),
    billedGrams: zod_1.z.number().int().positive(), kept: fraction,
    returned: failure, rto: failure, lost: failure, cancelled: failure,
    adsPerOrder: amount, orders: zod_1.z.number().int().min(1).max(100000000), monthlyFixed: amount,
    target: fraction, priceCap: price, buyCap: price
}).strict();
const failures = ['returned', 'rto', 'lost', 'cancelled'];
function input(raw) {
    const p = exports.spec.parse(raw);
    if (p.classification === 'review')
        throw Error('Manual review: confirm classification before calculating');
    if (p.regime !== 'regular' && (p.supply === 'inter' || !(0, exports.d)(p.saleGst).isZero()))
        throw Error('Review seller eligibility and sales tax');
    if (p.regime !== 'composition' && !(0, exports.d)(p.levy).isZero())
        throw Error('Unexpected composition levy');
    if ((0, exports.d)(p.target).gte(1) || (0, exports.d)(p.sale).isZero() || (0, exports.d)(p.priceCap).lt(p.sale) || (0, exports.d)(p.buyCap).lt(p.buy))
        throw Error('Check price bounds or target');
    if (!failures.reduce((s, k) => s.plus(p[k].prob), (0, exports.d)(p.kept)).eq(1))
        throw Error('Outcome probabilities must total 100%');
    const keys = new Set(p.requiredFees);
    if (keys.size !== p.requiredFees.length || Object.keys(p.fees).some(k => !keys.has(k)))
        throw Error('Duplicate or undeclared fee component');
    const ids = new Set();
    for (const k of keys) {
        if (!Object.hasOwn(p.fees, k) || !p.fees[k].length)
            throw Error('Missing rate: ' + k);
        const rows = p.fees[k];
        for (const row of rows) {
            if (ids.has(row.id) || row.revision !== rows[0].revision)
                throw Error('Duplicate ID or mixed revisions');
            ids.add(row.id);
        }
    }
    return p;
}
function tax(value, rate, inclusive = true) {
    const base = inclusive ? (0, exports.d)(value).div(one.plus(rate)) : (0, exports.d)(value);
    const gross = inclusive ? (0, exports.d)(value) : base.times(one.plus(rate));
    return { gross, base, gst: gross.minus(base) };
}
function expense(p, x, terms, included) {
    const a = tax(x, terms.gst, included);
    const credit = p.regime === 'regular' && terms.invoice ? a.gst.times(terms.credit) : zero;
    return { ...a, credit, cost: a.gross.minus(credit) };
}
function pick(rows, price, day, g) {
    const hits = rows.filter(r => day >= r.from && (!r.until || day < r.until) && price.gte(r.lo) && (!r.hi || price.lt(r.hi)) && g >= r.minG && (r.maxG === null || g < r.maxG)).sort((a, b) => b.priority - a.priority);
    if (!hits.length)
        throw Error('Missing rate at ₹' + price);
    if (hits[1]?.priority === hits[0].priority)
        throw Error('Manual review: overlapping fee rules');
    return hits[0];
}
function forward(p, sale = (0, exports.d)(p.sale), buy = (0, exports.d)(p.buy)) {
    const out = tax(sale, p.saleGst), purchase = expense(p, buy, p.purchase, true);
    const lines = p.requiredFees.map(component => {
        const r = pick(p.fees[component], sale, p.asOf, p.billedGrams);
        const fee = (0, exports.d)(r.fixed).plus((r.basis === 'net' ? out.base : sale).times(r.rate));
        return { component, rule: r.id, ...expense(p, fee, r, false) };
    });
    const costs = lines.reduce((s, l) => s.plus(l.cost), zero);
    const credit = lines.reduce((s, l) => s.plus(l.credit), purchase.credit);
    const levy = out.base.times(p.levy);
    const kept = clean(out.base.minus(purchase.cost).minus(costs).minus(levy));
    const outcomes = { kept };
    let beforeAds = kept.times(p.kept);
    for (const k of failures) {
        const f = p[k];
        outcomes[k] = (0, exports.d)(f.reimbursement).minus(f.expense).minus(purchase.cost.times(one.minus(f.recovery)));
        beforeAds = beforeAds.plus(outcomes[k].times(f.prob));
    }
    const sales = out.base.times(p.kept), contribution = clean(beforeAds.minus(p.adsPerOrder));
    const overhead = (0, exports.d)(p.monthlyFixed).div(p.orders), profit = clean(contribution.minus(overhead));
    const monthly = clean(contribution.times(p.orders).minus(p.monthlyFixed));
    const margin = sales.gt(0) ? (0, exports.pct)(profit.div(sales)) : null;
    const slack = clean(profit.minus(sales.times(p.target)));
    const adLimit = beforeAds.minus(overhead).minus(sales.times(p.target));
    const split = p.supply === 'intra' ? { cgst: out.gst.div(2), sgst: out.gst.div(2), igst: zero } : { cgst: zero, sgst: zero, igst: out.gst };
    return { out, split, purchase, lines, costs, levy, credit, keptTaxDifference: out.gst.minus(credit), outcomes, beforeAds, sales, contribution, overhead, profit, monthly, margin, slack, adLimit,
        breakEvenOrders: volume(p.monthlyFixed, contribution),
        decision: profit.lt('-1e-40') ? 'Loss' : !margin ? 'No retained sales' : slack.lt('-1e-40') ? 'Below target' : 'Meets target under inputs' };
}
const evaluate = (raw) => forward(input(raw));
exports.evaluate = evaluate;
const paisa = (s) => (0, exports.d)(s).times(100).toNumber();
// Search each affine fee interval independently. Interpolate in integer paise,
// then verify both the boundary and adjacent tick with the full forward calculation.
function solve(p, mode, goal) {
    if ((0, exports.d)(p.kept).isZero())
        return null;
    const memo = new Map();
    function score(c) {
        const stored = memo.get(c);
        if (stored !== undefined)
            return stored;
        const v = (0, exports.d)(c).div(100);
        const x = mode === 'sale' ? forward(p, v) : forward(p, (0, exports.d)(p.sale), v);
        const delta = clean(x.profit.minus(x.sales.times(goal)));
        memo.set(c, delta);
        return delta;
    }
    function boundary(start, end) {
        // start is the preferred limit. For purchase the search runs high to low.
        const s = score(start);
        if (s.gte(0))
            return start;
        const e = score(end);
        if (e.lt(0))
            return null;
        const sign = Math.sign(end - start), width = Math.abs(end - start);
        const guess = s.neg().times(width).div(e.minus(s)).ceil().clamp(1, width).toNumber();
        const c = start + sign * guess;
        if (score(c).gte(0) && score(c - sign).lt(0))
            return c;
        let a = 0, b = width;
        while (b - a > 1) {
            const mid = Math.floor((a + b) / 2);
            if (score(start + sign * mid).gte(0))
                b = mid;
            else
                a = mid;
        }
        return start + sign * b;
    }
    if (mode === 'buy') {
        const c = boundary(paisa(p.buyCap), 0);
        return c === null ? null : (0, exports.d)(c).div(100);
    }
    const end = paisa(p.priceCap) + 1;
    const cuts = new Set([1, end]);
    for (const rows of Object.values(p.fees))
        for (const r of rows)
            for (const edge of [r.lo, r.hi]) {
                if (edge && paisa(edge) > 1 && paisa(edge) < end)
                    cuts.add(paisa(edge));
            }
    const points = [...cuts].sort((a, b) => a - b);
    for (let i = 1; i < points.length; i++) {
        const c = boundary(points[i - 1], points[i] - 1);
        if (c !== null)
            return (0, exports.d)(c).div(100);
    }
    return null;
}
function report(raw) {
    const p = input(raw), result = forward(p);
    const issues = [];
    function search(mode, goal) {
        try {
            return solve(p, mode, goal);
        }
        catch (e) {
            issues.push(String(e));
            return null;
        }
    }
    const breakEven = search('sale', '0'), targetSale = search('sale', p.target), maxBuy = search('buy', p.target);
    return { status: 'estimate', issues: [...new Set(issues)], ...result, breakEven, targetSale, maxBuy,
        maxBuyAtCap: maxBuy?.eq(p.buyCap) ?? false,
        discountToTarget: targetSale && targetSale.lte(p.sale) ? (0, exports.d)(p.sale).minus(targetSale) : null };
}
function screen(raw) {
    try {
        return report(raw);
    }
    catch (e) {
        return { status: 'blocked', issues: [String(e)] };
    }
}
