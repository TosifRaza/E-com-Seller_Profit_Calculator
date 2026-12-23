function validRecord(x, ids) {
  if (
    !x ||
    Object.keys(x).length !== 3 ||
    typeof x.id !== 'string' ||
    !/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x.id) ||
    ids.has(x.id)
  )
    return false
  ids.add(x.id)
  if (typeof x.saved !== 'string' || x.saved.length !== 24 || !Number.isFinite(Date.parse(x.saved)))
    return false
  const f = x.form
  if (
    !f ||
    !planOK(f) ||
    !validStudy(f.research) ||
    !validQuotes(f.quotes) ||
    !validInventory(f.inventory) ||
    !Object.keys(f).every(
      (k) =>
        k === 'research' ||
        k === 'quotes' ||
        k === 'inventory' ||
        Object.hasOwn(example, k) ||
        ((Object.hasOwn(extra, k) || Object.hasOwn(planDefaults, k)) &&
          typeof f[k] === 'string' &&
          f[k].length <= 40),
    ) ||
    !Object.keys(example).every((k) => typeof f[k] === typeof example[k])
  )
    return false
  if (
    !f.name.trim() ||
    f.name.length > 100 ||
    !markets.includes(f.market) ||
    !['regular', 'composition', 'unregistered'].includes(f.regime) ||
    !['intra', 'inter'].includes(f.supply)
  )
    return false
  for (const [k, v] of Object.entries(f)) {
    if (
      k === 'research' ||
      k === 'quotes' ||
      k === 'inventory' ||
      Object.hasOwn(extra, k) ||
      Object.hasOwn(planDefaults, k) ||
      typeof v !== 'string' ||
      ['name', 'market', 'regime', 'supply'].includes(k)
    )
      continue
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(v)) return false
  }
  return (
    +f.sale > 0 &&
    ['grams', 'orders'].every((k) => Number.isInteger(+f[k]) && +f[k] > 0) &&
    +f.goal < 100 &&
    Math.round(f.ret * 100) + Math.round(f.rto * 100) <= 10000 &&
    ['ref', 'tax', 'inTax', 'feeTax', 'packTax', 'levy', 'retRec', 'rtoRec'].every(
      (k) => +f[k] <= 100,
    )
  )
}
