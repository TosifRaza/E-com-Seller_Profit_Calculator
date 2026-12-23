"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shipping = shipping;
exports.withholding = withholding;
exports.bank = bank;
exports.landed = landed;
exports.ads = ads;
exports.funding = funding;
const engine_1 = require("./engine");
function positive(x, nonzero = false) {
    if (!/^\d{1,15}(\.\d{1,10})?$/.test(x) || nonzero && (0, engine_1.d)(x).isZero())
        throw Error('Invalid nonnegative decimal');
    return (0, engine_1.d)(x);
}
const fraction = (x) => { if (positive(x).gt(1))
    throw Error('Invalid rate'); return (0, engine_1.d)(x); };
function shipping(cm, kg, divisor, minimum, step) {
    const volume = cm.reduce((v, x) => v.times(positive(x, true)), (0, engine_1.d)(1)).div(positive(divisor, true));
    const actual = positive(kg, true), basis = actual.gt(volume) ? actual : volume;
    const min = positive(minimum), increment = positive(step, true);
    return { volume, basis, charged: basis.lte(min) ? min : min.plus(basis.minus(min).div(increment).ceil().times(increment)) };
}
function withholding(params) {
    const exempt = params.individualOrHuf && params.validId && positive(params.yearGross).lte(positive(params.limit));
    const tcs = positive(params.netTaxable).times(fraction(params.tcsRate));
    if (!params.validId)
        throw Error('Confirm applicable higher withholding rule');
    return { tcs, tds: exempt ? (0, engine_1.d)(0) : positive(params.grossBase).times(fraction(params.tdsRate)), exempt };
}
function bank(events) {
    const seen = new Map();
    let total = (0, engine_1.d)(0);
    for (const { id, amount } of events) {
        if (!id.trim() || !/^-?\d{1,15}(\.\d{1,6})?$/.test(amount))
            throw Error('Invalid bank line');
        if (seen.has(id)) {
            if (!(0, engine_1.d)(seen.get(id)).eq(amount))
                throw Error('Conflicting posting');
            continue;
        }
        seen.set(id, amount);
        total = total.plus(amount);
    }
    return total;
}
function landed(batch, usable) {
    if (!Number.isSafeInteger(usable) || usable < 1)
        throw Error('Review lot yield');
    return positive(batch).div(usable);
}
function ads(spend, sales, orders) {
    const cost = positive(spend), revenue = positive(sales);
    if (!Number.isSafeInteger(orders) || orders < 0)
        throw Error('Invalid orders');
    return { blended: orders ? cost.div(orders) : null, acos: revenue.gt(0) ? (0, engine_1.pct)(cost.div(revenue)) : null, roas: cost.gt(0) ? revenue.div(cost) : null };
}
function funding(flows) {
    let balance = (0, engine_1.d)(0), low = (0, engine_1.d)(0);
    for (const x of flows) {
        balance = balance.plus(bank([{ id: 'flow', amount: x }]));
        if (balance.lt(low))
            low = balance;
    }
    return low.abs();
}
